// The flying part of the VTOL game: terrain, controls and landing. No drawing here.
// Units are metres and seconds. x is east, y is up, z is north; yaw 0 faces north.

export const CELL = 30; // terrain triangles are half of a square this wide
export const PAD_RADIUS = 12;
const CRUISE = 210; // metres a second on the wings, about 750 km/h
const BRAKING = 60; // how hard the fans slow it down from that
export const SWITCH_HEIGHT = 15; // needs this much room below before leaning on the wings
export const BELLY = 2; // from the aircraft's centre down to its feet

// Each leg flies from one pad to the next, then round again.
export const pads = [[15, 15], [1215, 4815], [-3585, 6315], [-3285, 1215]].map(([x, z]) => ({ x, z }));

const hash = (x, z) => {
  const n = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return n - Math.floor(n);
};
export { hash };
const smooth = (t) => t * t * (3 - 2 * t);
const clamp = (v, low, high) => Math.max(low, Math.min(high, v));

function noise(x, z) {
  const ix = Math.floor(x), iz = Math.floor(z);
  const u = smooth(x - ix), v = smooth(z - iz);
  const a = hash(ix, iz) * (1 - u) + hash(ix + 1, iz) * u;
  const b = hash(ix, iz + 1) * (1 - u) + hash(ix + 1, iz + 1) * u;
  return a * (1 - v) + b * v;
}

const hills = (x, z) => 95 * noise(x / 270 + 7, z / 270 + 3) ** 1.6 + 16 * noise(x / 80, z / 80) - 20;
for (const pad of pads) pad.y = Math.max(5, Math.min(24, hills(pad.x, pad.z)));

const corners = new Map();
/** Height at a corner of the terrain grid. Never below 0, which is water. */
export function cornerHeight(ix, iz) {
  const key = `${ix},${iz}`;
  let h = corners.get(key);
  if (corners.size > 80000) corners.clear();
  if (h === undefined) {
    const x = ix * CELL, z = iz * CELL;
    h = hills(x, z);
    for (const pad of pads) {
      const flat = 1 - smooth(clamp((Math.hypot(x - pad.x, z - pad.z) - 45) / 90, 0, 1));
      h += (pad.y - h) * flat;
    }
    h = Math.max(0, h);
    corners.set(key, h);
  }
  return h;
}

/** Height of the ground, exactly as it is drawn: two flat triangles per square. */
export function groundAt(x, z) {
  const ix = Math.floor(x / CELL), iz = Math.floor(z / CELL);
  const u = x / CELL - ix, v = z / CELL - iz;
  const a = cornerHeight(ix, iz), b = cornerHeight(ix + 1, iz), c = cornerHeight(ix, iz + 1), d = cornerHeight(ix + 1, iz + 1);
  return u + v < 1 ? a + (b - a) * u + (c - a) * v : d + (c - d) * (1 - u) + (b - d) * (1 - v);
}

// ---------- Things to shoot ----------
const objects = new Map();
/** The tree, house or tower in a terrain square, or null. */
export function objectIn(ix, iz) {
  const key = `${ix},${iz}`;
  if (objects.has(key)) return objects.get(key);
  if (objects.size > 80000) objects.clear();
  const x = (ix + 0.35 + 0.3 * hash(ix, iz + 40)) * CELL, z = (iz + 0.35 + 0.3 * hash(ix + 40, iz)) * CELL;
  const heights = [[0, 0], [1, 0], [0, 1], [1, 1]].map(([i, j]) => cornerHeight(ix + i, iz + j));
  const y = groundAt(x, z), low = Math.min(...heights), slope = Math.max(...heights) - low;
  const vary = hash(ix + 5, iz + 5);
  const chance = hash(ix * 3 + 1, iz * 5 + 2);
  const town = noise(ix / 9 + 50, iz / 9 + 20) > 0.62;
  let object = null;
  if (low > 0.5 && !pads.some((p) => Math.hypot(p.x - x, p.z - z) < 45)) {
    if (town && slope < 9 && chance < 0.6) {
      object = chance < 0.17
        ? { kind: 'tower', half: 4.5 + vary, tall: 13 + 8 * vary, strength: 3, points: 5 }
        : { kind: 'house', half: 4 + 1.5 * vary, tall: 8, strength: 2, points: 3 };
    } else if (!town && chance < 0.26 && y < 36) {
      const half = 3 + 2 * vary;
      object = { kind: 'tree', half, tall: half * 3, strength: 1, points: 1 };
    }
  }
  if (object) Object.assign(object, { key, x, z, y: Math.min(y, low + 1), vary });
  objects.set(key, object);
  return object;
}

