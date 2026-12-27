import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import zlib from "node:zlib";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const outDir = join(root, "public", "textures");
mkdirSync(outDir, { recursive: true });

const SIZE = 512;

function hash(x, y, seed) {
  const n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453;
  return n - Math.floor(n);
}

function noise(x, y, seed) {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = x - x0;
  const fy = y - y0;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const a = hash(x0, y0, seed);
  const b = hash(x0 + 1, y0, seed);
  const c = hash(x0, y0 + 1, seed);
  const d = hash(x0 + 1, y0 + 1, seed);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}

function fbm(x, y, seed) {
  let value = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < 5; i += 1) {
    value += noise(x * freq, y * freq, seed + i * 19) * amp;
    amp *= 0.5;
    freq *= 2;
  }
  return value;
}

function clamp(v) {
  return Math.max(0, Math.min(255, Math.round(v)));
}

function writePng(path, rgba) {
  const raw = Buffer.alloc((SIZE * 4 + 1) * SIZE);
  for (let y = 0; y < SIZE; y += 1) {
    const row = y * (SIZE * 4 + 1);
    raw[row] = 0;
    rgba.copy(raw, row + 1, y * SIZE * 4, (y + 1) * SIZE * 4);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(SIZE, 0);
  ihdr.writeUInt32BE(SIZE, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  const chunks = [chunk("IHDR", ihdr), chunk("IDAT", zlib.deflateSync(raw)), chunk("IEND", Buffer.alloc(0))];
  writeFileSync(path, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), ...chunks]));
}

function chunk(type, data) {
  const body = Buffer.concat([Buffer.from(type), data]);
  const out = Buffer.alloc(8 + data.length + 4);
  out.writeUInt32BE(data.length, 0);
  body.copy(out, 4);
  out.writeUInt32BE(crc32(body), 8 + data.length);
  return out;
}

function crc32(buf) {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) {
    crc ^= buf[i];
    for (let j = 0; j < 8; j += 1) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function makeMaps(name, sample) {
  const albedo = Buffer.alloc(SIZE * SIZE * 4);
  const rough = Buffer.alloc(SIZE * SIZE * 4);
  const height = new Float32Array(SIZE * SIZE);
  for (let y = 0; y < SIZE; y += 1) {
    for (let x = 0; x < SIZE; x += 1) {
      const s = sample(x / SIZE, y / SIZE, x, y);
      const i = (y * SIZE + x) * 4;
      albedo[i] = clamp(s.r);
      albedo[i + 1] = clamp(s.g);
      albedo[i + 2] = clamp(s.b);
      albedo[i + 3] = 255;
      const rv = clamp(s.rough * 255);
      rough[i] = rv;
      rough[i + 1] = rv;
      rough[i + 2] = rv;
      rough[i + 3] = 255;
      height[y * SIZE + x] = s.height;
    }
  }
  const normal = Buffer.alloc(SIZE * SIZE * 4);
  for (let y = 0; y < SIZE; y += 1) {
    for (let x = 0; x < SIZE; x += 1) {
      const l = height[y * SIZE + ((x + SIZE - 1) % SIZE)];
      const r = height[y * SIZE + ((x + 1) % SIZE)];
      const d = height[((y + SIZE - 1) % SIZE) * SIZE + x];
      const u = height[((y + 1) % SIZE) * SIZE + x];
      const nx = (l - r) * 2.4;
      const ny = (d - u) * 2.4;
      const nz = 1;
      const len = Math.hypot(nx, ny, nz);
      const i = (y * SIZE + x) * 4;
      normal[i] = clamp((nx / len) * 127 + 128);
      normal[i + 1] = clamp((ny / len) * 127 + 128);
      normal[i + 2] = clamp((nz / len) * 127 + 128);
      normal[i + 3] = 255;
    }
  }
  writePng(join(outDir, `${name}_albedo.png`), albedo);
  writePng(join(outDir, `${name}_rough.png`), rough);
  writePng(join(outDir, `${name}_normal.png`), normal);
}

makeMaps("plaster", (u, v) => {
  const n = fbm(u * 6, v * 6, 3);
  const stain = fbm(u * 2.2, v * 2.2, 11);
  const crack = Math.abs(fbm(u * 14, v * 14, 21) - 0.5);
  const shade = 168 + n * 36 - stain * 22 - (crack < 0.03 ? 28 : 0);
  return { r: shade + 18, g: shade + 4, b: shade - 16, rough: 0.78 + n * 0.12, height: n * 0.35 + stain * 0.1 };
});

makeMaps("concrete", (u, v) => {
  const n = fbm(u * 8, v * 8, 5);
  const pit = hash(Math.floor(u * 180), Math.floor(v * 180), 9);
  const shade = 118 + n * 28 - (pit > 0.92 ? 24 : 0);
  return { r: shade, g: shade + 2, b: shade + 4, rough: 0.7 + n * 0.18, height: n * 0.4 + pit * 0.08 };
});

makeMaps("sand", (u, v) => {
  const n = fbm(u * 10, v * 10, 7);
  const ripple = Math.sin((u * 18 + fbm(u * 3, v * 3, 2) * 2) * Math.PI) * 0.5 + 0.5;
  return {
    r: 176 + n * 28,
    g: 146 + n * 18,
    b: 96 + n * 12,
    rough: 0.88,
    height: n * 0.25 + ripple * 0.12,
  };
});

makeMaps("wood", (u, v) => {
  const plank = Math.floor(v * 8);
  const grain = fbm(u * 18, v * 3 + plank, 13);
  const seam = Math.abs((v * 8) % 1 - 0.5) > 0.46 ? 1 : 0;
  const shade = 92 + grain * 40 - seam * 36 + (plank % 2) * 8;
  return { r: shade + 28, g: shade + 8, b: shade - 10, rough: 0.62 + grain * 0.2, height: grain * 0.3 - seam * 0.4 };
});

makeMaps("metal", (u, v) => {
  const brush = fbm(u * 40, v * 2, 17);
  const rust = Math.max(0, fbm(u * 5, v * 5, 23) - 0.62);
  return {
    r: 92 + brush * 30 + rust * 70,
    g: 98 + brush * 24 + rust * 28,
    b: 102 + brush * 18,
    rough: 0.38 + rust * 0.4,
    height: brush * 0.15 + rust * 0.2,
  };
});

makeMaps("trim", (u, v) => {
  const n = fbm(u * 5, v * 5, 29);
  const shade = 150 + n * 20;
  return { r: shade + 8, g: shade, b: shade - 12, rough: 0.66, height: n * 0.2 };
});

console.log(`Wrote PBR textures to ${outDir}`);
