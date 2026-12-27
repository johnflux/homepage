// What each dot of the hologram shows. A holographic pixel looks different from every
// direction, so its colour is found by following the line of sight through that dot into
// a small 3D scene. Units are dots. x is right, y is up, z is into the plate.

export const COLS = 38, ROWS = 20;
export const EYE = 52; // distance from the eye to the middle of the plate

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = (a) => { const k = Math.hypot(...a); return a.map((v) => v / k); };
const LIGHT = unit([-0.6, 0.6, -0.65]);

const PLANET = { centre: [-1, 0, 5], r: 6.2 };
const MOON = { centre: [12.5, 5.6, -3], r: 1.7 };
const RING = { normal: unit([0.3, 1, -0.42]), inner: 8, outer: 12.4 };

/** The dot's place in the grid, as a point on the plate. Row 0 is at the top. */
export const place = (col, row) => [col - (COLS - 1) / 2, (ROWS - 1) / 2 - row];

function hitSphere(from, way, { centre, r }) {
  const to = from.map((v, i) => v - centre[i]);
  const b = dot(to, way), d = b * b - dot(to, to) + r * r;
  return d < 0 ? null : -b - Math.sqrt(d);
}

/**
 * Colour of a dot at [x, y] when the plate is turned by `turn` radians about its upright
 * axis, or null where there is only empty space.
 */
export function look([x, y], turn) {
  // The eye's position as the plate sees it.
  const eye = [-Math.sin(turn) * EYE, 0, -Math.cos(turn) * EYE];
  const way = unit([x - eye[0], y - eye[1], -eye[2]]);
  let nearest = Infinity, colour = null;

  for (const ball of [PLANET, MOON]) {
    const at = hitSphere(eye, way, ball);
    if (at === null || at >= nearest) continue;
    nearest = at;
    const normal = unit(eye.map((v, i) => v + way[i] * at - ball.centre[i]));
    const light = 0.3 + 0.7 * Math.max(0, dot(normal, LIGHT));
    if (ball === MOON) colour = `hsl(24 95% ${30 + light * 42}%)`;
    else {
      const band = dot(normal, RING.normal);
      colour = `hsl(${268 + 62 * band} 88% ${26 + light * 46 + (Math.floor(band * 6 + 20) % 2) * 7}%)`;
    }
  }

  const slope = dot(way, RING.normal);
  const at = dot(PLANET.centre.map((v, i) => v - eye[i]), RING.normal) / slope;
  if (at > 0 && at < nearest) {
    const out = Math.hypot(...eye.map((v, i) => v + way[i] * at - PLANET.centre[i]));
    if (out > RING.inner && out < RING.outer) colour = out > 10.6 ? 'hsl(40 100% 62%)' : 'hsl(46 100% 74%)';
  }
  return colour;
}

/** The nth dot to be printed. The head works back and forth. */
export const nth = (n) => {
  const row = Math.floor(n / COLS), along = n % COLS;
  return [row % 2 ? COLS - 1 - along : along, row];
};