const RANGE = 650, BOLT_SPEED = 950, FIRE_EVERY = 0.12;

/** Two lasers that aim themselves at whatever is ahead. */
export class Lasers {
  constructor() { this.reset(); }

  reset() {
    Object.assign(this, { bolts: [], blasts: [], damage: new Map(), aimed: new Map(), lock: null, wait: 0, looked: 0, side: 1, score: 0 });
  }

  destroyed(object) { return (this.damage.get(object.key) ?? 0) >= object.strength; }

  /** The best target in front: close, near the middle, and not behind a hill. */
  findLock(flight) {
    const [sin, cos] = [Math.sin(flight.yaw), Math.cos(flight.yaw)];
    let best = null, bestScore = Infinity;
    const seen = new Set();
    for (let ahead = 45; ahead < RANGE; ahead += CELL * 0.8) {
      const reach = 12 + ahead * 0.22;
      for (let side = -reach; side <= reach; side += CELL * 0.8) {
        const ix = Math.floor((flight.x + sin * ahead + cos * side) / CELL), iz = Math.floor((flight.z + cos * ahead - sin * side) / CELL);
        const object = objectIn(ix, iz);
        if (!object || seen.has(object.key)) continue;
        seen.add(object.key);
        const pending = (this.damage.get(object.key) ?? 0) + (this.aimed.get(object.key) ?? 0);
        const score = ahead + Math.abs(side) * 3 - object.points * 25;
        if (pending >= object.strength || score >= bestScore) continue;
        const top = object.y + object.tall * 0.6;
        const clear = [0.3, 0.5, 0.7, 0.85].every((t) =>
          groundAt(flight.x + (object.x - flight.x) * t, flight.z + (object.z - flight.z) * t) < flight.y + (top - flight.y) * t + 1);
        if (clear) [best, bestScore] = [object, score];
      }
    }
    return best;
  }

  step(flight, firing, dt) {
    this.wait -= dt;
    this.looked -= dt;
    if (this.looked <= 0) { this.lock = this.findLock(flight); this.looked = 0.08; }
    if (firing && this.wait <= 0) {
      this.wait = FIRE_EVERY;
      this.side *= -1;
      const { lock } = this;
      const [sin, cos] = [Math.sin(flight.yaw), Math.cos(flight.yaw)];
      const from = [flight.x + cos * this.side * 3.5 + sin * 2, flight.y + 0.4, flight.z - sin * this.side * 3.5 + cos * 2];
      const to = lock ? [lock.x, lock.y + lock.tall * 0.5, lock.z] : [flight.x + sin * RANGE, flight.y - 12, flight.z + cos * RANGE];
      if (lock) this.aimed.set(lock.key, (this.aimed.get(lock.key) ?? 0) + 1);
      this.bolts.push({ from, to, target: lock, length: Math.hypot(...to.map((v, i) => v - from[i])), gone: 0 });
      this.looked = 0;
    }
    this.bolts = this.bolts.filter((bolt) => {
      bolt.gone += (BOLT_SPEED + Math.max(0, flight.speed)) * dt;
      if (bolt.gone < bolt.length) return true;
      if (bolt.target) this.hit(bolt.target);
      return false;
    });
    for (const blast of this.blasts) blast.age += dt;
    this.blasts = this.blasts.filter((blast) => blast.age < 1.1);
  }

