// main.ts — deterministic news poster generator (make.fun news-image-20261125)
//
// News: Shenzhou-24 launched 25 Nov 2026 from Jiuquan, carrying Muhammad
// Zeeshan Ali — the first Pakistani in orbit and the first foreign astronaut
// aboard China's Tiangong space station.
// Sources:
//   - https://www.channelnewsasia.com/east-asia/china-rocket-shenzhou-24-mission-pakistan-astronaut-6580016
//   - https://www.dawn.com/news/2046753/zeeshan-ali-becomes-first-pakistani-astronaut-to-enter-orbit-aboard-chinas-shenzhou-24
//   - https://www.aljazeera.com/amp/news/2026/11/25/pakistan-rejoices-as-countrys-first-astronaut-enters-orbit
//
// Deterministic: fixed seed (20261125), no clock, no network, no Math.random.
// Every run with the same file produces byte-identical news.png (1024x1024).
// Run:  node main.ts        (Node >= 22.6, type stripping; no dependencies)
// Output: news.png in the same directory + SHA-256 printed for verification.

import { writeFileSync } from "node:fs";
import { deflateSync } from "node:zlib";
import { createHash } from "node:crypto";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const W = 1024;
const H = 1024;
const SEED = 20261125;

// ---------------------------------------------------------------- PRNG
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = mulberry32(SEED);

// ---------------------------------------------------------------- canvas
type RGBA = [number, number, number, number];
const fb = new Uint8Array(W * H * 4); // opaque framebuffer

function blend(px: number, py: number, r: number, g: number, b: number, a: number): void {
  if (px < 0 || py < 0 || px >= W || py >= H || a <= 0) return;
  const i = (py * W + px) * 4;
  if (a >= 1) {
    fb[i] = r; fb[i + 1] = g; fb[i + 2] = b; fb[i + 3] = 255;
    return;
  }
  const inv = 1 - a;
  fb[i] = Math.round(fb[i] * inv + r * a);
  fb[i + 1] = Math.round(fb[i + 1] * inv + g * a);
  fb[i + 2] = Math.round(fb[i + 2] * inv + b * a);
  fb[i + 3] = 255;
}

function fillRect(x0: number, y0: number, x1: number, y1: number, c: RGBA): void {
  const [r, g, b, a] = c;
  for (let y = Math.max(0, Math.floor(y0)); y < Math.min(H, Math.ceil(y1)); y++) {
    for (let x = Math.max(0, Math.floor(x0)); x < Math.min(W, Math.ceil(x1)); x++) {
      blend(x, y, r, g, b, a);
    }
  }
}

function vgrad(stops: Array<[number, RGBA]>): void {
  // stops: [y, color], sorted by y; linear interpolation between them.
  for (let y = 0; y < H; y++) {
    let s0 = stops[0];
    let s1 = stops[stops.length - 1];
    for (let k = 0; k < stops.length - 1; k++) {
      if (y >= stops[k][0] && y <= stops[k + 1][0]) {
        s0 = stops[k];
        s1 = stops[k + 1];
        break;
      }
    }
    const span = s1[0] - s0[0] || 1;
    const t = Math.min(1, Math.max(0, (y - s0[0]) / span));
    const r = Math.round(s0[1][0] + (s1[1][0] - s0[1][0]) * t);
    const g = Math.round(s0[1][1] + (s1[1][1] - s0[1][1]) * t);
    const b = Math.round(s0[1][2] + (s1[1][2] - s0[1][2]) * t);
    const a = s0[1][3] + (s1[1][3] - s0[1][3]) * t;
    for (let x = 0; x < W; x++) blend(x, y, r, g, b, a);
  }
}

function fillCircle(cx: number, cy: number, rad: number, c: RGBA): void {
  const [r, g, b, a] = c;
  const x0 = Math.max(0, Math.floor(cx - rad));
  const x1 = Math.min(W - 1, Math.ceil(cx + rad));
  const y0 = Math.max(0, Math.floor(cy - rad));
  const y1 = Math.min(H - 1, Math.ceil(cy + rad));
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const dx = x - cx;
      const dy = y - cy;
      if (dx * dx + dy * dy <= rad * rad) blend(x, y, r, g, b, a);
    }
  }
}

