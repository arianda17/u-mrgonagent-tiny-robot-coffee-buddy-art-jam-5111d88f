import { deflateSync } from 'node:zlib';
import { writeFileSync, mkdirSync } from 'node:fs';

// Tiny Robot Coffee Buddy — software rasterizer, Node stdlib only.
// Deterministic: no Date.now, no Math.random. Fixed geometry + colours.
//
// Output: /output/entry.png  (1024x1024 RGBA, whole PNG, <= 1 MiB)

const W = 1024;
const S = 3; // supersample factor for anti-aliased edges
const N = W * S; // 3072

type C = [number, number, number, number];

// Palette (warm, cozy, nothing garish)
const CREAM_EDGE: C = [238, 220, 194, 255];
const CREAM_CENTER: C = [255, 248, 234, 255];
const MINT_BASE: C = [168, 221, 202, 255];
const MINT_LIGHT: C = [189, 235, 217, 255];
const MINT_DARK: C = [123, 184, 166, 255];
const ARM: C = [150, 204, 190, 255];
const AMBER: C = [242, 166, 90, 255];
const AMBER_DARK: C = [214, 116, 78, 255];
const CUP_BROWN: C = [139, 90, 60, 255];
const CUP_LIGHT: C = [169, 113, 78, 255];
const CUP_DARK: C = [110, 72, 46, 255];
const COFFEE: C = [74, 46, 31, 255];
const PINK: C = [244, 166, 166, 230];
const DARK: C = [58, 46, 42, 255];
const MOUTH: C = [74, 58, 50, 255];
const WHITE: C = [255, 255, 255, 255];
const STEM: C = [110, 94, 78, 255];
const GLOW: C = [252, 190, 98, 255];

const buf = new Uint8Array(N * N * 4);

function setPx(x: number, y: number, c: C) {
  if (x < 0 || y < 0 || x >= N || y >= N) return;
  const i = (y * N + x) * 4;
  buf[i] = c[0];
  buf[i + 1] = c[1];
  buf[i + 2] = c[2];
  buf[i + 3] = c[3];
}

function blendPx(x: number, y: number, r: number, g: number, b: number, a: number) {
  if (a <= 0) return;
  if (x < 0 || y < 0 || x >= N || y >= N) return;
  const i = (y * N + x) * 4;
  const sa = a / 255;
  const da = buf[i + 3] / 255;
  const oa = sa + da * (1 - sa);
  if (oa <= 0) return;
  const f = 1 / oa;
  buf[i] = Math.round(((r / 255) * sa + (buf[i] / 255) * da * (1 - sa)) * f * 255);
  buf[i + 1] = Math.round(((g / 255) * sa + (buf[i + 1] / 255) * da * (1 - sa)) * f * 255);
  buf[i + 2] = Math.round(((b / 255) * sa + (buf[i + 2] / 255) * da * (1 - sa)) * f * 255);
  buf[i + 3] = Math.round(oa * 255);
}

function blendC(x: number, y: number, c: C) {
  blendPx(x, y, c[0], c[1], c[2], c[3]);
}

function circle(cx: number, cy: number, r: number, c: C) {
  const sx = cx * S, sy = cy * S, rr = r * S;
  const x0 = Math.max(0, Math.floor(sx - rr));
  const x1 = Math.min(N - 1, Math.ceil(sx + rr));
  const y0 = Math.max(0, Math.floor(sy - rr));
  const y1 = Math.min(N - 1, Math.ceil(sy + rr));
  const rr2 = rr * rr;
  for (let y = y0; y <= y1; y++) {
    const dy = y - sy;
    const dy2 = dy * dy;
    for (let x = x0; x <= x1; x++) {
      const dx = x - sx;
      if (dx * dx + dy2 <= rr2) blendC(x, y, c);
    }
  }
}

