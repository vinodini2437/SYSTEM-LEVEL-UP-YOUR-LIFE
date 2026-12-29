import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import zlib from 'node:zlib';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ASSETS_DIR = path.resolve(__dirname, '../assets');

const CRC_TABLE = new Uint32Array(256);
for (let n = 0; n < 256; n += 1) {
  let c = n;
  for (let k = 0; k < 8; k += 1) {
    c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  CRC_TABLE[n] = c >>> 0;
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makeChunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcInput = Buffer.concat([typeBuf, data]);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(crcInput), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function encodePng(width, height, rgbaBuffer) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y += 1) {
    const rowStart = y * (stride + 1);
    raw[rowStart] = 0;
    rgbaBuffer.copy(raw, rowStart + 1, y * stride, (y + 1) * stride);
  }

  const compressed = zlib.deflateSync(raw, { level: 6 });
  return Buffer.concat([
    signature,
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', compressed),
    makeChunk('IEND', Buffer.alloc(0)),
  ]);
}

function blendPixel(buf, width, x, y, r, g, b, a) {
  if (a <= 0) return;
  const idx = (y * width + x) * 4;
  const alpha = a / 255;
  const inv = 1 - alpha;
  const dstA = buf[idx + 3] / 255;
  const outA = alpha + dstA * inv;
  if (outA <= 0) return;

  buf[idx] = Math.round((r * alpha + buf[idx] * dstA * inv) / outA);
  buf[idx + 1] = Math.round((g * alpha + buf[idx + 1] * dstA * inv) / outA);
  buf[idx + 2] = Math.round((b * alpha + buf[idx + 2] * dstA * inv) / outA);
  buf[idx + 3] = Math.round(outA * 255);
}

function distToSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(px - x1, py - y1);
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

function roundedRectSdf(px, py, cx, cy, halfW, halfH, radius) {
  const qx = Math.abs(px - cx) - halfW + radius;
  const qy = Math.abs(py - cy) - halfH + radius;
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - radius;
}

function renderSystemArtwork(size, { includeBackground, emblemScale }) {
  const buf = Buffer.alloc(size * size * 4, 0);
  const cx = size / 2;
  const cy = size / 2;
  const unit = size * emblemScale;

  const panelHalf = unit * 0.34;
  const panelRadius = unit * 0.06;
  const borderWidth = Math.max(2, unit * 0.016);

  // Geometric System crest: double level-up chevron + framing diamond/panel
  const segments = [
    // Upper level-up chevron (#8fd3ff)
    [-0.14, -0.02, 0.0, -0.17, 0.026, [143, 211, 255]],
    [0.0, -0.17, 0.14, -0.02, 0.026, [143, 211, 255]],
    // Lower core chevron (#39b4ff)
    [-0.14, 0.12, 0.0, -0.03, 0.026, [57, 180, 255]],
    [0.0, -0.03, 0.14, 0.12, 0.026, [57, 180, 255]],
    // Base power bar (#39b4ff)
    [-0.12, 0.2, 0.12, 0.2, 0.02, [57, 180, 255]],
  ];

  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      if (includeBackground) {
        const dCenter = Math.hypot(x - cx, y - cy) / (size * 0.65);
        const glow = Math.max(0, 1 - dCenter);
        const idx = (y * size + x) * 4;
        buf[idx] = Math.round(7 + glow * 10);
        buf[idx + 1] = Math.round(16 + glow * 26);
        buf[idx + 2] = Math.round(31 + glow * 38);
        buf[idx + 3] = 255;
      }

      const sdf = roundedRectSdf(x, y, cx, cy, panelHalf, panelHalf, panelRadius);

      // Soft outer blue glow around panel
      if (sdf > 0 && sdf < unit * 0.09) {
        const glowAlpha = Math.pow(1 - sdf / (unit * 0.09), 2) * 95;
        blendPixel(buf, size, x, y, 57, 180, 255, glowAlpha);
      }

      // Panel fill (#0e1a2e)
      if (sdf <= 0) {
        blendPixel(buf, size, x, y, 14, 26, 46, 255);
      }

      // Panel border (#2f6fb0 / #39b4ff highlight)
      const borderDist = Math.abs(sdf);
      if (borderDist <= borderWidth) {
        const aa = Math.max(0, Math.min(1, 1 - (borderDist - (borderWidth - 1))));
        blendPixel(buf, size, x, y, 57, 180, 255, Math.round(230 * aa));
      }

      // Crest strokes
      const nx = (x - cx) / unit;
      const ny = (y - cy) / unit;
      for (const [x1, y1, x2, y2, thickness, [r, g, b]] of segments) {
        const d = distToSegment(nx, ny, x1, y1, x2, y2);
        if (d < thickness * 2.2) {
          if (d <= thickness) {
            blendPixel(buf, size, x, y, r, g, b, 255);
          } else {
            const halo = Math.pow(1 - (d - thickness) / (thickness * 1.2), 2) * 110;
            blendPixel(buf, size, x, y, r, g, b, halo);
          }
        }
      }
    }
  }

  return encodePng(size, size, buf);
}

function renderSolidBackground(size) {
  const buf = Buffer.alloc(size * size * 4);
  const cx = size / 2;
  const cy = size / 2;
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const d = Math.hypot(x - cx, y - cy) / (size * 0.7);
      const glow = Math.max(0, 1 - d);
      const idx = (y * size + x) * 4;
      buf[idx] = Math.round(7 + glow * 8);
      buf[idx + 1] = Math.round(16 + glow * 20);
      buf[idx + 2] = Math.round(31 + glow * 32);
      buf[idx + 3] = 255;
    }
  }
  return encodePng(size, size, buf);
}

fs.mkdirSync(ASSETS_DIR, { recursive: true });

fs.writeFileSync(
  path.join(ASSETS_DIR, 'icon-only.png'),
  renderSystemArtwork(1024, { includeBackground: true, emblemScale: 1.0 })
);
fs.writeFileSync(
  path.join(ASSETS_DIR, 'icon-foreground.png'),
  renderSystemArtwork(1024, { includeBackground: false, emblemScale: 0.72 })
);
fs.writeFileSync(
  path.join(ASSETS_DIR, 'icon-background.png'),
  renderSolidBackground(1024)
);

const splashPng = renderSystemArtwork(2732, {
  includeBackground: true,
  emblemScale: 0.38,
});
fs.writeFileSync(path.join(ASSETS_DIR, 'splash.png'), splashPng);
fs.writeFileSync(path.join(ASSETS_DIR, 'splash-dark.png'), splashPng);

console.log('Generated Capacitor icon and splash assets in client/assets/');