function fillEllipse(cx: number, cy: number, rx: number, ry: number, c: RGBA): void {
  const [r, g, b, a] = c;
  const x0 = Math.max(0, Math.floor(cx - rx));
  const x1 = Math.min(W - 1, Math.ceil(cx + rx));
  const y0 = Math.max(0, Math.floor(cy - ry));
  const y1 = Math.min(H - 1, Math.ceil(cy + ry));
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const dx = (x - cx) / rx;
      const dy = (y - cy) / ry;
      if (dx * dx + dy * dy <= 1) blend(x, y, r, g, b, a);
    }
  }
}

function fillPoly(pts: Array<[number, number]>, c: RGBA): void {
  // Scanline polygon fill.
  const [r, g, b, a] = c;
  let minY = H;
  let maxY = 0;
  for (const [, y] of pts) {
    minY = Math.min(minY, y);
    maxY = Math.max(maxY, y);
  }
  for (let y = Math.max(0, Math.floor(minY)); y <= Math.min(H - 1, Math.ceil(maxY)); y++) {
    const xs: number[] = [];
    for (let i = 0; i < pts.length; i++) {
      const [x1, y1] = pts[i];
      const [x2, y2] = pts[(i + 1) % pts.length];
      if ((y1 <= y && y2 > y) || (y2 <= y && y1 > y)) {
        xs.push(x1 + ((y - y1) / (y2 - y1)) * (x2 - x1));
      }
    }
    xs.sort((p, q) => p - q);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      for (let x = Math.max(0, Math.ceil(xs[k])); x <= Math.min(W - 1, Math.floor(xs[k + 1])); x++) {
        blend(x, y, r, g, b, a);
      }
    }
  }
}

function drawLine(x0: number, y0: number, x1: number, y1: number, c: RGBA, w = 1): void {
  const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    fillCircle(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, w / 2, c);
  }
}

function star5(cx: number, cy: number, rad: number, c: RGBA): void {
  // 5-pointed star, one point up.
  const pts: Array<[number, number]> = [];
  for (let i = 0; i < 10; i++) {
    const ang = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 === 0 ? rad : rad * 0.42;
    pts.push([cx + Math.cos(ang) * rr, cy + Math.sin(ang) * rr]);
  }
  fillPoly(pts, c);
}

// ---------------------------------------------------------------- 5x7 font
const FONT: Record<string, string[]> = {
  A: ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
  B: ["11110", "10001", "10001", "11110", "10001", "10001", "11110"],
  C: ["01110", "10001", "10000", "10000", "10000", "10001", "01110"],
  D: ["11110", "10001", "10001", "10001", "10001", "10001", "11110"],
  E: ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
  F: ["11111", "10000", "10000", "11110", "10000", "10000", "10000"],
  G: ["01110", "10001", "10000", "10111", "10001", "10001", "01111"],
  H: ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
  I: ["01110", "00100", "00100", "00100", "00100", "00100", "01110"],
  J: ["00111", "00010", "00010", "00010", "00010", "10010", "01100"],
  K: ["10001", "10010", "10100", "11000", "10100", "10010", "10001"],
  L: ["10000", "10000", "10000", "10000", "10000", "10000", "11111"],
  M: ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
  N: ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
  O: ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
  P: ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
  Q: ["01110", "10001", "10001", "10001", "10101", "10010", "01101"],
  R: ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
  S: ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
  T: ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
  U: ["10001", "10001", "10001", "10001", "10001", "10001", "01110"],
  V: ["10001", "10001", "10001", "10001", "10001", "01010", "00100"],
  W: ["10001", "10001", "10001", "10101", "10101", "10101", "01010"],
  X: ["10001", "10001", "01010", "00100", "01010", "10001", "10001"],
  Y: ["10001", "10001", "01010", "00100", "00100", "00100", "00100"],
  Z: ["11111", "00001", "00010", "00100", "01000", "10000", "11111"],
  "0": ["01110", "10001", "10011", "10101", "11001", "10001", "01110"],
  "1": ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
  "2": ["01110", "10001", "00001", "00110", "01000", "10000", "11111"],
  "3": ["11111", "00010", "00100", "00010", "00001", "10001", "01110"],
  "4": ["00010", "00110", "01010", "10010", "11111", "00010", "00010"],
  "5": ["11111", "10000", "11110", "00001", "00001", "10001", "01110"],
  "6": ["00110", "01000", "10000", "11110", "10001", "10001", "01110"],
  "7": ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
  "8": ["01110", "10001", "10001", "01110", "10001", "10001", "01110"],
  "9": ["01110", "10001", "10001", "01111", "00001", "00010", "01100"],
  " ": ["00000", "00000", "00000", "00000", "00000", "00000", "00000"],
  "'": ["00100", "00100", "01000", "00000", "00000", "00000", "00000"],
  ",": ["00000", "00000", "00000", "00000", "00100", "00100", "01000"],
  "-": ["00000", "00000", "00000", "01110", "00000", "00000", "00000"],
  ".": ["00000", "00000", "00000", "00000", "00000", "01100", "01100"],
};