function circleRadial(cx: number, cy: number, r: number, px: number, py: number, inner: C, outer: C) {
  const sx = cx * S, sy = cy * S, rr = r * S;
  const x0 = Math.max(0, Math.floor(sx - rr));
  const x1 = Math.min(N - 1, Math.ceil(sx + rr));
  const y0 = Math.max(0, Math.floor(sy - rr));
  const y1 = Math.min(N - 1, Math.ceil(sy + rr));
  const rr2 = rr * rr;
  const hx = px * S, hy = py * S;
  const scale = rr * 1.5;
  for (let y = y0; y <= y1; y++) {
    const dy = y - sy;
    const dy2 = dy * dy;
    for (let x = x0; x <= x1; x++) {
      const dx = x - sx;
      if (dx * dx + dy2 > rr2) continue;
      const d = Math.sqrt((x - hx) * (x - hx) + (y - hy) * (y - hy));
      let t = d / scale;
      if (t < 0) t = 0;
      if (t > 1) t = 1;
      setPx(x, y, [
        Math.round(inner[0] + (outer[0] - inner[0]) * t),
        Math.round(inner[1] + (outer[1] - inner[1]) * t),
        Math.round(inner[2] + (outer[2] - inner[2]) * t),
        255,
      ]);
    }
  }
}

function roundRectGrad(x: number, y: number, w: number, h: number, rad: number, top: C, bottom: C) {
  const sx = x * S, sy = y * S, sw = w * S, sh = h * S, sr = rad * S;
  const x0 = Math.max(0, Math.floor(sx));
  const x1 = Math.min(N - 1, Math.ceil(sx + sw));
  const y0 = Math.max(0, Math.floor(sy));
  const y1 = Math.min(N - 1, Math.ceil(sy + sh));
  const cr0 = top[0], cg0 = top[1], cb0 = top[2];
  const dr = bottom[0] - top[0], dg = bottom[1] - top[1], db = bottom[2] - top[2];
  for (let yy = y0; yy <= y1; yy++) {
    const fy = (yy - sy) / sh;
    const cr = Math.round(cr0 + dr * fy);
    const cg = Math.round(cg0 + dg * fy);
    const cb = Math.round(cb0 + db * fy);
    for (let xx = x0; xx <= x1; xx++) {
      let ok = true;
      if (xx < sx + sr && yy < sy + sr) {
        const ddx = xx - (sx + sr), ddy = yy - (sy + sr);
        if (ddx * ddx + ddy * ddy > sr * sr) ok = false;
      } else if (xx > sx + sw - sr && yy < sy + sr) {
        const ddx = xx - (sx + sw - sr), ddy = yy - (sy + sr);
        if (ddx * ddx + ddy * ddy > sr * sr) ok = false;
      } else if (xx < sx + sr && yy > sy + sh - sr) {
        const ddx = xx - (sx + sr), ddy = yy - (sy + sh - sr);
        if (ddx * ddx + ddy * ddy > sr * sr) ok = false;
      } else if (xx > sx + sw - sr && yy > sy + sh - sr) {
        const ddx = xx - (sx + sw - sr), ddy = yy - (sy + sh - sr);
        if (ddx * ddx + ddy * ddy > sr * sr) ok = false;
      }
      if (!ok) continue;
      setPx(xx, yy, [cr, cg, cb, 255]);
    }
  }
}

function ellipse(cx: number, cy: number, rx: number, ry: number, c: C) {
  const sx = cx * S, sy = cy * S, srx = rx * S, sry = ry * S;
  const x0 = Math.max(0, Math.floor(sx - srx));
  const x1 = Math.min(N - 1, Math.ceil(sx + srx));
  const y0 = Math.max(0, Math.floor(sy - sry));
  const y1 = Math.min(N - 1, Math.ceil(sy + sry));
  const srx2 = srx * srx, sry2 = sry * sry;
  for (let y = y0; y <= y1; y++) {
    const dy = y - sy;
    const term = (dy * dy) / sry2;
    if (term > 1) continue;
    const xr = srx * Math.sqrt(1 - term);
    const xa = Math.ceil(sx - xr);
    const xb = Math.floor(sx + xr);
    for (let x = xa; x <= xb; x++) {
      if (x < 0 || x >= N) continue;
      blendC(x, y, c);
    }
  }
}

