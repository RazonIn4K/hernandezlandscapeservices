// Local hero and share images use PNG, JPEG or WebP. Read the headers at
// build time so templates and SEO checks use the file's true dimensions.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../', import.meta.url));

export function imageSize(rel) {
  const b = fs.readFileSync(path.join(ROOT, rel));
  if (b.readUInt32BE(0) === 0x89504e47) return [b.readUInt32BE(16), b.readUInt32BE(20)];
  if (b.toString('ascii', 8, 12) === 'WEBP') {
    switch (b.toString('ascii', 12, 16)) {
      case 'VP8 ': return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
      case 'VP8X': return [1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3)];
      case 'VP8L': {
        const dimensions = b.readUInt32LE(21);
        return [1 + (dimensions & 0x3fff), 1 + ((dimensions >>> 14) & 0x3fff)];
      }
    }
  }
  if (b.readUInt16BE(0) === 0xffd8) {
    for (let i = 2; i + 9 < b.length; i += 2 + b.readUInt16BE(i + 2)) {
      const marker = b[i + 1];
      if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
        return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)];
      }
    }
  }
  throw new Error(`Cannot read image size for ${rel}`);
}

export function shareDimensions(rel) {
  const [width, height] = imageSize(rel);
  return `<meta property="og:image:width" content="${width}" />
    <meta property="og:image:height" content="${height}" />`;
}