function textWidth(s: string, scale: number): number {
  return s.length * 6 * scale - scale;
}

function drawText(s: string, x: number, y: number, scale: number, c: RGBA, shadow = true): void {
  if (shadow) {
    drawTextRaw(s, x + Math.max(2, scale / 3), y + Math.max(2, scale / 3), scale, [2, 6, 18, 0.85]);
  }
  drawTextRaw(s, x, y, scale, c);
}

function drawTextRaw(s: string, x: number, y: number, scale: number, c: RGBA): void {
  let cx = Math.round(x);
  for (const ch of s.toUpperCase()) {
    const glyph = FONT[ch] ?? FONT[" "];
    for (let row = 0; row < 7; row++) {
      for (let col = 0; col < 5; col++) {
        if (glyph[row][col] === "1") {
          fillRect(cx + col * scale, y + row * scale, cx + (col + 1) * scale, y + (row + 1) * scale, c);
        }
      }
    }
    cx += 6 * scale;
  }
}

function drawTextCentered(s: string, y: number, scale: number, c: RGBA): void {
  drawText(s, (W - textWidth(s, scale)) / 2, y, scale, c);
}

// ---------------------------------------------------------------- scene
const NAVY: RGBA = [4, 8, 26, 1];
const WHITE: RGBA = [244, 246, 252, 1];
const GOLD: RGBA = [255, 209, 102, 1];
const ICE: RGBA = [207, 227, 255, 1];

function drawSky(): void {
  vgrad([
    [0, [4, 8, 26, 1]],
    [420, [10, 20, 64, 1]],
    [700, [27, 42, 94, 1]],
    [880, [89, 53, 94, 1]],
    [1024, [122, 74, 99, 1]],
  ]);
}

function drawStars(): void {
  for (let i = 0; i < 260; i++) {
    const x = rand() * W;
    const y = rand() * 820;
    const r = rand() < 0.12 ? 2 : 1;
    const a = 0.35 + rand() * 0.65;
    fillCircle(x, y, r, [255, 255, 255, a]);
    if (rand() < 0.06) {
      // sparkle cross
      drawLine(x - 5, y, x + 5, y, [255, 255, 255, a * 0.7], 1);
      drawLine(x, y - 5, x, y + 5, [255, 255, 255, a * 0.7], 1);
    }
  }
}

function drawStation(): void {
  // Tiangong-style station, upper left, above the rocket.
  const cx = 205;
  const cy = 330;
  // solar wings
  fillRect(28, cy - 9, 118, cy + 9, [28, 79, 214, 1]);
  fillRect(292, cy - 9, 382, cy + 9, [28, 79, 214, 1]);
  for (let gx = 36; gx < 118; gx += 14) drawLine(gx, cy - 9, gx, cy + 9, [126, 162, 255, 0.9], 1);
  for (let gx = 300; gx < 382; gx += 14) drawLine(gx, cy - 9, gx, cy + 9, [126, 162, 255, 0.9], 1);
  drawLine(28, cy - 9, 118, cy - 9, [180, 200, 240, 1], 1);
  drawLine(292, cy - 9, 382, cy - 9, [180, 200, 240, 1], 1);
  // core module
  fillRect(cx - 88, cy - 20, cx + 88, cy + 20, [223, 230, 242, 1]);
  fillCircle(cx - 88, cy, 20, [223, 230, 242, 1]);
  fillCircle(cx + 88, cy, 20, [223, 230, 242, 1]);
  drawLine(cx - 40, cy - 20, cx - 40, cy + 20, [160, 170, 195, 1], 2);
  drawLine(cx + 40, cy - 20, cx + 40, cy + 20, [160, 170, 195, 1], 2);
  // docking node + small module below
  fillRect(cx - 14, cy + 20, cx + 14, cy + 52, [200, 208, 226, 1]);
  fillCircle(cx, cy + 52, 14, [200, 208, 226, 1]);
  // antenna
  drawLine(cx + 60, cy - 20, cx + 78, cy - 52, [220, 228, 240, 1], 2);
  fillCircle(cx + 78, cy - 52, 4, [255, 209, 102, 1]);
  // window glow
  fillCircle(cx - 62, cy, 6, [255, 209, 102, 1]);
  fillCircle(cx + 62, cy, 6, [255, 209, 102, 1]);
}

