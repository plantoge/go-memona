"""Build the standalone neural map with the mockups' existing offline assets."""

from base64 import b64encode
from gzip import compress
from pathlib import Path

HERE = Path(__file__).resolve().parent
LIB = HERE.parent / 'motion-assets'
FONT = HERE.parent / 'soft-pine-assets'
OUTPUT = HERE.parent / 'memona-neural.html'


def build():
    page = (HERE / 'page.html.in').read_text(encoding='utf-8')
    css = (HERE / 'neural.css').read_text(encoding='utf-8')
    font = b64encode((FONT / 'hanken-grotesk-latin.woff2').read_bytes()).decode('ascii')
    phaser = (LIB / 'phaser-4.3.0-arcade.min.js').read_bytes()
    licenses = '\n'.join(p.read_text(encoding='utf-8').rstrip() for p in (
        LIB / 'phaser-LICENSE.md', LIB / 'motion-LICENSE.md', FONT / 'OFL.txt'))
    scripts = []
    for path in (LIB / 'motion-12.23.24.js', HERE / 'ocean.js', HERE / 'graph.js', HERE / 'memona.js'):
        source = path.read_text(encoding='utf-8')
        if '</script' in source.lower():
            raise ValueError(f'Unexpected script terminator in {path.name}')
        scripts.append(f'<script>\n{source}\n</script>')
    return (page.replace('{{css}}', css.replace('{{font}}', font))
            .replace('{{phaser}}', b64encode(compress(phaser, mtime=0)).decode('ascii'))
            .replace('{{licenses}}', '\n'.join(s.rstrip() for s in licenses.splitlines()))
            .replace('{{scripts}}', '\n'.join(scripts)))


if __name__ == '__main__':
    OUTPUT.write_text(build(), encoding='utf-8')
    print(f'{OUTPUT.name}: {OUTPUT.stat().st_size:,} bytes')
