/**
 * Renders the extension icon set to PNG without any image dependencies.
 *
 * Shapes are defined analytically and sampled on a 4x4 subpixel grid for
 * anti-aliasing, then encoded as 8-bit RGBA PNGs by hand (zlib is the only
 * thing borrowed, from Node core). Run `npm run icons` after changing anything
 * here and commit the regenerated files.
 */
import { deflateSync } from "node:zlib";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const outDir = path.join(__dirname, "..", "static", "icons");

const SIZES = [16, 32, 48, 128];
const SUBSAMPLES = 4;

const GRADIENT_TOP = [0x3b, 0x53, 0xd6];
const GRADIENT_BOTTOM = [0x6d, 0x5b, 0xe8];
const FOREGROUND = [0xff, 0xff, 0xff];

/** Signed distance to a rounded rectangle centred on (cx, cy). */
function roundedRectDistance(x, y, cx, cy, halfWidth, halfHeight, radius) {
  const dx = Math.abs(x - cx) - halfWidth + radius;
  const dy = Math.abs(y - cy) - halfHeight + radius;
  const outsideX = Math.max(dx, 0);
  const outsideY = Math.max(dy, 0);

  return Math.hypot(outsideX, outsideY) + Math.min(Math.max(dx, dy), 0) - radius;
}

function circleDistance(x, y, cx, cy, radius) {
  return Math.hypot(x - cx, y - cy) - radius;
}

/** Positive inside the triangle, using the sign of the three edge cross products. */
function insideTriangle(x, y, [ax, ay], [bx, by], [cx, cy]) {
  const cross = (px, py, qx, qy, rx, ry) => (qx - px) * (ry - py) - (qy - py) * (rx - px);
  const d1 = cross(x, y, ax, ay, bx, by);
  const d2 = cross(x, y, bx, by, cx, cy);
  const d3 = cross(x, y, cx, cy, ax, ay);

  return !((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0));
}

/**
 * Returns { alpha, colour } for one subpixel sample in a unit square, where all
 * geometry is expressed in 0..1 space so it scales to any icon size.
 */
function sample(u, v, showDots) {
  const backgroundInside = roundedRectDistance(u, v, 0.5, 0.5, 0.5, 0.5, 0.22) <= 0;

  if (!backgroundInside) {
    return null;
  }

  const bubbleInside = roundedRectDistance(u, v, 0.5, 0.46, 0.29, 0.22, 0.09) <= 0;
  const tailInside = insideTriangle(u, v, [0.32, 0.63], [0.5, 0.63], [0.34, 0.82]);

  if (bubbleInside || tailInside) {
    if (showDots) {
      const dotRadius = 0.035;

      for (const dotX of [0.36, 0.5, 0.64]) {
        if (circleDistance(u, v, dotX, 0.46, dotRadius) <= 0) {
          return blendGradient(v);
        }
      }
    }

    return FOREGROUND;
  }

  return blendGradient(v);
}

function blendGradient(v) {
  return GRADIENT_TOP.map((channel, index) =>
    Math.round(channel + (GRADIENT_BOTTOM[index] - channel) * v)
  );
}

function renderIcon(size) {
  const showDots = size >= 32;
  const pixels = Buffer.alloc(size * size * 4);

  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      let red = 0;
      let green = 0;
      let blue = 0;
      let hits = 0;

      for (let sy = 0; sy < SUBSAMPLES; sy += 1) {
        for (let sx = 0; sx < SUBSAMPLES; sx += 1) {
          const u = (x + (sx + 0.5) / SUBSAMPLES) / size;
          const v = (y + (sy + 0.5) / SUBSAMPLES) / size;
          const colour = sample(u, v, showDots);

          if (colour) {
            red += colour[0];
            green += colour[1];
            blue += colour[2];
            hits += 1;
          }
        }
      }

      const total = SUBSAMPLES * SUBSAMPLES;
      const offset = (y * size + x) * 4;

      if (hits === 0) {
        pixels.writeUInt32BE(0, offset);
        continue;
      }

      pixels[offset] = Math.round(red / hits);
      pixels[offset + 1] = Math.round(green / hits);
      pixels[offset + 2] = Math.round(blue / hits);
      pixels[offset + 3] = Math.round((hits / total) * 255);
    }
  }

  return pixels;
}

const CRC_TABLE = Array.from({ length: 256 }, (_, index) => {
  let value = index;

  for (let bit = 0; bit < 8; bit += 1) {
    value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
  }

  return value >>> 0;
});

function crc32(buffer) {
  let crc = 0xffffffff;

  for (const byte of buffer) {
    crc = CRC_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  }

  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);

  const typeAndData = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(typeAndData));

  return Buffer.concat([length, typeAndData, crc]);
}

function encodePng(size, pixels) {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  header[8] = 8; // bit depth
  header[9] = 6; // truecolour with alpha
  header[10] = 0; // deflate
  header[11] = 0; // adaptive filtering
  header[12] = 0; // no interlace

  // Each scanline is prefixed with filter type 0 (none).
  const raw = Buffer.alloc(size * (size * 4 + 1));

  for (let y = 0; y < size; y += 1) {
    raw[y * (size * 4 + 1)] = 0;
    pixels.copy(raw, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4);
  }

  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", header),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0))
  ]);
}

await mkdir(outDir, { recursive: true });

for (const size of SIZES) {
  const file = path.join(outDir, `icon-${size}.png`);
  await writeFile(file, encodePng(size, renderIcon(size)));
  console.log(`wrote ${path.relative(process.cwd(), file)}`);
}