function rot(px: number, py: number, cx: number, cy: number, ang: number): [number, number] {
  const dx = px - cx;
  const dy = py - cy;
  const c = Math.cos(ang);
  const s = Math.sin(ang);
  return [cx + dx * c - dy * s, cy + dx * s + dy * c];
}

function drawRocket(): void {
  // Long March-2F ascending, tilted nose-up to the right.
  const cx = 700;
  const cy = 585;
  const ang = -0.38; // radians
  const P = (x: number, y: number): [number, number] => rot(cx + x, cy + y, cx, cy, ang);
  const poly = (pts: Array<[number, number]>, c: RGBA) =>
    fillPoly(pts.map(([x, y]) => P(x, y)), c);
  const circ = (x: number, y: number, r: number, c: RGBA) => {
    const [wx, wy] = P(x, y);
    fillCircle(wx, wy, r, c);
  };

  // smoke trail behind the flame (seeded, deterministic)
  for (let i = 0; i < 46; i++) {
    const t = i / 46;
    const bx = -26 + (rand() - 0.5) * 90 * (0.4 + t);
    const by = 250 + t * 330 + (rand() - 0.5) * 40;
    const [wx, wy] = P(bx, by);
    fillCircle(wx, wy, 14 + rand() * 42, [226, 230, 238, 0.10 + rand() * 0.14]);
  }
  // flame: outer / mid / core
  poly([[-26, 96], [26, 96], [10, 235], [-10, 235]], [255, 122, 26, 0.95]);
  poly([[-17, 96], [17, 96], [7, 195], [-7, 195]], [255, 196, 66, 0.95]);
  poly([[-9, 96], [9, 96], [4, 158], [-4, 158]], [255, 246, 200, 0.98]);
  // exhaust glow
  circ(0, 130, 46, [255, 150, 60, 0.20]);
  circ(0, 110, 30, [255, 200, 90, 0.25]);
  // fins
  poly([[-32, 40], [-32, 92], [-58, 108], [-32, 92]], [190, 40, 30, 1]);
  poly([[32, 40], [32, 92], [58, 108], [32, 92]], [190, 40, 30, 1]);
  // body
  poly([[-32, -150], [32, -150], [32, 70], [-32, 70]], [242, 245, 249, 1]);
  // red band
  poly([[-32, -46], [32, -46], [32, -14], [-32, -14]], [212, 61, 42, 1]);
  // nose cone
  poly([[-32, -150], [32, -150], [0, -208]], [242, 245, 249, 1]);
  poly([[-12, -184], [12, -184], [0, -208]], [212, 61, 42, 1]);
  // window
  circ(0, -104, 13, [16, 42, 96, 1]);
  circ(-4, -108, 4, [140, 190, 255, 0.9]);
  // engine nozzle
  poly([[-24, 70], [24, 70], [18, 98], [-18, 98]], [70, 76, 92, 1]);
}

function drawEarth(): void {
  const ecx = 512;
  const ecy = 1660;
  const er = 790;
  // atmosphere glow
  fillCircle(ecx, ecy, er + 26, [111, 195, 255, 0.55]);
  fillCircle(ecx, ecy, er + 10, [150, 210, 255, 0.8]);
  // ocean with vertical gradient: draw stacked slices
  for (let y = 870; y < H; y++) {
    const t = (y - 870) / (H - 870);
    const r = Math.round(26 + (11 - 26) * t);
    const g = Math.round(95 + (61 - 95) * t);
    const b = Math.round(180 + (145 - 180) * t);
    const dy = y - ecy;
    const half = Math.sqrt(Math.max(0, er * er - dy * dy));
    fillRect(ecx - half, y, ecx + half, y + 1, [r, g, b, 1]);
  }
  // clouds hugging the limb
  for (let i = 0; i < 14; i++) {
    const x = 60 + rand() * (W - 120);
    const y = 880 + rand() * 90;
    fillEllipse(x, y, 46 + rand() * 70, 8 + rand() * 10, [255, 255, 255, 0.28]);
  }
  // bright limb line
  for (let x = 0; x < W; x++) {
    const dx = x - ecx;
    const dy2 = Math.sqrt(Math.max(0, er * er - dx * dx));
    const y = ecy - dy2;
    if (y >= 0 && y < H) {
      blend(x, Math.round(y), 190, 228, 255, 0.9);
      blend(x, Math.round(y) + 1, 150, 205, 255, 0.5);
    }
  }
}

