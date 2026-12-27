import test from 'node:test';
import assert from 'node:assert/strict';
import { CELL, Flight, PAD_RADIUS, groundAt, objectIn, pads } from '../src/vtol.js';

const DT = 1 / 60;
const run = (f, keys, seconds) => { for (let i = 0; i < seconds * 60; i++) f.step(typeof keys === 'function' ? keys(f) : keys, DT); };

// A simple pilot that does what the hints say.
const pilot = (fire) => (f) => {
  // On the wings, start rolling level before the nose gets there.
  const aim = f.wings ? f.bearing - f.bank * 0.3 : f.bearing;
  const keys = { left: aim < -0.04, right: aim > 0.04, fire };
  if (f.state === 'ground') return { up: true };
  if (f.wings) {
    if (f.distance < f.stopping + 80) f.switchMode();
  } else if (f.distance > 600 && f.speed < 40) {
    keys.up = f.height < 40;
    if (!keys.up) f.switchMode();
  } else if (f.distance > PAD_RADIUS * 0.6) {
    keys.forward = Math.abs(f.bearing) < 0.4 && f.speed < Math.max(3, f.distance / 3);
    keys.back = f.speed > Math.max(4, f.distance / 2.5);
  } else {
    keys.forward = f.speed < -0.3;
    keys.back = f.speed > 0.3;
    keys.down = Math.abs(f.speed) < 2;
  }
  return keys;
};

pads.forEach((_, leg) => {
  test(`leg ${leg + 1} can be flown from pad to pad, shooting on the way`, () => {
    const f = new Flight(leg);
    let fastest = 0;
    run(f, (g) => { fastest = Math.max(fastest, g.speed); return pilot(true)(g); }, 120);
    assert.equal(f.state, 'arrived', `${f.state} ${f.reason} ${Math.round(f.distance)} m away`);
    assert.ok(f.legTime < 75, `took ${f.legTime.toFixed(0)} s`);
    assert.ok(fastest >= 5 * 42, `reached ${fastest} m/s`);
    assert.ok(f.lasers.score > 10, `scored ${f.lasers.score}`);
    console.log(`leg ${leg + 1}: ${f.legTime.toFixed(0)} s, ${f.lasers.score} points`);
  });
});

test('cannot switch to the wings on the ground or too low', () => {
  const f = new Flight();
  f.switchMode();
  assert.equal(f.wings, false);
  run(f, { up: true }, 0.8);
  f.switchMode();
  assert.equal(f.wings, false);
  run(f, { up: true }, 3);
  f.switchMode();
  assert.equal(f.wings, true);
});

test('it banks to turn on the wings, and turns level on the fans', () => {
  const f = new Flight();
  run(f, { up: true }, 5);
  const before = f.yaw;
  run(f, { right: true }, 1);
  assert.ok(f.yaw - before > 0.9);
  assert.equal(f.bank, 0);
  f.switchMode();
  run(f, { up: true }, 5);
  const height = f.y;
  run(f, { right: true }, 2);
  assert.ok(f.bank > 1.1, `banked ${f.bank}`);
  assert.ok(f.climb < -5, `climbing at ${f.climb} from ${height}`);
  run(f, {}, 1);
  assert.equal(f.bank, 0);
});

test('landing on the wings is a crash; landing on the fans is not', () => {
  const crash = new Flight();
  run(crash, { up: true }, 4);
  crash.switchMode();
  run(crash, { down: true }, 20);
  assert.equal(crash.state, 'crashed');

  const land = new Flight();
  run(land, { up: true }, 6);
  run(land, { down: true }, 30);
  assert.equal(land.state, 'ground');
  assert.equal(land.reason, '');
});

test('hills are cleared without help at full speed, in every direction', () => {
  for (let i = 0; i < 24; i++) {
    const f = new Flight();
    f.yaw = (i / 24) * Math.PI * 2;
    run(f, { up: true }, 4);
    f.switchMode();
    run(f, {}, 25);
    assert.equal(f.state, 'air', `heading ${i * 15}: ${f.reason}`);
  }
});

test('lasers only fire when asked, and a building takes more hits than a tree', () => {
  const f = new Flight();
  run(f, { up: true }, 4);
  assert.equal(f.lasers.bolts.length + f.lasers.score, 0);
  const seen = {};
  for (let x = -80; x < 80; x++) for (let z = -80; z < 80; z++) { const o = objectIn(x, z); if (o) seen[o.kind] ??= o; }
  assert.deepEqual(Object.keys(seen).sort(), ['house', 'tower', 'tree']);
  for (const [kind, hits] of [['tree', 1], ['house', 2], ['tower', 3]]) {
    for (let i = 1; i <= hits; i++) {
      assert.equal(f.lasers.destroyed(seen[kind]), false);
      f.lasers.hit(seen[kind]);
    }
    assert.equal(f.lasers.destroyed(seen[kind]), true);
  }
});

test('pads sit on flat ground above water, with nothing built on them', () => {
  for (const { x, y, z } of pads) {
    assert.ok(y > 0);
    for (const [dx, dz] of [[0, 0], [12, 0], [0, -12], [-9, 9]]) assert.ok(Math.abs(groundAt(x + dx, z + dz) - y) < 0.01);
    assert.equal(objectIn(Math.floor(x / CELL), Math.floor(z / CELL)), null);
  }
});