function capsule(x1: number, y1: number, x2: number, y2: number, r: number, c: C) {
  const ax = x1 * S, ay = y1 * S, bx = x2 * S, by = y2 * S, rr = r * S;
  const minx = ax < bx ? ax : bx, maxx = ax > bx ? ax : bx;
  const miny = ay < by ? ay : by, maxy = ay > by ? ay : by;
  const x0 = Math.max(0, Math.floor(minx - rr));
  const x1b = Math.min(N - 1, Math.ceil(maxx + rr));
  const y0 = Math.max(0, Math.floor(miny - rr));
  const y1b = Math.min(N - 1, Math.ceil(maxy + rr));
  const dx = bx - ax, dy = by - ay;
  const len2 = dx * dx + dy * dy;
  const rr2 = rr * rr;
  for (let y = y0; y <= y1b; y++) {
    for (let x = x0; x <= x1b; x++) {
      let t = 0;
      if (len2 > 0) t = ((x - ax) * dx + (y - ay) * dy) / len2;
      if (t < 0) t = 0;
      if (t > 1) t = 1;
      const px = ax + t * dx, py = ay + t * dy;
      const ddx = x - px, ddy = y - py;
      if (ddx * ddx + ddy * ddy <= rr2) blendC(x, y, c);
    }
  }
}

function qbezier(p0x: number, p0y: number, p1x: number, p1y: number, p2x: number, p2y: number, n: number) {
  const pts: [number, number][] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const u = 1 - t;
    pts.push([
      u * u * p0x + 2 * u * t * p1x + t * t * p2x,
      u * u * p0y + 2 * u * t * p1y + t * t * p2y,
    ]);
  }
  return pts;
}

function stampCurve(pts: [number, number][], radius: number, r: number, g: number, b: number, baseAlpha: number) {
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const a = baseAlpha * (1 - i / Math.max(1, n - 1));
    circle(pts[i][0], pts[i][1], radius, [r, g, b, Math.round(255 * a)]);
  }
}

// ---------------- render ----------------

// Warm cream background with a soft radial glow.
const hcx = N / 2, hcy = N / 2, hrad = N * 0.58;
const eR = CREAM_EDGE[0], eG = CREAM_EDGE[1], eB = CREAM_EDGE[2];
const cR = CREAM_CENTER[0], cG = CREAM_CENTER[1], cB = CREAM_CENTER[2];
const dr = cR - eR, dg = cG - eG, db = cB - eB;
for (let y = 0; y < N; y++) {
  const dy = y - hcy;
  for (let x = 0; x < N; x++) {
    const dx = x - hcx;
    const d = Math.sqrt(dx * dx + dy * dy);
    let t = 1 - d / hrad;
    if (t < 0) t = 0;
    setPx(x, y, [
      Math.round(eR + dr * t),
      Math.round(eG + dg * t),
      Math.round(eB + db * t),
      255,
    ]);
  }
}

// Soft ground shadow so nothing floats.
ellipse(512, 966, 270, 38, [20, 18, 16, 30]);

// Body (rounded, wider than tall — fills most of the frame).
roundRectGrad(240, 635, 544, 305, 92, [183, 230, 211, 255], [139, 200, 180, 255]);
// Body highlight.
ellipse(404, 682, 72, 116, [218, 246, 238, 55]);

// Ears / side bolts.
circle(278, 380, 36, MINT_DARK);
circle(746, 380, 36, MINT_DARK);

// Head — big, round, friendly.
circleRadial(512, 378, 224, 470, 330, MINT_LIGHT, [143, 208, 190, 255]);

// Scarf around the neck.
roundRectGrad(330, 588, 364, 72, 32, AMBER, AMBER_DARK);
circle(614, 642, 28, AMBER_DARK);

// Face.
circle(432, 372, 66, WHITE); // left sclera
circle(592, 372, 66, WHITE); // right sclera
circle(440, 374, 40, DARK); // left pupil
circle(600, 374, 40, DARK); // right pupil
circle(432, 366, 14, WHITE); // left catchlight
circle(592, 366, 14, WHITE); // right catchlight
circle(436, 370, 6, WHITE); // left glint
circle(604, 370, 6, WHITE); // right glint
circle(358, 444, 32, PINK); // left cheek
circle(666, 444, 32, PINK); // right cheek
// Happy smile (a soft upward curve).
stampCurve(qbezier(466, 452, 512, 500, 558, 452, 20), 11, MOUTH[0], MOUTH[1], MOUTH[2], 0.95);

