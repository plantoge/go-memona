"""Render the existing Memona vector mark as deterministic PNGs (stdlib only).

No downloaded assets or image libraries. Run from any directory.
"""
from pathlib import Path
import math
import struct
import zlib

ROOT = Path(__file__).resolve().parents[1] / "frontend/public/pwa"
CURVES = [
    ((4.7, 16.8), (4.7, 12), (7.3, 7), (11, 5.6)),
    ((11, 5.6), (12.7, 9.6), (11.5, 14.5), (8, 17.4)),
    ((10.2, 17.2), (12, 11.7), (15, 8.7), (19.4, 8.4)),
    ((19.4, 8.4), (19.8, 13.4), (16.1, 17.4), (11.5, 17.9)),
]


def render(size, mark_scale):
    ratio = 2
    n = size * ratio
    bg, ink = (16, 13, 25), (208, 186, 255)
    pixels = bytearray(bytes(bg) * n * n)
    scale = n * mark_scale / 24
    offset = (n - 24 * scale) / 2
    radius = .9 * scale

    def dot(x, y):
        x, y = offset + x * scale, offset + y * scale
        for yy in range(max(0, int(y-radius)), min(n, math.ceil(y+radius)+1)):
            for xx in range(max(0, int(x-radius)), min(n, math.ceil(x+radius)+1)):
                if (xx+.5-x)**2 + (yy+.5-y)**2 <= radius**2:
                    pos = (yy*n+xx)*3
                    pixels[pos:pos+3] = bytes(ink)

    for points in CURVES:
        for step in range(301):
            t = step / 300
            weights = ((1-t)**3, 3*(1-t)**2*t, 3*(1-t)*t*t, t**3)
            dot(*(sum(w*p[axis] for w, p in zip(weights, points)) for axis in (0, 1)))
    for step in range(301):
        dot(5 + 12*step/300, 19)
    raw = bytearray()
    for y in range(size):
        raw.append(0)
        for x in range(size):
            for c in range(3):
                raw.append(sum(pixels[((y*2+dy)*n+x*2+dx)*3+c] for dy in (0, 1) for dx in (0, 1)) // 4)

    def chunk(kind, data):
        return struct.pack('>I', len(data)) + kind + data + struct.pack('>I', zlib.crc32(kind+data))
    return b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', size, size, 8, 2, 0, 0, 0)) + chunk(b'IDAT', zlib.compress(raw, 9)) + chunk(b'IEND', b'')


if __name__ == '__main__':
    for name, size, scale in [('icon-192.png', 192, .75), ('icon-512.png', 512, .75), ('icon-maskable-512.png', 512, .62), ('apple-touch-icon.png', 180, .75)]:
        path = ROOT / name
        if path.exists():
            raise SystemExit(f'Refusing to overwrite {path}; review existing icons first.')
        path.write_bytes(render(size, scale))
        print(f'Created {path.name}: {size}x{size}')
