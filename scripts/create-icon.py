"""Generate an original geometric microphone icon without external assets."""
import struct
import zlib
from pathlib import Path

size = 256
rows = []
for y in range(size):
    row = bytearray([0])
    for x in range(size):
        background = (50, 108, 84, 255)
        # White waveform bars, each with rounded ends.
        white = False
        for cx, height in [(62, 42), (84, 78), (106, 118), (128, 150), (150, 118), (172, 78), (194, 42)]:
            dy = max(0, abs(y - 128) - (height / 2 - 6))
            if (x - cx) ** 2 + dy ** 2 < 36:
                white = True
        row.extend((242, 249, 239, 255) if white else background)
    rows.append(bytes(row))

def chunk(kind: bytes, data: bytes) -> bytes:
    return struct.pack('!I', len(data)) + kind + data + struct.pack('!I', zlib.crc32(kind + data))

png = b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('!2I5B', size, size, 8, 6, 0, 0, 0)) + chunk(b'IDAT', zlib.compress(b''.join(rows))) + chunk(b'IEND', b'')
Path('assets').mkdir(exist_ok=True)
Path('assets/icon.png').write_bytes(png)
Path('assets/icon.ico').write_bytes(struct.pack('<3H', 0, 1, 1) + struct.pack('<4B2H2I', 0, 0, 0, 0, 1, 32, len(png), 22) + png)