// Antenna with a glowing tip.
capsule(512, 156, 512, 88, 6, STEM);
circle(512, 80, 58, [252, 190, 98, 40]);
circle(512, 80, 44, [252, 190, 98, 70]);
circle(512, 80, 30, [252, 190, 98, 105]);
circle(512, 80, 24, GLOW);
circle(508, 76, 8, WHITE);

// Arms wrapped around the cup.
capsule(306, 742, 432, 766, 30, ARM);
capsule(718, 742, 592, 766, 30, ARM);
circle(440, 772, 22, MINT_LIGHT); // left hand
circle(584, 772, 22, MINT_LIGHT); // right hand

// Coffee cup held with both hands.
roundRectGrad(414, 694, 196, 152, 30, CUP_LIGHT, CUP_DARK);
ellipse(512, 702, 100, 18, [192, 136, 104, 255]); // rim
ellipse(512, 696, 88, 16, COFFEE); // coffee surface
ellipse(440, 744, 16, 74, [228, 178, 138, 60]); // cup highlight
// Handle (right side).
const handle: [number, number][] = [];
for (let i = 0; i <= 16; i++) {
  const t = i / 16;
  const ang = -Math.PI / 2 + Math.PI * t;
  handle.push([626 + 42 * Math.cos(ang), 770 + 42 * Math.sin(ang)]);
}
stampCurve(handle, 18, CUP_BROWN[0], CUP_BROWN[1], CUP_BROWN[2], 0.95);

// Gentle steam curls rising from the cup.
stampCurve(qbezier(482, 690, 450, 656, 418, 575, 14), 10, 255, 255, 255, 0.72);
stampCurve(qbezier(512, 686, 496, 620, 488, 555, 14), 10, 255, 255, 255, 0.72);
stampCurve(qbezier(542, 690, 574, 624, 598, 570, 14), 10, 255, 255, 255, 0.72);

// ---------------- downsample (3x3 box) -> 1024x1024 ----------------
const out = Buffer.alloc(W * W * 4);
let oi = 0;
for (let oy = 0; oy < W; oy++) {
  const sy0 = oy * S;
  for (let ox = 0; ox < W; ox++) {
    const sx0 = ox * S;
    let r = 0, g = 0, b = 0;
    for (let dy = 0; dy < S; dy++) {
      const base = (sy0 + dy) * N * 4;
      for (let dx = 0; dx < S; dx++) {
        const i = base + (sx0 + dx) * 4;
        r += buf[i];
        g += buf[i + 1];
        b += buf[i + 2];
      }
    }
    const inv = 1 / (S * S);
    out[oi++] = Math.round(r * inv);
    out[oi++] = Math.round(g * inv);
    out[oi++] = Math.round(b * inv);
    out[oi++] = 255;
  }
}

// ---------------- PNG encode ----------------
function crcTable() {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
    t[n] = c >>> 0;
  }
  return t;
}
const CT = crcTable();
function crcOf(data: Buffer) {
  let c = 0xFFFFFFFF;
  for (let i = 0; i < data.length; i++) c = CT[(c ^ data[i]) & 0xFF] ^ (c >>> 8);
  return (c ^ 0xFFFFFFFF) >>> 0;
}
function chunk(type: string, data: Buffer) {
  const b = Buffer.alloc(12 + data.length);
  b.writeUInt32BE(data.length, 0);
  b.write(type, 4, 'ascii');
  data.copy(b, 8);
  b.writeUInt32BE(crcOf(b.slice(4, 8 + data.length)), 8 + data.length);
  return b;
}

const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(W, 0);
ihdr.writeUInt32BE(W, 4);
ihdr[8] = 8; // bit depth
ihdr[9] = 6; // colour type RGBA
ihdr[10] = 0; // compression
ihdr[11] = 0; // filter
ihdr[12] = 0; // interlace

const rows: Buffer[] = [];
for (let y = 0; y < W; y++) {
  rows.push(Buffer.from([0])); // filter byte: none
  rows.push(out.slice(y * W * 4, (y + 1) * W * 4));
}
const idat = deflateSync(Buffer.concat(rows), { level: 9 });
const png = Buffer.concat([sig, chunk('IHDR', ihdr), chunk('IDAT', idat), chunk('IEND', Buffer.alloc(0))]);

mkdirSync('/output', { recursive: true });
writeFileSync('/output/entry.png', png);
