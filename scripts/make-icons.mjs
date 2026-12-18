import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";

function crc32(buffer) {
  let crc = ~0;
  for (const byte of buffer) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
  }
  return ~crc >>> 0;
}

function chunk(type, data) {
  const name = Buffer.from(type);
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([name, data])));
  return Buffer.concat([length, name, data, crc]);
}

function encodePng(size, rgba) {
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y += 1) {
    const start = y * (size * 4 + 1);
    raw[start] = 0;
    rgba.copy(raw, start + 1, y * size * 4, (y + 1) * size * 4);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", ihdr),
    chunk("IDAT", zlib.deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

function draw(size) {
  const rgba = Buffer.alloc(size * size * 4);
  const set = (x, y, r, g, b, a = 255) => {
    if (x < 0 || y < 0 || x >= size || y >= size) return;
    const index = (y * size + x) * 4;
    rgba[index] = r;
    rgba[index + 1] = g;
    rgba[index + 2] = b;
    rgba[index + 3] = a;
  };
  const navy = [11, 79, 156];
  const green = [107, 192, 72];
  const radius = size * 0.22;
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const dx = Math.min(x, size - 1 - x);
      const dy = Math.min(y, size - 1 - y);
      const inside = dx >= radius || dy >= radius || (radius - dx) ** 2 + (radius - dy) ** 2 <= radius ** 2;
      if (!inside) continue;
      set(x, y, ...navy);
    }
  }
  const barTop = Math.floor(size * 0.68);
  const barHeight = Math.max(8, Math.floor(size * 0.08));
  for (let y = barTop; y < barTop + barHeight; y += 1) {
    for (let x = Math.floor(size * 0.16); x < Math.floor(size * 0.62); x += 1) set(x, y, ...green);
  }
  const stroke = Math.max(3, Math.floor(size * 0.045));
  for (let i = 0; i < size * 0.46; i += 1) {
    const t = i / (size * 0.46);
    const x = Math.floor(size * 0.18 + t * size * 0.5);
    const y = Math.floor(size * 0.42 - Math.sin(t * Math.PI) * size * 0.16);
    for (let oy = -stroke; oy <= stroke; oy += 1) {
      for (let ox = -stroke; ox <= stroke; ox += 1) {
        if (ox * ox + oy * oy <= stroke * stroke) set(x + ox, y + oy, 56, 189, 248);
      }
    }
  }
  return rgba;
}

const directory = path.resolve("public/icons");
fs.mkdirSync(directory, { recursive: true });
for (const size of [192, 512]) {
  fs.writeFileSync(path.join(directory, `icon-${size}.png`), encodePng(size, draw(size)));
}
console.log("Wrote WashUp icons");
