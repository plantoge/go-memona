"""Build the offline Memona preview from local assets, without npm or a server."""

from base64 import b64encode
from gzip import compress
from pathlib import Path

ROOT = Path(__file__).resolve().parent
FONTS = ROOT.parent / 'soft-pine-assets'
OUTPUT = ROOT.parent / 'memona-motion.html'


def build():
    template = (ROOT / 'page.html.in').read_text(encoding='utf-8')
    font = b64encode((FONTS / 'hanken-grotesk-latin.woff2').read_bytes()).decode('ascii')
    css = (ROOT / 'memona.css').read_text(encoding='utf-8').replace('{{font}}', font)
    licenses = '\n'.join(p.read_text(encoding='utf-8') for p in (
        ROOT / 'motion-LICENSE.md', ROOT / 'phaser-LICENSE.md', FONTS / 'OFL.txt'))

    # Keep the single-file preview below 1 MiB, including the complete Phaser build.
    phaser = (ROOT / 'phaser-4.3.0-arcade.min.js').read_bytes()
    packed = b64encode(compress(phaser, mtime=0)).decode('ascii')
    scripts = []
    for name in ('motion-12.23.24.js', 'landscape.js', 'archipelago.js', 'memona.js'):
        code = (ROOT / name).read_text(encoding='utf-8')
        if '</script' in code.lower():
            raise ValueError(f'Unsafe inline script terminator in {name}')
        scripts.append(f'<script>\n{code}\n</script>')

    return (template.replace('{{styles}}', css).replace('{{licenses}}', licenses)
            .replace('{{phaser}}', packed).replace('{{scripts}}', '\n'.join(scripts)))


if __name__ == '__main__':
    OUTPUT.write_text(build(), encoding='utf-8')
    print(f'{OUTPUT.name}: {OUTPUT.stat().st_size:,} bytes')
