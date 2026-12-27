// The curves from https://johnflux.wordpress.com/2019/02/12/laplace-transform-visualized/, and a
// few more. Each is rebuilt from its Laplace transform F(s) with Mellin's inverse formula,
// along s = c + jr, for r from -R to R. Frequencies r and -r are conjugates, so only
// positive r is computed, and doubled.
//
// To add a curve, add an entry to `curves`. `npm test` checks that f and F agree.
//   c       how far right of the imaginary axis to integrate
//   y       vertical range of the plot
//   rEnd    where the animation stops
//   rShown  how much of F(s) is drawn
//   jumps   times where f is discontinuous (only the tests use this)

export const DR = 0.02;

// Complex numbers as [real, imaginary].
const add = (...zs) => zs.reduce(([a, b], [c, d]) => [a + c, b + d]);
const scale = (k, [a, b]) => [k * a, k * b];
const mul = ([a, b], [c, d]) => [a * c - b * d, a * d + b * c];
const div = ([a, b], [c, d]) => scale(1 / (c * c + d * d), [a * c + b * d, b * c - a * d]);
const exp = ([a, b]) => [Math.exp(a) * Math.cos(b), Math.exp(a) * Math.sin(b)];
const ONE = [1, 0];
const over = (s, power = 1) => (power ? div(over(s, power - 1), s) : ONE); // 1/s^power

const SAW = 1.5; // length of one tooth
const integers = [1, 2, 3, 4];

