import test from 'node:test';
import assert from 'node:assert/strict';
import { Sum, curves } from '../src/laplace.js';

const near = (a, b, within, note) => assert.ok(Math.abs(a - b) < within, `${note}: ${a} vs ${b}`);
const named = (name) => curves.find((c) => c.name === name);
const total = (curve, r, times) => { const s = new Sum(curve, times); s.addUpTo(r); return s.values; };
const range = (from, to, step) => Array.from({ length: Math.round((to - from) / step) + 1 }, (_, i) => from + i * step);

for (const curve of curves.filter((c) => !c.spike)) {
  test(`${curve.name}: F(s) is the Laplace transform of f(t)`, () => {
    for (const [a, b] of [[1, 0], [1, 2.5], [1.2, -5]]) {
      let re = 0, im = 0;
      const dt = 0.0005;
      for (let t = dt / 2; t < 30; t += dt) {
        const v = curve.f(t) * Math.exp(-a * t) * dt;
        re += v * Math.cos(b * t);
        im -= v * Math.sin(b * t);
      }
      const [x, y] = curve.F([a, b]);
      near(x, re, 0.002, 'real');
      near(y, im, 0.002, 'imaginary');
    }
  });

  test(`${curve.name}: the frequencies add up to f(t)`, () => {
    const times = range(-0.8, 3.8, 0.1).filter((t) => curve.jumps.every((j) => Math.abs(t - j) > 0.25));
    const size = curve.y[1] - curve.y[0];
    total(curve, curve.rEnd, times).forEach((v, i) =>
      near(v, times[i] < 0 ? 0 : curve.f(times[i]), size * 0.06, `t=${times[i].toFixed(1)}`));
  });
}

test('the cubic at r = 4.35 matches a frame of the original video', () => {
  const frame = { 0: -1.7, 1.7: 1.3, 2.03: 1.05, 2.8: 4.45 };
  const times = Object.keys(frame).map(Number);
  total(curves[0], 4.35, times).forEach((v, i) => near(v, frame[times[i]], 0.12, `t=${times[i]}`));
});

test('the square wave overshoot does not shrink as frequencies are added', () => {
  const top = (r) => Math.max(...total(named('Square wave'), r, range(1.6, 2.6, 0.005)));
  for (const r of [30, 45, 90]) near(top(r), 1.18, 0.08, `r=${r}`);
});

test('the delta function never settles', () => {
  const swing = (from) => {
    const at = range(from, from + 6, 0.25).map((r) => total(named('Delta'), r, [2])[0]);
    return Math.max(...at) - Math.min(...at);
  };
  near(swing(40), swing(10), 0.05, 'swing at t=2');
});