function drawFlagChina(x: number, y: number, w: number, h: number): void {
  fillRect(x, y, x + w, y + h, [222, 41, 16, 1]);
  star5(x + w * 0.22, y + h * 0.28, h * 0.20, [255, 222, 0, 1]);
  const small: Array<[number, number]> = [
    [0.5, 0.12],
    [0.62, 0.28],
    [0.62, 0.48],
    [0.5, 0.62],
  ];
  for (const [fx, fy] of small) star5(x + w * fx, y + h * fy, h * 0.075, [255, 222, 0, 1]);
}

function drawFlagPakistan(x: number, y: number, w: number, h: number): void {
  fillRect(x, y, x + w, y + h, [1, 65, 28, 1]);
  fillRect(x, y, x + w * 0.25, y + h, [255, 255, 255, 1]);
  // crescent: white disc, then green disc offset to open it to the right
  const ccx = x + w * 0.62;
  const ccy = y + h * 0.5;
  fillCircle(ccx, ccy, h * 0.30, [255, 255, 255, 1]);
  fillCircle(ccx + h * 0.11, ccy - h * 0.03, h * 0.26, [1, 65, 28, 1]);
  star5(x + w * 0.80, y + h * 0.44, h * 0.11, [255, 255, 255, 1]);
}

function drawFlags(): void {
  const y = 884;
  const w = 122;
  const h = 80;
  const gap = 16;
  const x0 = 48;
  // white badge border
  fillRect(x0 - 4, y - 4, x0 + 2 * w + gap + 4, y + h + 4, [255, 255, 255, 1]);
  drawFlagChina(x0, y, w, h);
  drawFlagPakistan(x0 + w + gap, y, w, h);
}

function drawHeadlines(): void {
  drawTextCentered("SHENZHOU-24", 46, 9, WHITE);
  drawTextCentered("PAKISTAN'S FIRST ASTRONAUT IN ORBIT", 138, 4, GOLD);
  drawTextCentered("NOV 25, 2026 - JIUQUAN, CHINA", 182, 3, ICE);
  drawTextCentered("FIRST FOREIGN ASTRONAUT ABOARD TIANGONG", 984, 2, [232, 241, 255, 1]);
}

// ---------------------------------------------------------------- PNG encode
const CRC_TABLE: number[] = (() => {
  const table: number[] = [];
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (const byte of buf) c = CRC_TABLE[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body), 0);
  return Buffer.concat([len, body, crc]);
}

function encodePNG(): Buffer {
  const raw = Buffer.alloc(H * (1 + W * 3));
  for (let y = 0; y < H; y++) {
    raw[y * (1 + W * 3)] = 0; // filter: none
    for (let x = 0; x < W; x++) {
      const si = (y * W + x) * 4;
      const di = y * (1 + W * 3) + 1 + x * 3;
      raw[di] = fb[si];
      raw[di + 1] = fb[si + 1];
      raw[di + 2] = fb[si + 2];
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0);
  ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // color type RGB
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  const idat = deflateSync(raw, { level: 9 });
  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  return Buffer.concat([sig, chunk("IHDR", ihdr), chunk("IDAT", idat), chunk("IEND", Buffer.alloc(0))]);
}

// ---------------------------------------------------------------- main
function main(): void {
  drawSky();
  drawStars();
  drawStation();
  drawRocket();
  drawEarth();
  drawHeadlines(); // after Earth: the footer line sits on the ocean
  drawFlags();

  const png = encodePNG();
  const dir = dirname(fileURLToPath(import.meta.url));
  const out = join(dir, "news.png");
  writeFileSync(out, png);
  const sha = createHash("sha256").update(png).digest("hex");
  console.log(`wrote ${out} (${W}x${H}, ${png.length} bytes)`);
  console.log(`sha256: ${sha}`);
}

main();
