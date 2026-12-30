"""Read-only post-deployment checks on the approved host; no secret output."""
import hashlib
import json
from pathlib import Path
import re
import sys
import tarfile
import urllib.error
import urllib.request

root = Path('/home/apps/memona')
backup = Path(sys.argv[1]) / 'snapshot.tar.gz'
def sha(data):
    return hashlib.sha256(data).hexdigest()
with tarfile.open(backup) as tar:
    old = {m.name: sha(tar.extractfile(m).read()) for m in tar.getmembers()
           if m.isfile() and m.name.startswith('data/notes/')}
new = {str(p.relative_to(root)): sha(p.read_bytes()) for p in (root / 'data/notes').rglob('*.md')}
opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
url = 'http://192.168.1.5:8765'
with opener.open(url + '/', timeout=5) as r:
    html = r.read().decode()
statuses = []
for asset in re.findall(r'(?:src|href)="(/assets/[^\"]+)"', html):
    with opener.open(url + asset, timeout=5) as r:
        statuses.append(r.status)
mcp = None
try:
    opener.open(urllib.request.Request(url + '/mcp', data=b'{}', headers={'Content-Type': 'application/json'}), timeout=5)
except urllib.error.HTTPError as e:
    mcp = e.code
print(json.dumps({'note_revisions_before': len(old), 'note_revisions_after': len(new),
                  'note_files_unchanged': old == new, 'dashboard_assets': statuses,
                  'mcp_without_key': mcp}))
if old != new or not statuses or any(s != 200 for s in statuses) or mcp != 401:
    raise SystemExit(1)
