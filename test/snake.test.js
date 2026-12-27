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
const settings = [0, 0.25, 0.5, 0.75, 0.9, 1];
const belowTop = settings.slice(0, -1);

// Plays a whole game, checking the rule after every move.
const play = (seed, aggression, tap = () => {}) => {
  const g = new SnakeGame(12, 9, open, seeded(seed));
  g.aggression = aggression;
  for (let moves = 0; !g.finished; moves++) {
    assert.ok(moves < 60000, 'did not finish');
    tap(g, moves);
    const before = g.head;
    if (!g.step()) break;
    assert.ok(neighbours(g, before, g.head), 'moved more than one square');
    // From tail to head, the body goes forwards along the tour, and not as far as a lap.
    let span = 0;
    for (let i = 1; i < g.body.length; i++) span += g.distance(g.body[i - 1], g.body[i]);
    assert.ok(span < g.size, 'the body is out of tour order');
    // On a nearly full board there may be fewer empty squares left than the usual gap.
    assert.ok(g.size - span - 1 >= Math.min(TAIL_GAP, g.size - g.body.length), `${g.size - span - 1} squares from its tail`);
  }
  assert.equal(g.crashed, false);
  assert.equal(g.body.length, g.size);
  return g;
};

test('at every setting, it keeps in tour order, clear of its tail, and wins', () => {
  for (const aggression of settings) for (let seed = 1; seed <= 6; seed++) play(seed, aggression);
});

test('below the top setting, so it does when a visitor keeps moving its food and the slider', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const random = seeded(seed + 50);
    play(seed, 0.95, (g, moves) => {
      if (moves > 20000 || moves % 15) return;
      g.placeFood(g.tour[Math.floor(random() * g.size)]);
      if (moves % 600 === 0) g.aggression = belowTop[Math.floor(random() * belowTop.length)];
    });
  }
});

test('at the top setting, a visitor who keeps putting food in front of it traps it', () => {
  for (const [aggression, crashes] of [[0.95, false], [1, true]]) {
    for (let seed = 1; seed <= 10; seed++) {
      const g = new SnakeGame(12, 9, open, seeded(seed));
      g.aggression = aggression;
      while (g.body.length < g.size * 0.1) g.step();
      while (!g.finished) {
        g.placeFood(g.tour[(g.tourNumber[g.head] + 1) % g.size]);
        g.step();
        assert.equal(new Set(g.body).size, g.body.length, 'ran through itself');
      }
      assert.equal(g.crashed, crashes);
      assert.ok(g.dared);
    }
  }
});

test('the more aggressive it is, the more directly a short snake goes for its food', () => {
  const taken = settings.map((aggression) => {
    let steps = 0;
    for (let seed = 1; seed <= 20; seed++) {
      const g = new SnakeGame(24, 16, () => true, seeded(seed));
      g.aggression = aggression;
      while (g.eaten < 8) { g.step(); steps++; }
    }
    return steps;
  });
  assert.ok(taken.every((steps, i) => i === 0 || steps < taken[i - 1]), taken.join(', '));
  assert.ok(taken.at(-1) < taken[0] / 8, taken.join(', '));
});

test('food can only be placed on a free square', () => {
  const g = new SnakeGame(4, 4, (x, y) => x > 0 || y > 0, seeded(3));
  assert.equal(g.placeFood(g.head), false);
  assert.equal(g.placeFood(0), false);
  assert.equal(g.placeFood(g.tour.find((s) => !g.occupied[s])), true);
});
