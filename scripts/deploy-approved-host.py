"""Deploy a prepared bundle to the explicitly approved Memona installation.

Run on the target only. Never changes config, service definition or auth data.
"""
import hashlib
import fcntl
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tarfile
import time
import urllib.request

root = Path('/home/apps/memona')
stage = Path(sys.argv[1]).resolve()
if stage.parent != root or not stage.name.startswith('.deploy-stage-'):
    raise SystemExit('Unexpected staging directory')
os.umask(0o077)

def run(*args):
    return subprocess.run(args, cwd=root, check=True, capture_output=True, text=True).stdout.strip()

def digest(path):
    h = hashlib.sha256()
    with open(path, 'rb') as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b''):
            h.update(chunk)
    return h.hexdigest()

cfg = root / 'config.json'
cfg_hash = digest(cfg)
config = json.loads(cfg.read_text())
data = (root / config['data_dir']).resolve()
if data != root / 'data' or data.is_symlink():
    raise SystemExit('Unexpected data path')
expected = (stage / 'binary.sha256').read_text().strip()
if digest(stage / 'memona') != expected:
    raise SystemExit('Binary checksum mismatch')
with tarfile.open(stage / 'source.tar.gz') as archive:
    members = archive.getmembers()
    for m in members:
        p = Path(m.name)
        if p.is_absolute() or '..' in p.parts or not m.isfile() or p.parts[0] not in {'cmd','internal','frontend','docs','integrations','scripts','deploy','README.md','AGENTS.md','Makefile','go.mod','go.sum','config.example.json','config.network.example.json'}:
            raise SystemExit('Unexpected bundle member')
    names = [m.name for m in members]
backup = root / ('.deploy-backup-' + time.strftime('%Y%m%dT%H%M%SZ', time.gmtime()))
backup.mkdir(mode=0o700)
stopped = False
installed = False
started_new = False
try:
    run('systemctl', 'stop', 'memona.service')
    stopped = True
    if run('systemctl', 'show', 'memona.service', '-p', 'MainPID', '--value') != '0':
        raise RuntimeError('Service has not stopped')
    with open(data / '.writer.lock', 'rb') as lock:
        fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        with tarfile.open(backup / 'snapshot.tar.gz', 'w:gz') as archive:
            for name in ['data','config.json','bin/memona'] + names:
                path = root / name
                if path.exists():
                    archive.add(path, arcname=name, recursive=True)
    snapshot_hash = digest(backup / 'snapshot.tar.gz')
    (backup / 'snapshot.sha256').write_text(snapshot_hash + '\n')
    with tarfile.open(backup / 'snapshot.tar.gz') as archive:
        for m in archive:
            if m.isfile():
                with archive.extractfile(m) as f:
                    while f.read(1024 * 1024):
                        pass
    shutil.copy2(root / 'bin/memona', backup / 'memona.previous')
    with tarfile.open(stage / 'source.tar.gz') as archive:
        archive.extractall(root, filter='data')
    installed = True
    # Keep original executable mode. os.replace does not overwrite the running inode.
    shutil.copyfile(stage / 'memona', root / 'bin/memona.next')
    os.chmod(root / 'bin/memona.next', (backup / 'memona.previous').stat().st_mode & 0o777)
    os.replace(root / 'bin/memona.next', root / 'bin/memona')
    if digest(cfg) != cfg_hash:
        raise RuntimeError('Configuration changed unexpectedly')
    # Once the compatible V2 writer may have served traffic, an automatic
    # rollback to the old binary could make new revisions unreadable.
    started_new = True
    run('systemctl', 'start', 'memona.service')
    stopped = False
    endpoint = 'http://192.168.1.5:8765'
    opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
    for attempt in range(15):
        try:
            with opener.open(endpoint + '/healthz', timeout=3) as response:
                if response.status == 200:
                    break
        except OSError:
            if attempt == 14:
                raise
            time.sleep(1)
    with opener.open(endpoint + '/', timeout=5) as response:
        html = response.read().decode()
        if response.status != 200 or '/assets/' not in html:
            raise RuntimeError('Dashboard failed')
    if digest(root / 'bin/memona') != expected:
        raise RuntimeError('Installed checksum mismatch')
    print(json.dumps({'deployed': True, 'service': run('systemctl','is-active','memona.service'), 'binary_sha256': expected, 'backup': str(backup), 'snapshot_sha256': snapshot_hash, 'config_unchanged': True}))
except Exception:
    if started_new:
        print(json.dumps({'deployed': False, 'backup': str(backup),
                          'automatic_rollback_skipped': True,
                          'reason': 'New writer may have committed V2 revisions; retain compatible binary and inspect service.'}), file=sys.stderr)
        raise
    if installed:
        run('systemctl', 'stop', 'memona.service')
        shutil.copy2(backup / 'memona.previous', root / 'bin/memona.rollback')
        os.replace(root / 'bin/memona.rollback', root / 'bin/memona')
        with tarfile.open(backup / 'snapshot.tar.gz') as archive:
            selected = [m for m in archive.getmembers() if m.name not in {'data','config.json','bin/memona'} and not m.name.startswith('data/')]
            archive.extractall(root, members=selected, filter='data')
    if stopped or installed:
        run('systemctl', 'start', 'memona.service')
    raise
