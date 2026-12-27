// Draws the VTOL game as flat-shaded polygons on a 2D canvas, back to front.
import { BELLY, CELL, PAD_RADIUS, cornerHeight, groundAt, hash, objectIn, pads } from './vtol.js';

const SKY = [108, 197, 238], HAZE = [196, 232, 247];
const VIEW = 34; // squares drawn in each direction
const NEAR = 1;

const rgb = ([r, g, b]) => `rgb(${r | 0},${g | 0},${b | 0})`;
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const shade = (colour, k) => (k > 1 ? mix(colour, [255, 255, 255], k - 1) : mix([24, 38, 44], colour, k));
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const minus = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const LIGHT = [-0.5, 0.75, -0.43];
const upNormal = (a, b, c) => {
  let n = cross(minus(b, a), minus(c, a));
  const size = Math.hypot(...n) * (n[1] < 0 ? -1 : 1);
  return n.map((v) => v / size);
};
const lit = (a, b, c) => { const n = upNormal(a, b, c); return n[0] * LIGHT[0] + n[1] * LIGHT[1] + n[2] * LIGHT[2]; };

// ---------- The aircraft ----------
// A crescent flying wing, 200 units across and 72 deep, with a notch in the trailing edge
// and two raised pods that each hold two ducted fans. Right half only; the left mirrors it.
// Each row: distance out from the middle, trailing edge, leading edge, height of the top.
const stations = [
  [0, -7, 36, 9], [10, -8, 35.4, 9], [18, -13, 34, 8.8], [23, -25, 33, 8.4], [30, -34, 31, 7.8], [40, -35, 27, 7],
  [52, -34, 21, 6], [64, -33.5, 13, 5], [76, -34, 3, 4], [88, -35, -11, 3], [96, -36.5, -24, 2], [100, -38, -36, 1.4],
];
const wing = [...stations.slice(1).reverse().map(([x, ...rest]) => [-x, ...rest]), ...stations];
const UNIT = 0.085; // metres per model unit, so about 17 m across
const outline = [...wing.map(([x, back]) => [x, 0, back]), ...[...wing].reverse().map(([x, , front]) => [x, 0, front])];
const ring = (cx, cz, r, y, n, turn = 0) =>
  Array.from({ length: n }, (_, i) => {
    const a = turn + (i / n) * Math.PI * 2;
    return [cx + Math.cos(a) * r, y, cz + Math.sin(a) * r];
  });
const fans = [[-41, 13], [-41, -23], [41, 13], [41, -23]];
const WHITE = [246, 249, 250], DARK = [22, 28, 32];

function aircraftFaces() {
  const faces = [];
  // Top skin: two strips per station, so the wing is highest along its middle.
  for (let i = 0; i < wing.length - 1; i++) {
    const [x1, b1, f1, h1] = wing[i], [x2, b2, f2, h2] = wing[i + 1];
    const m1 = b1 + (f1 - b1) * 0.5, m2 = b2 + (f2 - b2) * 0.5;
    faces.push([[[x1, 2, b1], [x2, 2, b2], [x2, h2, m2], [x1, h1, m1]], WHITE, 'skin']);
    faces.push([[[x1, h1, m1], [x2, h2, m2], [x2, 2, f2], [x1, 2, f1]], WHITE, 'skin']);
  }
  return faces;
}
const skin = aircraftFaces();
const edges = outline.map(([x, , z], i) => {
  const [x2, , z2] = outline[(i + 1) % outline.length];
  return [[x, 2, z], [x2, 2, z2], [x2 * 0.99, -4, z2], [x * 0.99, -4, z]];
});
const pods = [-41, 41].map((x) => {
  const plan = (y, w, back, front) => [
    [x - w, y, back + w * 0.7], [x - w * 0.5, y, back], [x + w * 0.5, y, back], [x + w, y, back + w * 0.7],
    [x + w, y, front - w * 0.7], [x + w * 0.5, y, front], [x - w * 0.5, y, front], [x - w, y, front - w * 0.7],
  ];
  const low = plan(5, 13, -37, 27), high = plan(14, 9.5, -33, 23);
  return { x, top: high, sides: low.map((p, i) => [p, low[(i + 1) % 8], high[(i + 1) % 8], high[i]]) };
});

