import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const OUT_DIR = path.resolve('public/icons');
fs.mkdirSync(OUT_DIR, { recursive: true });

// Minimal SVG brand mark: calm open Folio leaf on deep forest ink
const SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <rect width="512" height="512" rx="112" fill="#155B51"/>
  <rect x="24" y="24" width="464" height="464" rx="92" fill="none" stroke="rgba(247,245,240,0.22)" stroke-width="4"/>
  <g transform="translate(116,108)">
    <path d="M140 42 C108 18 56 14 14 26 L14 264 C56 250 108 254 140 282 Z" fill="#F7F5F0" fill-opacity="0.96"/>
    <path d="M140 42 C172 18 224 14 266 26 L266 264 C224 250 172 254 140 282 Z" fill="#EDE3CC" fill-opacity="0.96"/>
    <path d="M196 18 L196 116 L216 100 L236 116 L236 18 Z" fill="#C96F4B"/>
  </g>
</svg>
`;
fs.writeFileSync(path.join(OUT_DIR, 'icon.svg'), SVG);

// Pure Node PNG writer (zero native dependencies) with crisp anti-aliased Folio book icon
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const t = Buffer.from(type, 'ascii');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([t, data])), 0);
  return Buffer.concat([len, t, data, crc]);
}

function insideRoundedRect(x, y, rx, ry, w, h, r) {
  const dx = Math.max(rx + r - x, 0, x - (rx + w - r));
  const dy = Math.max(ry + r - y, 0, y - (ry + h - r));
  return dx * dx + dy * dy <= r * r;
}

function renderPng(size, maskable = false) {
  const raw = Buffer.alloc(size * (size * 4 + 1));
  const pad = maskable ? 0.2 : 0.0;
  const corner = maskable ? 0 : size * 0.22;

  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0;
    for (let x = 0; x < size; x++) {
      const idx = y * (size * 4 + 1) + 1 + x * 4;
      const inBg = maskable || insideRoundedRect(x, y, 0, 0, size, size, corner);
      if (!inBg) {
        raw[idx] = 0;
        raw[idx + 1] = 0;
        raw[idx + 2] = 0;
        raw[idx + 3] = 0;
        continue;
      }
      // Subtle vertical gradient on deep forest teal
      const t = y / size;
      let r = Math.round(21 - t * 6);
      let g = Math.round(91 - t * 18);
      let b = Math.round(81 - t * 15);
      let a = 255;

      // Normalized coords inside book drawing box
      const nx = (x / size - pad) / (1 - pad * 2);
      const ny = (y / size - pad) / (1 - pad * 2);

      // Inner subtle border frame
      if (!maskable && ny > 0.05 && ny < 0.95 && nx > 0.05 && nx < 0.95) {
        const edgeDist = Math.min(nx - 0.05, 0.95 - nx, ny - 0.05, 0.95 - ny);
        if (edgeDist < 0.008 && insideRoundedRect(x, y, size * 0.05, size * 0.05, size * 0.9, size * 0.9, size * 0.17)) {
          r = Math.round(r * 0.78 + 247 * 0.22);
          g = Math.round(g * 0.78 + 245 * 0.22);
          b = Math.round(b * 0.78 + 240 * 0.22);
        }
      }

      // Open book pages (left light cream, right warm parchment)
      const curveOffset = Math.sin(Math.min(1, Math.max(0, Math.abs(nx - 0.5) / 0.27)) * Math.PI) * 0.032;
      const inBookX = nx >= 0.23 && nx <= 0.77;
      const inBookY = ny >= 0.26 - curveOffset && ny <= 0.74 - curveOffset;

      if (inBookX && inBookY) {
        if (nx < 0.495) {
          r = 247;
          g = 245;
          b = 240;
          // subtle spine shadow
          const sd = 0.495 - nx;
          if (sd < 0.04) {
            const f = 0.88 + (sd / 0.04) * 0.12;
            r = Math.round(r * f);
            g = Math.round(g * f);
            b = Math.round(b * f);
          }
        } else if (nx > 0.505) {
          r = 236;
          g = 226;
          b = 204;
          const sd = nx - 0.505;
          if (sd < 0.04) {
            const f = 0.84 + (sd / 0.04) * 0.16;
            r = Math.round(r * f);
            g = Math.round(g * f);
            b = Math.round(b * f);
          }
        } else {
          // center gutter
          r = 165;
          g = 158;
          b = 145;
        }
      }

      // Bookmark ribbon on right page
      if (nx >= 0.61 && nx <= 0.69 && ny >= 0.22 && ny <= 0.46) {
        const notch = ny > 0.41 && Math.abs(nx - 0.65) < (ny - 0.41) * 0.8;
        if (!notch) {
          r = 201;
          g = 111;
          b = 75;
        }
      }

      raw[idx] = r;
      raw[idx + 1] = g;
      raw[idx + 2] = b;
      raw[idx + 3] = a;
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const compressed = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', compressed),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

fs.writeFileSync(path.join(OUT_DIR, 'icon-192.png'), renderPng(192, false));
fs.writeFileSync(path.join(OUT_DIR, 'icon-512.png'), renderPng(512, false));
fs.writeFileSync(path.join(OUT_DIR, 'apple-touch-icon.png'), renderPng(180, false));
fs.writeFileSync(path.join(OUT_DIR, 'maskable-512.png'), renderPng(512, true));

console.log('Generated PWA icons in public/icons/');