export const curves = [
  {
    name: 'Cubic polynomial',
    f: (t) => -(t ** 3) + 4 * t ** 2 - t - 4,
    F: (s) => add(scale(-6, over(s, 4)), scale(8, over(s, 3)), scale(-1, over(s, 2)), scale(-4, over(s))),
    formula: ['−t^3 + 4t^2 − t − 4', '−6/s^4 + 8/s^3 − 1/s^2 − 4/s'],
    note: 'Nothing about this curve looks like a wave, yet waves are all it is made from.',
    c: 1, y: [-7.5, 7.5], ticks: [-6, -4, -2, 2, 4, 6], rEnd: 25, rShown: 10, jumps: [0],
  },
  {
    name: 'Cosine',
    f: (t) => Math.cos(3 * t),
    F: (s) => div(s, add(mul(s, s), [9, 0])),
    formula: ['cos(3t)', 's/(s^2 + 9)'],
    note: 'The two peaks in F(s) are the wave itself. Everything else is there to make it start at t = 0.',
    c: 0.25, y: [-2, 2], ticks: [-1, 1], rEnd: 25, rShown: 10, jumps: [0],
  },
  {
    name: 'Square wave',
    f: (t) => (Math.floor(t) % 2 ? -1 : 1),
    F: (s) => div(add(ONE, scale(-1, exp(scale(-1, s)))), mul(s, add(ONE, exp(scale(-1, s))))),
    formula: ['+1, −1, +1, −1 …', '(1 − e^{−s})/(s(1 + e^{−s}))'],
    note: 'Watch the corners. The overshoot gets narrower but never shorter, however many frequencies you add.',
    link: ['Gibbs phenomenon', 'https://en.wikipedia.org/wiki/Gibbs_phenomenon'],
    c: 0.25, y: [-2, 2], ticks: [-1, 1], rEnd: 45, rShown: 20, jumps: [0, ...integers],
  },
  {
    name: 'Sawtooth',
    f: (t) => (t / SAW) % 1,
    F: (s) => {
      const drop = exp(scale(-SAW, s));
      return add(scale(1 / SAW, over(s, 2)), scale(-1, div(drop, mul(s, add(ONE, scale(-1, drop))))));
    },
    formula: ['t/1.5, back to 0 every 1.5', '1/(1.5s^2) − e^{−1.5s}/(s(1 − e^{−1.5s}))'],
    note: 'A slow climb and a sudden drop. The drop is the hard part, and it rings on both sides.',
    c: 0.25, y: [-0.75, 1.75], ticks: [0.5, 1, 1.5], rEnd: 45, rShown: 20, jumps: [1.5, 3, 4.5],
  },
  {
    name: 'Step function',
    f: () => 1,
    F: (s) => over(s),
    formula: ['1 from t = 0 on', '1/s'],
    note: 'The simplest formula here: off, then on.',
    c: 0.4, y: [-1, 2], ticks: [1], rEnd: 25, rShown: 10, jumps: [0],
  },
  {
    name: 'Delta',
    f: () => 0,
    F: () => ONE,
    formula: ['δ(t), one infinitely thin spike', '1'],
    note: 'This one never converges. It needs every frequency in equal amounts, so there is always just as much left to add.',
    spike: true,
    c: 0.25, y: [-4, 9], ticks: [-2, 2, 4, 6, 8], rEnd: 25, rShown: 10,
  },
  {
    name: 'Bouncing ball',
    f: (t) => Math.abs(Math.sin(2.5 * t)),
    F: (s) => {
      const bounce = exp(scale(-Math.PI / 2.5, s));
      return div(scale(2.5, add(ONE, bounce)), mul(add(mul(s, s), [6.25, 0]), add(ONE, scale(-1, bounce))));
    },
    formula: ['|sin(2.5t)|', '2.5(1 + e^{−πs/2.5})/((s^2 + 6.25)(1 − e^{−πs/2.5}))'],
    note: 'The arcs appear almost at once. The sharp points where it hits the floor take far longer.',
    c: 0.25, y: [-0.6, 1.8], ticks: [0.5, 1, 1.5], rEnd: 40, rShown: 20, jumps: [],
  },
  {
    name: 'Staircase',
    f: (t) => Math.floor(t) + 1,
    F: (s) => div(over(s), add(ONE, scale(-1, exp(scale(-1, s))))),
    formula: ['1, 2, 3, 4 …', '1/(s(1 − e^{−s}))'],
    note: 'A step function every second. It starts as a smooth ramp, and then the stairs get cut into it.',
    c: 0.4, y: [-1.5, 6.5], ticks: [2, 4, 6], rEnd: 45, rShown: 20, jumps: [0, ...integers],
  },
  {
    name: 'Pushing a swing',
    f: (t) => t * Math.sin(4 * t),
    F: (s) => { const d = add(mul(s, s), [16, 0]); return div(scale(8, s), mul(d, d)); },
    formula: ['t sin(4t)', '8s/(s^2 + 16)^2'],
    note: 'Resonance: push at just the right rhythm and each swing goes higher than the last.',
    c: 0.35, y: [-6, 6], ticks: [-4, -2, 2, 4], rEnd: 14, rShown: 10, jumps: [],
  },
  {
    name: 'Plucked string',
    f: (t) => Math.exp(-0.7 * t) * Math.sin(7 * t),
    F: (s) => { const u = add(s, [0.7, 0]); return div([7, 0], add(mul(u, u), [49, 0])); },
    formula: ['e^{−0.7t} sin(7t)', '7/((s + 0.7)^2 + 49)'],
    note: 'A note that fades. The faster it dies away, the wider its peaks in F(s).',
    c: 0.25, y: [-1.4, 1.4], ticks: [-1, 1], rEnd: 25, rShown: 14, jumps: [],
  },
];

/** What the frequency pair r and -r contributes at each time, per unit of r. */
export function wave({ F, c }, r, times) {
  const [re, im] = F([c, r]);
  return times.map((t) => (Math.exp(c * t) / Math.PI) * (re * Math.cos(r * t) - im * Math.sin(r * t)));
}

/** The running total at each time, which advances as more frequencies are added. */
export class Sum {
  constructor(curve, times) {
    Object.assign(this, { curve, times });
    this.reset();
  }

  reset() {
    this.steps = 0;
    this.values = this.times.map(() => 0);
  }

  get r() { return this.steps * DR; }

  addUpTo(r) {
    while (this.steps < Math.round(r / DR)) {
      const w = wave(this.curve, (this.steps + 0.5) * DR, this.times);
      for (let i = 0; i < w.length; i++) this.values[i] += w[i] * DR;
      this.steps++;
    }
  }
}
