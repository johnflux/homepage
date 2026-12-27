import test from 'node:test';
import assert from 'node:assert/strict';
import { SnakeGame } from '../src/snake.js';

const seeded = (seed) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const neighbours = (g, a, b) =>
  Math.abs((a % g.width) - (b % g.width)) + Math.abs(Math.floor(a / g.width) - Math.floor(b / g.width)) === 1;

const boards = {
  plain: [7, 7, () => true],
  'with a hole': [12, 9, (x, y) => !(x > 1 && x < 7 && y > 2 && y < 6)],
  'hole against the edge': [10, 14, (x, y) => !(x < 8 && y < 6)],
};

for (const [name, [cols, rows, open]] of Object.entries(boards)) {
  test(`${name}: the tour is a closed loop over every open square`, () => {
    for (let seed = 1; seed <= 30; seed++) {
      const g = new SnakeGame(cols, rows, open, seeded(seed));
      assert.equal(new Set(g.tour).size, g.size);
      g.tour.forEach((s, i) => assert.ok(neighbours(g, s, g.tour[(i + 1) % g.size])));
    }
  });

  test(`${name}: the snake never crashes and fills the board`, () => {
    for (let seed = 1; seed <= 30; seed++) {
      const g = new SnakeGame(cols, rows, open, seeded(seed));
      let steps = 0;
      while (g.step()) assert.ok(++steps < g.size * g.size, 'did not finish');
      assert.equal(new Set(g.body).size, g.body.length);
      assert.equal(g.body.length, g.size, `seed ${seed}: ${g.body.length} of ${g.size}`);
    }
  });
}

test('food can only be placed on a free square', () => {
  const g = new SnakeGame(4, 4, (x, y) => x > 0 || y > 0, seeded(3));
  assert.equal(g.placeFood(g.head), false);
  assert.equal(g.placeFood(0), false);
  assert.equal(g.placeFood(g.tour.find((s) => !g.occupied[s])), true);
});
