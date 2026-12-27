import test from 'node:test';
import assert from 'node:assert/strict';
import { SnakeGame, TAIL_GAP } from '../src/snake.js';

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

const open = boards['with a hole'][2];
const play = (seed, aggression, tap = () => {}) => {
  const g = new SnakeGame(12, 9, open, seeded(seed));
  g.aggression = aggression;
  for (let moves = 0; !g.finished && moves < 60000; moves++) {
    tap(g, moves);
    const before = g.head;
    if (!g.step()) break;
    assert.ok(neighbours(g, before, g.head), 'moved more than one square');
    assert.equal(new Set(g.body).size, g.body.length, 'ran through itself');
  }
  return g;
};

test('below reckless, it never traps itself', () => {
  for (const aggression of [0, 0.25, 0.5, 0.75, 0.9]) {
    for (let seed = 1; seed <= 6; seed++) {
      const g = play(seed, aggression);
      assert.equal(g.crashed, false, `aggression ${aggression}, seed ${seed}`);
      assert.equal(g.body.length, g.size);
    }
  }
});

test('reckless, it does, and nobody gets the credit', () => {
  const games = Array.from({ length: 15 }, (_, i) => play(i + 1, 1));
  assert.ok(games.every((g) => g.crashed && !g.dared));
});

test('a visitor can trap it, and is credited', () => {
  let trapped = 0;
  for (let seed = 1; seed <= 6; seed++) {
    const random = seeded(seed + 50);
    const g = play(seed, 0.75, (game, moves) => { if (moves % 40 === 0) game.placeFood(game.tour[Math.floor(random() * game.size)]); });
    if (g.crashed) { trapped++; assert.ok(g.dared); }
  }
  assert.ok(trapped > 5, `trapped ${trapped} of 15`);
});

test('while short, it goes almost straight for the food', () => {
  let taken = 0, shortest = 0;
  for (let seed = 1; seed <= 20; seed++) {
    const g = new SnakeGame(24, 16, () => true, seeded(seed));
    while (g.body.length < g.size * 0.05) {
      const { eaten } = g;
      shortest += g.steps[g.head];
      while (g.eaten === eaten) { g.step(); taken++; }
    }
  }
  assert.ok(taken < shortest * 1.2, `${(taken / shortest).toFixed(2)} times the shortest way`);
});

test('no shortcut ends just behind the tail, at any setting or with a visitor', () => {
  let checked = 0;
  for (const aggression of [0.3, 0.75, 1]) for (let seed = 1; seed <= 6; seed++) {
    const random = seeded(seed + 9);
    const g = new SnakeGame(12, 9, open, seeded(seed));
    g.aggression = aggression;
    for (let moves = 0; moves < 3000 && !g.finished; moves++) {
      if (seed > 3 && moves % 50 === 0) g.placeFood(g.tour[Math.floor(random() * g.size)]);
      const { head } = g;
      const couldFollow = g.safeWay(g.body) !== 0;
      if (!g.step() || !couldFollow || g.distance(head, g.head, g.way) === 1) continue;
      if (g.safeWay(g.body)) { checked++; assert.ok(g.distance(g.head, g.tail, g.way) > TAIL_GAP); }
    }
  }
  assert.ok(checked > 1000);
});

test('food can only be placed on a free square', () => {
  const g = new SnakeGame(4, 4, (x, y) => x > 0 || y > 0, seeded(3));
  assert.equal(g.placeFood(g.head), false);
  assert.equal(g.placeFood(0), false);
  assert.equal(g.placeFood(g.tour.find((s) => !g.occupied[s])), true);
});
