// Writes a solid-colour square PNG with no dependencies. Used for the Android adaptive icon background.
// Usage: node scripts/solid-png.mjs <out.png> <#RRGGBB> [size]
import { writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';

const [out, hex = '#E3001B', sizeArg = '1024'] = process.argv.slice(2);
const size = Number(sizeArg);
const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
const row = Buffer.alloc(1 + size * 3);
for (let x = 0; x < size; x++) row.set([r, g, b], 1 + x * 3);
const pixels = Buffer.concat(Array.from({ length: size }, () => row));

const table = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = buf => { let c = 0xffffffff; for (const byte of buf) c = table[(c ^ byte) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const chunk = (type, data) => {
  const length = Buffer.alloc(4); length.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type), data]);
  const sum = Buffer.alloc(4); sum.writeUInt32BE(crc(body));
  return Buffer.concat([length, body, sum]);
};
const header = Buffer.alloc(13);
header.writeUInt32BE(size, 0); header.writeUInt32BE(size, 4); header[8] = 8; header[9] = 2; // 8-bit RGB
writeFileSync(out, Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  chunk('IHDR', header), chunk('IDAT', deflateSync(pixels)), chunk('IEND', Buffer.alloc(0))
]));