/** Height of the wing's top skin at a point, so markings can lie exactly on it. */
function skinHeight(x, z) {
  let i = 0;
  while (i < wing.length - 2 && wing[i + 1][0] < x) i++;
  const t = (x - wing[i][0]) / (wing[i + 1][0] - wing[i][0]);
  const [, back, front, top] = wing[i].map((v, k) => v + (wing[i + 1][k] - v) * t);
  const middle = (back + front) / 2;
  return 2 + (top - 2) * Math.max(0, 1 - Math.abs(z - middle) / ((front - back) / 2));
}

// Markings, placed as on the original: where the text starts, which way it reads, which
// way is up for it, and its height, all in model units.
const NAVY = 'rgb(38,52,140)';
const markings = [
  { text: 'NEVA-\u00b51', at: [68, -30], along: [0, 1], up: [-1, 0], size: 6.6, colour: 'rgb(22,28,32)' },
  { text: 'NEVA-\u00b51', at: [-68, 7], along: [0, -1], up: [1, 0], size: 6.6, colour: 'rgb(22,28,32)' },
  { text: 'NEVA', at: [12, 24.5], along: [-1, 0], up: [0, -1], size: 8.5, colour: NAVY },
  { text: 'AEROSPACE', at: [12, 29.5], along: [-1, 0], up: [0, -1], size: 3.9, colour: NAVY },
];

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.c = canvas.getContext('2d');
    this.resize();
  }

  resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    this.w = this.canvas.clientWidth;
    this.h = this.canvas.clientHeight;
    this.canvas.width = Math.round(this.w * dpr);
    this.canvas.height = Math.round(this.h * dpr);
    this.c.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.c.lineJoin = 'round';
  }

  /** eye: [x, y, z]. yaw, pitch: where it looks. middle: how far down the screen that point is. */
  look(eye, yaw, pitch, middle = 0.5, rush = 0) {
    const [sy, cy, sp, cp] = [Math.sin(yaw), Math.cos(yaw), Math.sin(pitch), Math.cos(pitch)];
    Object.assign(this, { eye, yaw, middle, basis: [sy, cy, sp, cp] });
    this.focal = Math.max(this.w * 0.62, this.h * 0.95) * (1 - 0.3 * rush);
  }

  toView([x, y, z]) {
    const [sy, cy, sp, cp] = this.basis;
    const dx = x - this.eye[0], dy = y - this.eye[1], dz = z - this.eye[2];
    const ahead = dx * sy + dz * cy;
    return [dx * cy - dz * sy, dy * cp - ahead * sp, ahead * cp + dy * sp];
  }

  toScreen([x, y, z]) {
    return [this.w / 2 + (x / z) * this.focal, this.h * this.middle - (y / z) * this.focal];
  }

  polygon(points, colour, seams = true) {
    const view = points.map((p) => this.toView(p));
    let shape = view;
    if (view.some((p) => p[2] < NEAR)) {
      // Cut off whatever is behind the camera.
      shape = [];
      view.forEach((a, i) => {
        const b = view[(i + 1) % view.length];
        if (a[2] >= NEAR) shape.push(a);
        if (a[2] >= NEAR !== b[2] >= NEAR) {
          const t = (NEAR - a[2]) / (b[2] - a[2]);
          shape.push(a.map((v, k) => v + (b[k] - v) * t));
        }
      });
      if (shape.length < 3) return;
    }
    const { c } = this;
    c.beginPath();
    for (const p of shape) c.lineTo(...this.toScreen(p));
    c.closePath();
    c.fillStyle = colour;
    c.fill();
    if (seams) { c.strokeStyle = colour; c.lineWidth = 1; c.stroke(); }
  }

  sky() {
    const { c, w, h } = this;
    const horizon = h * this.middle + Math.tan(Math.asin(this.basis[2])) * this.focal;
    const g = c.createLinearGradient(0, 0, 0, Math.max(1, horizon));
    g.addColorStop(0, rgb(SKY));
    g.addColorStop(1, rgb(HAZE));
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
  }

  terrain(target, lasers) {
    const { eye, basis: [sy, cy] } = this;
    const cx = Math.floor(eye[0] / CELL), cz = Math.floor(eye[2] / CELL);
    const cells = [];
    for (let i = -VIEW; i <= VIEW; i++) {
      for (let j = -VIEW; j <= VIEW; j++) {
        const x = (cx + i + 0.5) * CELL - eye[0], z = (cz + j + 0.5) * CELL - eye[2];
        const ahead = x * sy + z * cy, side = Math.abs(x * cy - z * sy);
        const far = Math.hypot(x, z);
        if (far > VIEW * CELL) continue;
        if (far > 5 * CELL && (ahead < -CELL || side > ahead * (this.w / 2 / this.focal) + CELL * 1.6)) continue;
        cells.push([far, cx + i, cz + j]);
      }
    }
    cells.sort((a, b) => b[0] - a[0]);
    const reach = VIEW * CELL;
    for (const [far, ix, iz] of cells) {
      const haze = Math.max(0, Math.min(1, (far / reach - 0.45) / 0.5));
      const corner = (i, j) => [i * CELL, cornerHeight(i, j), j * CELL];
      const a = corner(ix, iz), b = corner(ix + 1, iz), c = corner(ix, iz + 1), d = corner(ix + 1, iz + 1);
      const triangles = [[a, b, c], [d, c, b]].sort((p, q) => this.depth(q) - this.depth(p));
      for (const [p, q, r] of triangles) this.polygon([p, q, r], rgb(mix(this.ground(p, q, r, ix, iz), HAZE, haze)));
      const pad = pads.find((o) => Math.floor(o.x / CELL) === ix && Math.floor(o.z / CELL) === iz);
      if (pad) this.pad(pad, pad === target, haze);
      else {
        const object = objectIn(ix, iz);
        if (object) this.object(object, haze, lasers);
      }
    }
  }

  depth(points) { return points.reduce((sum, p) => sum + this.toView(p)[2], 0); }

  ground(p, q, r, ix, iz) {
    const height = (p[1] + q[1] + r[1]) / 3;
    if (height < 0.05) return shade([47, 143, 196], 0.94 + 0.08 * hash(ix, iz));
    const light = lit(p, q, r);
    const low = Math.min(p[1], q[1], r[1]);
    const base = low < 0.05 ? [236, 217, 150] : height > 44 ? [226, 222, 205] : height > 33 ? [160, 158, 104] : [176, 196, 66];
    return shade(base, 0.32 + light * 0.86 + 0.05 * hash(ix + 9, iz));
  }

  object(object, haze, lasers) {
    const { kind, x, y, z, half, tall, vary } = object;
    const fill = (points, colour, k) => this.polygon(points, rgb(mix(shade(colour, k), HAZE, haze)));
    if (lasers?.destroyed(object)) {
      const mark = ring(x, z, half * 1.3, 0, 7, vary * 6).map(([a, , b]) => [a, groundAt(a, b) + 0.15, b]);
      this.polygon(mark, rgb(mix([74, 66, 52], HAZE, haze)), false);
      return;
    }
    const base = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [x + i * half, y - 0.8, z + j * half]);
    // South, east, north and west faces, lit from the south-west.
    const light = [1, 0.7, 0.62, 0.88];
    const [ex, , ez] = this.eye;
    const facing = [ez < z - half, ex > x + half, ez > z + half, ex < x - half];
    if (kind === 'tree') {
      const top = [x, y + tall, z];
      base.map((p, i) => [[p, base[(i + 1) % 4], top], light[i]])
        .sort((p, q) => this.depth(q[0]) - this.depth(p[0])).slice(1)
        .forEach(([side, k]) => fill(side, [74, 122, 52], k));
      return;
    }
    const wallTop = kind === 'tower' ? tall : tall * 0.55;
    const up = base.map(([a, , b]) => [a, y + wallTop, b]);
    const wall = kind === 'tower' ? [198, 212, 220] : [250, 240, 220];
    base.forEach((p, i) => {
      if (!facing[i]) return;
      const q = base[(i + 1) % 4], n = (i + 1) % 4;
      fill([p, q, up[n], up[i]], wall, light[i]);
      if (haze > 0.55) return;
      // Windows: bands on a tower, one or two on a house.
      const at = (s, h) => [p[0] + (q[0] - p[0]) * s, y + h, p[2] + (q[2] - p[2]) * s];
      if (kind === 'tower') for (let h = 2.6; h < tall - 2; h += 3.4) this.polygon([at(0.12, h), at(0.88, h), at(0.88, h + 1.5), at(0.12, h + 1.5)], rgb(mix(shade([44, 84, 110], light[i]), HAZE, haze)), false);
      else for (const s of [0.2, 0.6]) this.polygon([at(s, 1.2), at(s + 0.2, 1.2), at(s + 0.2, 3), at(s, 3)], rgb(mix(shade([44, 84, 110], light[i]), HAZE, haze)), false);
    });
    if (kind === 'tower') { fill(up, [226, 234, 238], 1.05); return; }
    const roof = vary > 0.5 ? [205, 78, 44] : [176, 92, 52];
    const a = [x, y + tall, z - half], b = [x, y + tall, z + half];
    const slopes = [[[up[1], up[2], b, a], 0.8], [[up[3], up[0], a, b], 1], [[up[0], up[1], a], 0.95], [[up[2], up[3], b], 0.62]];
    slopes.sort((p, q) => this.depth(q[0]) / q[0].length - this.depth(p[0]) / p[0].length).forEach(([side, k]) => fill(side, side.length === 3 ? wall : roof, k));
  }

  shots(lasers) {
    const { c } = this;
    const line = (a, b, colour, width) => {
      const [p, q] = [this.toView(a), this.toView(b)];
      if (p[2] < NEAR || q[2] < NEAR) return;
      c.beginPath();
      c.moveTo(...this.toScreen(p));
      c.lineTo(...this.toScreen(q));
      c.strokeStyle = colour;
      c.lineWidth = width;
      c.lineCap = 'round';
      c.stroke();
    };
    for (const { from, to, length, gone } of lasers.bolts) {
      const at = (d) => from.map((v, i) => v + (to[i] - v) * Math.max(0, Math.min(1, d / length)));
      line(at(gone - 60), at(gone), '#ff3b1f', 6);
      line(at(gone - 55), at(gone), '#fff1c9', 2.2);
    }
    for (const { object, age, big } of lasers.blasts) {
      const middle = [object.x, object.y + object.tall * 0.4, object.z];
      const view = this.toView(middle);
      if (view[2] < 4) continue;
      const [sx, sy] = this.toScreen(view), k = this.focal / view[2];
      if (age < 0.22) {
        // A flash with corners, to match everything else.
        const r = (big ? object.tall * 0.9 : 3.5) * k * (0.5 + age * 4);
        c.beginPath();
        for (let i = 0; i < 14; i++) {
          const a = (i / 14) * Math.PI * 2 + object.vary * 6, q = r * (i % 2 ? 0.55 : 1);
          c.lineTo(sx + Math.cos(a) * q, sy + Math.sin(a) * q);
        }
        c.fillStyle = age < 0.1 ? '#fffbe0' : '#ffb02e';
        c.fill();
      }
      const own = object.kind === 'tree' ? '#4a7a34' : object.kind === 'tower' ? '#b7c5cd' : '#cd4e2c';
      for (let i = 0; i < (big ? 14 : 4); i++) {
        const a = hash(i, object.vary * 99) * Math.PI * 2, speed = 9 + 16 * hash(i + 7, object.vary * 55);
        const up = 10 + 17 * hash(i + 3, object.vary * 31);
        const p = [middle[0] + Math.cos(a) * speed * age, middle[1] + up * age - 16 * age * age, middle[2] + Math.sin(a) * speed * age];
        const v = this.toView(p);
        if (v[2] < 2) continue;
        const [x, y] = this.toScreen(v), size = (big ? 1.9 : 1) * (1.1 - age) * (this.focal / v[2]), spin = age * 9 + i;
        c.beginPath();
        for (let n = 0; n < 3; n++) c.lineTo(x + Math.cos(spin + n * 2.1) * size, y + Math.sin(spin + n * 2.1) * size);
        c.fillStyle = [own, '#ff6a33', own, '#ffd166'][i % 4];
        c.fill();
      }
    }
  }

  /** Corners round the thing the lasers will hit next. */
  target(object) {
    const v = this.toView([object.x, object.y + object.tall * 0.5, object.z]);
    if (v[2] < 20) return;
    const [x, y] = this.toScreen(v), r = Math.max(9, (object.tall * 0.7 * this.focal) / v[2]), { c } = this;
    c.beginPath();
    for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      c.moveTo(x + i * r, y + j * r * 0.45);
      c.lineTo(x + i * r, y + j * r);
      c.lineTo(x + i * r * 0.45, y + j * r);
    }
    c.strokeStyle = '#d2260a';
    c.lineWidth = 2.5;
    c.stroke();
  }

  /** Streaks of air rushing past, for speed. */
  streaks(flight, seconds, amount) {
    const { c, w, h } = this;
    const cx = w / 2, cy = h * 0.36;
    c.strokeStyle = `rgba(255,255,255,${0.75 * amount})`;
    c.lineCap = 'round';
    for (let i = 0; i < 34; i++) {
      const life = (seconds * (1.5 + hash(i, 1)) + hash(i, 2)) % 1;
      const a = hash(i, Math.floor(seconds * (1.5 + hash(i, 1)) + hash(i, 2)) + 3) * Math.PI * 2;
      const near = (0.25 + life * life * 0.95) * Math.max(w, h) * 0.6, far = near + 20 + 130 * life * amount;
      c.lineWidth = 0.6 + 2.2 * life;
      c.beginPath();
      c.moveTo(cx + Math.cos(a) * near, cy + Math.sin(a) * near);
      c.lineTo(cx + Math.cos(a) * far, cy + Math.sin(a) * far);
      c.stroke();
    }
  }

  pad({ x, y, z }, isTarget, haze) {
    const flat = (points, colour) => this.polygon(points, rgb(mix(colour, HAZE, haze)), false);
    const paint = isTarget ? [255, 106, 51] : [250, 252, 252];
    flat(ring(x, z, PAD_RADIUS, y + 0.05, 8, Math.PI / 8), [52, 66, 74]);
    flat(ring(x, z, PAD_RADIUS * 0.84, y + 0.05, 8, Math.PI / 8), paint);
    flat(ring(x, z, PAD_RADIUS * 0.72, y + 0.05, 8, Math.PI / 8), [52, 66, 74]);
    const bar = (l, r, b, f) => flat([[x + l, y + 0.05, z + b], [x + r, y + 0.05, z + b], [x + r, y + 0.05, z + f], [x + l, y + 0.05, z + f]], [250, 252, 252]);
    bar(-4.2, -2.4, -5, 5);
    bar(2.4, 4.2, -5, 5);
    bar(-2.4, 2.4, -0.9, 0.9);
  }

  /** A beam of light over the pad to fly to, visible through hills. */
  beam({ x, y, z }) {
    // Close up the pad speaks for itself.
    const fade = Math.max(0, Math.min(0.8, (Math.hypot(x - this.eye[0], z - this.eye[2]) - 110) / 80));
    if (!fade) return;
    const [vx, , vz] = this.toView([x, y, z]);
    if (vz < 12) return;
    const [sx, bottom] = this.toScreen(this.toView([x, y, z]));
    const top = this.toScreen(this.toView([x, y + 420, z]))[1];
    const half = Math.max(2.5, (3 / vz) * this.focal);
    const g = this.c.createLinearGradient(0, top, 0, bottom);
    g.addColorStop(0, 'rgba(255,106,51,0)');
    g.addColorStop(1, `rgba(255,106,51,${fade})`);
    this.c.fillStyle = g;
    if (Math.abs(vx) < vz * 3) this.c.fillRect(sx - half, top, half * 2, bottom - top);
  }

  /** Four landing legs. `down` is 1 when they stand and 0 when folded flat under the wing. */
  legs(down, place) {
    if (down < 0.03) return; // Folded away inside the hull.
    const long = BELLY / UNIT - 4;
    const swing = (1 - down * down * (3 - 2 * down)) * (Math.PI / 2);
    for (const [x, z] of [[-41, 15], [41, 15], [-41, -22], [41, -22]]) {
      const out = Math.sign(x) * 7 * Math.cos(swing);
      // The leg swings up and back, like a door closing.
      const at = (d, side = 0, fore = 0) => place([x + (out * d) / long + side, -4 - Math.cos(swing) * d - Math.sin(swing) * fore, z - Math.sin(swing) * d + Math.cos(swing) * fore]);
      this.polygon([at(0, -2.2), at(0, 2.2), at(long, 1.3), at(long, -1.3)], 'rgb(58,70,78)');
      this.polygon([at(0, 0, -2.2), at(0, 0, 2.2), at(long, 0, 1.3), at(long, 0, -1.3)], 'rgb(98,112,120)');
      // The foot stays level all the way up, so it ends flat against the belly.
      const foot = (side, fore) => place([x + out + side, -4 - Math.cos(swing) * long, z - Math.sin(swing) * long + fore]);
      this.polygon([foot(-4.5, -4.5), foot(4.5, -4.5), foot(4.5, 4.5), foot(-4.5, 4.5)], 'rgb(255,106,51)');
    }
  }

  marking({ text, at, along, up, size, colour }, place) {
    const { c } = this;
    c.save();
    c.font = '800 130px "Hanken Grotesk Variable", system-ui, sans-serif';
    c.fillStyle = colour;
    // One letter at a time, each lying flat on the skin right where it is.
    let gone = 0;
    for (const letter of text) {
      const wide = (c.measureText(letter).width / 100) * size;
      const spot = (l, t) => {
        const x = at[0] + along[0] * (gone + l) + up[0] * t, z = at[1] + along[1] * (gone + l) + up[1] * t;
        return this.toView(place([x, skinHeight(x, z) + 0.05, z]));
      };
      const [o, u, v] = [spot(0, 0), spot(wide, 0), spot(0, size)];
      gone += wide;
      // Skip letters on a part of the wing that slopes away from the eye.
      const normal = cross(minus(u, o), minus(v, o));
      if (dot(normal, o) <= 0 || o[2] < NEAR || u[2] < NEAR || v[2] < NEAR) continue;
      const [p, q, r] = [o, u, v].map((point) => this.toScreen(point));
      const k = (wide / size) * 100;
      c.save();
      c.transform((q[0] - p[0]) / k, (q[1] - p[1]) / k, (p[0] - r[0]) / 100, (p[1] - r[1]) / 100, p[0], p[1]);
      c.fillText(letter, 0, 0);
      c.restore();
    }
    c.restore();
  }

  /** Lines of air: each has points in model units, and a bright dash that runs along it. */
  air(lines, place, dash, strength) {
    if (strength < 0.03) return;
    const { c } = this;
    c.lineCap = 'round';
    c.lineJoin = 'round';
    for (const { points, at, width } of lines) {
      const view = points.map((p) => this.toView(place(p)));
      if (view.some((p) => p[2] < NEAR)) continue;
      const line = view.map((p) => this.toScreen(p));
      const size = (width * UNIT * this.focal) / view[0][2];
      const trace = (from, to) => {
        c.beginPath();
        for (let i = from; i <= to; i++) c.lineTo(...line[i]);
        c.stroke();
      };
      c.strokeStyle = `rgba(70,130,180,${0.32 * strength})`;
      c.lineWidth = size;
      trace(0, line.length - 1);
      const head = Math.floor(at * (line.length + dash)), tail = head - dash;
      if (Math.min(head, line.length - 1) <= Math.max(0, tail)) continue;
      c.strokeStyle = `rgba(255,255,255,${0.95 * strength})`;
      c.lineWidth = Math.max(1.5, size * 1.2);
      trace(Math.max(0, tail), Math.min(head, line.length - 1));
    }
  }

  /** Air blown down by the fans. It swings backwards as the wings take over. */
  downwash(flight, seconds, place) {
    const { blend } = flight;
    if (blend > 0.97) return;
    const angle = blend * (Math.PI / 2), drop = Math.max(0, flight.height + BELLY) / UNIT;
    const long = Math.min(120, drop * 0.94), lines = [];
    const pace = 1.7 + Math.max(-0.5, Math.min(0.8, flight.climb * 0.09));
    fans.forEach(([fx, fz], f) => {
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * Math.PI * 2 + f, points = [];
        for (let i = 0; i <= 14; i++) {
          const d = (i / 14) * long, r = 6 + d * 0.05, turn = a + d * 0.006;
          points.push([fx + Math.cos(turn) * r, -5 - d * Math.cos(angle), fz + Math.sin(turn) * r - d * Math.sin(angle)]);
        }
        lines.push({ points, at: (seconds * pace + hash(f, k)) % 1, width: 1.7 });
      }
    });
    this.air(lines, place, 5, 1 - blend);

    // Close to the ground it hits and spreads out in rings.
    const near = (1 - blend) * Math.max(0, 1 - flight.height / 22);
    if (near < 0.03) return;
    const { c } = this;
    for (let k = 0; k < 3; k++) {
      const life = (seconds * 0.9 + k / 3) % 1, r = 5 + life * 15;
      const loop = Array.from({ length: 28 }, (_, i) => {
        const x = flight.x + Math.cos((i / 28) * Math.PI * 2) * r, z = flight.z + Math.sin((i / 28) * Math.PI * 2) * r;
        return this.toView([x, Math.max(0, groundAt(x, z)) + 0.2, z]);
      });
      if (loop.some((p) => p[2] < NEAR)) continue;
      c.beginPath();
      for (const p of loop) c.lineTo(...this.toScreen(p));
      c.closePath();
      c.strokeStyle = `rgba(255,255,255,${0.8 * near * (1 - life)})`;
      c.lineWidth = Math.max(1.5, (0.5 * this.focal) / loop[0][2]);
      c.stroke();
    }
  }

  /** Air sucked into the fans from above, or flowing back over the wing. */
  overWing(flight, seconds, place) {
    const { blend } = flight;
    if (blend < 0.97) {
      const lines = fans.flatMap(([fx, fz], f) => [0, 1, 2].map((k) => {
        const a = (k / 3) * Math.PI * 2 + f * 0.7;
        const points = Array.from({ length: 9 }, (_, i) => {
          const up = 1 - i / 8, r = 3.5 + 11 * up * up;
          return [fx + Math.cos(a) * r, 16 + 30 * up, fz + Math.sin(a) * r];
        });
        return { points, at: (seconds * 1.6 + hash(f + 7, k)) % 1, width: 1.2 };
      }));
      this.air(lines, place, 4, 0.8 * (1 - blend));
    }
    if (blend > 0.03) {
      const lines = [-92, -80, -68, -58, -22, -11, 0, 11, 22, 58, 68, 80, 92].map((x, k) => {
        const points = Array.from({ length: 23 }, (_, i) => {
          const z = 70 - i * 11;
          const [, back, front] = wing.reduce((p, q) => (Math.abs(q[0] - x) < Math.abs(p[0] - x) ? q : p));
          // Rise over the leading edge, follow the skin, then trail away behind.
          const y = z > front ? 2 + 3 * Math.max(0, 1 - (z - front) / 30) : z > back ? skinHeight(x, z) + 2.5 : 3 - (back - z) * 0.03;
          return [x, y, z];
        });
        return { points, at: (seconds * 1.9 + hash(k, 5)) % 1, width: 2 };
      });
      this.air(lines, place, 7, blend);
    }
  }

  /** Specks of dust hanging in the air. They stretch the opposite way to the movement. */
  dust(flight, strength) {
    const vx = Math.sin(flight.yaw) * flight.speed, vz = Math.cos(flight.yaw) * flight.speed, vy = flight.climb;
    const alpha = strength * Math.min(1, Math.hypot(vx, vy, vz) / 6);
    if (alpha < 0.05) return;
    const { c } = this, box = 56;
    const wrap = (v, about) => about - box / 2 + ((((v - about) % box) + box) % box);
    c.strokeStyle = `rgba(255,255,255,${0.75 * alpha})`;
    c.lineCap = 'round';
    for (let i = 0; i < 60; i++) {
      const p = [wrap(hash(i, 11) * box, flight.x), wrap(hash(i, 12) * box, flight.y), wrap(hash(i, 13) * box, flight.z)];
      if (p[1] < groundAt(p[0], p[2])) continue;
      const a = this.toView(p), b = this.toView([p[0] - vx * 0.22, p[1] - vy * 0.28, p[2] - vz * 0.22]);
      if (a[2] < 6 || b[2] < 6) continue;
      c.lineWidth = Math.max(1, (0.12 * this.focal) / a[2]);
      c.beginPath();
      c.moveTo(...this.toScreen(a));
      c.lineTo(...this.toScreen(b));
      c.stroke();
    }
  }

  aircraft(flight, seconds, { shadow = true, air = seconds } = {}) {
    const { x, y, z, yaw, pitch, bank, blend } = flight;
    const [sy, cy, sp, cp, sb, cb] = [Math.sin(yaw), Math.cos(yaw), Math.sin(pitch), Math.cos(pitch), Math.sin(bank), Math.cos(bank)];
    const place = ([px, py, pz]) => {
      const rx = px * cb + py * sb, ry = py * cb - px * sb;
      const fy = ry * cp + pz * sp, fz = pz * cp - ry * sp;
      return [x + (rx * cy + fz * sy) * UNIT, y + fy * UNIT, z + (fz * cy - rx * sy) * UNIT];
    };
    if (shadow) {
      const cast = outline.map((p) => { const [a, , b] = place(p); return [a, groundAt(a, b) + 0.1, b]; });
      this.polygon(cast, 'rgba(20,34,30,.38)', false);
    }
    const draw = (face, colour, base = 0.5, gain = 0.62) => {
      const world = face.map(place);
      this.polygon(world, rgb(shade(colour, base + gain * Math.max(0, lit(world[0], world[1], world[2])))));
    };
    const backToFront = (list, points = (f) => f) => [...list].sort((p, q) => {
      const mean = (f) => this.depth(points(f).map(place)) / points(f).length;
      return mean(q) - mean(p);
    });

    const flying = flight.state === 'air';
    if (flying) this.downwash(flight, air, place);
    this.legs(1 - blend, place);
    this.polygon(outline.map(([px, , pz]) => place([px, -4, pz])), rgb(DARK));
    for (const edge of backToFront(edges)) this.polygon(edge.map(place), rgb(DARK));
    for (const [face, colour] of backToFront(skin, ([f]) => f)) draw(face, colour);
    for (const mark of markings) this.marking(mark, place);
    for (const pod of backToFront(pods, (p) => p.top)) {
      for (const side of backToFront(pod.sides)) {
        const world = side.map(place);
        const n = upNormal(world[0], world[1], world[2]);
        this.polygon(world, rgb(shade([222, 230, 234], 0.62 + 0.4 * Math.max(0, n[0] * LIGHT[0] + n[1] * LIGHT[1] + n[2] * LIGHT[2]))));
      }
      draw(pod.top, WHITE, 0.56);
      for (const [fx, fz] of fans.filter(([px]) => px === pod.x)) {
        this.polygon(ring(fx, fz, 8, 14.2, 12).map(place), rgb([205, 214, 219]), false);
        this.polygon(ring(fx, fz, 7, 14.3, 12).map(place), rgb(DARK), false);
        // Fans spin fast to hover and idle once the wings take over.
        const turn = seconds * (flight.state === 'air' ? 26 - 22 * blend : 0) * (fx * fz > 0 ? 1 : -1);
        for (let k = 0; k < 3; k++) {
          const a = turn + (k * Math.PI * 2) / 3;
          const at = (r, off) => [fx + Math.cos(a + off) * r, 14.4, fz + Math.sin(a + off) * r];
          this.polygon([[fx, 14.4, fz], at(6.6, -0.25), at(6.6, 0.25)].map(place), 'rgb(150,164,172)', false);
        }
      }
    }
    if (flying) this.overWing(flight, air, place);
    if (blend > 0.5 && flying) {
      // Air streaming off the wingtips.
      for (const tip of [-99, 99]) {
        this.polygon([[tip - 1, 0, -38], [tip + 1, 0, -38], [tip, 0, -38 - 150 * (blend - 0.5)]].map(place), 'rgba(255,255,255,.55)', false);
      }
    }
  }
}