  hit(object) {
    const left = (this.aimed.get(object.key) ?? 1) - 1;
    if (left > 0) this.aimed.set(object.key, left);
    else this.aimed.delete(object.key);
    if (this.destroyed(object)) return;
    this.damage.set(object.key, (this.damage.get(object.key) ?? 0) + 1);
    const finished = this.destroyed(object);
    if (finished) this.score += object.points;
    this.blasts.push({ object, age: 0, big: finished });
  }
}

const towards = (value, target, step) => value + clamp(target - value, -step, step);
export const turnTo = (from, to) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

const MAX_BANK = 1.2; // radians, about 70 degrees

export class Flight {
  constructor(leg = 0) {
    this.leg = leg;
    this.legTime = 0;
    this.lasers = new Lasers();
    this.restart();
  }

  get from() { return pads[this.leg % pads.length]; }
  get to() { return pads[(this.leg + 1) % pads.length]; }
  get height() { return this.y - BELLY - groundAt(this.x, this.z); }
  get distance() { return Math.hypot(this.to.x - this.x, this.to.z - this.z); }
  /** Angle to the next pad, from straight ahead. Positive is to the right. */
  get bearing() { return turnTo(this.yaw, Math.atan2(this.to.x - this.x, this.to.z - this.z)); }

  restart() {
    const { from, to } = this;
    this.lasers.reset();
    Object.assign(this, {
      x: from.x, z: from.z, y: from.y + BELLY,
      yaw: Math.atan2(to.x - from.x, to.z - from.z),
      speed: 0, climb: 0, bank: 0, pitch: 0,
      wings: false, // false: held up by the fans. true: flying on the wings.
      blend: 0, // how far through the change between the two
      state: 'ground', // ground, air, crashed or arrived
      reason: '', legTime: 0,
    });
  }

  nextLeg() {
    this.leg = (this.leg + 1) % pads.length;
    this.restart();
  }

  /** How much further it would travel if it switched to the fans now. */
  get stopping() { return (this.speed * this.speed) / (2 * BRAKING); }

  canSwitch() { return this.state === 'air' && (this.wings || this.height >= SWITCH_HEIGHT); }

  switchMode() {
    if (this.canSwitch()) this.wings = !this.wings;
  }

  /** keys: up, down, left, right, forward, back, fire (booleans) */
  step(keys, dt) {
    if (this.state === 'crashed' || this.state === 'arrived') return;
    const axis = (plus, minus) => (keys[plus] ? 1 : 0) - (keys[minus] ? 1 : 0);
    const rise = axis('up', 'down'), turn = axis('right', 'left'), push = axis('forward', 'back');

    if (this.state === 'ground') {
      if (rise <= 0) return;
      this.state = 'air';
    }
    this.legTime += dt;
    this.blend = towards(this.blend, this.wings ? 1 : 0, dt / 2);

    const { height } = this;
    if (this.wings) {
      this.speed = towards(this.speed, CRUISE * (push > 0 ? 1.35 : push < 0 ? 0.7 : 1), 75 * dt);
      // A banked wing pushes sideways as well as up, so a hard turn loses height.
      this.climb = towards(this.climb, rise * 38 - 16 * (1 - Math.cos(this.bank)), 70 * dt);
    } else {
      this.speed = towards(this.speed, push * (height > 15 ? 24 : 8), (this.speed > 30 ? BRAKING : 16) * dt);
      // The flight controller eases off near the ground.
      const sink = Math.min(8, 1.6 + Math.max(0, height) * 0.45);
      this.climb = towards(this.climb, rise > 0 ? 9 : rise < 0 ? -sink : 0, 12 * dt);
    }
    if (this.speed > 40 && rise >= 0) {
      // At this speed the flight controller lifts it over hills, unless told to descend.
      let ahead = 0;
      for (let t = 0; t <= 1.6; t += 0.1) ahead = Math.max(ahead, groundAt(this.x + Math.sin(this.yaw) * this.speed * t, this.z + Math.cos(this.yaw) * this.speed * t));
      const short = ahead + 26 - this.y;
      if (short > 0) this.climb = Math.max(this.climb, Math.min(60, short * 2.2));
    }
    if (this.y > 220) this.climb = Math.min(this.climb, 0);

    if (this.wings) {
      // Roll into the turn first: the steeper the bank, the faster it comes round.
      this.bank = towards(this.bank, turn * MAX_BANK, 2.4 * dt);
      this.yaw += Math.sin(this.bank) * 0.9 * dt;
    } else {
      // The fans turn it on the spot, staying level.
      this.bank = towards(this.bank, 0, 2.4 * dt);
      this.yaw += turn * dt;
    }
    const pitch = this.wings ? Math.atan2(this.climb, Math.max(20, this.speed)) : -0.03 * push * 4 + (this.blend > 0 ? 0.2 * this.blend : 0);
    this.pitch += (pitch - this.pitch) * Math.min(1, 4 * dt);

    this.x += Math.sin(this.yaw) * this.speed * dt;
    this.z += Math.cos(this.yaw) * this.speed * dt;
    this.y += this.climb * dt;
    this.lasers.step(this, Boolean(keys.fire), dt);
    const near = objectIn(Math.floor(this.x / CELL), Math.floor(this.z / CELL));
    if (near && near.kind !== 'tree' && !this.lasers.destroyed(near) && Math.max(Math.abs(near.x - this.x), Math.abs(near.z - this.z)) < near.half + 2 && this.y - BELLY < near.y + near.tall) {
      Object.assign(this, { state: 'crashed', reason: 'You flew into a building. Next time, shoot it first.', speed: 0, climb: 0 });
      return;
    }
    if (this.height <= 0) this.touchDown();
  }

  touchDown() {
    const { x, z, speed, climb, distance } = this;
    const ground = groundAt(x, z);
    const slope = Math.max(Math.abs(groundAt(x + 3, z) - ground), Math.abs(groundAt(x, z + 3) - ground)) / 3;
    this.y = ground + BELLY;
    const crash = (reason) => Object.assign(this, { state: 'crashed', reason, speed: 0, climb: 0 });
    if (this.wings) return crash('Still on the wings. Switch to the fans before you land.');
    if (Math.abs(speed) > 7) return crash('Too fast over the ground. Slow right down first.');
    if (climb < -6) return crash('Came down too hard.');
    if (ground <= 0.01) return crash('It flies, but it does not float.');
    if (slope > 0.45) return crash('Too steep to land on.');
    Object.assign(this, { speed: 0, climb: 0, bank: 0, pitch: 0, blend: 0 });
    this.state = distance <= PAD_RADIUS ? 'arrived' : 'ground';
    return undefined;
  }

  /** One line of advice for whatever comes next. */
  hint() {
    if (this.state === 'ground') return this.legTime ? 'Not quite the pad. Take off again.' : 'Climb to take off.';
    if (this.state !== 'air') return '';
    if (this.wings) {
      if (this.height < 12) return 'Too low! Climb.';
      if (Math.abs(this.bearing) > 1.6 && this.distance < 1500) return 'You passed it. Switch to the fans and turn round.';
      if (this.distance < this.stopping + 130) return 'Switch to the fans now to slow down!';
      if (this.distance < this.stopping + 700) return 'Get ready to switch to the fans.';
      return Math.abs(this.bearing) > 0.15 ? `Turn ${this.bearing > 0 ? 'right' : 'left'} towards the orange beam.` : 'On course for the orange beam.';
    }
    if (this.speed > 40) return 'Slowing down.';
    if (this.distance > 600) return this.height < SWITCH_HEIGHT ? `Climb to ${SWITCH_HEIGHT} m.` : 'High enough. Switch to the wings.';
    if (this.distance > PAD_RADIUS) return Math.abs(this.bearing) > 0.3 ? 'Turn to face the pad.' : 'Ease forward until you are over the pad.';
    return 'Over the pad. Descend.';
  }
}
