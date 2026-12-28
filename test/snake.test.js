import test from 'node:test';
import assert from 'node:assert/strict';
import { SnakeGame, spareMeals } from '../src/snake.js';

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

  test(`${name}: following its whole route, the snake fills the board`, () => {
    for (let seed = 1; seed <= 30; seed++) {
      const g = new SnakeGame(cols, rows, open, seeded(seed));
      g.aggression = -Infinity; // no shortcut ever leaves enough room
      let steps = 0;
      while (g.step()) assert.ok(++steps < g.size * g.size, 'did not finish');
      assert.equal(new Set(g.body).size, g.body.length);
      assert.equal(g.body.length, g.size, `seed ${seed}: ${g.body.length} of ${g.size}`);
    }
  });
}

const open = boards['with a hole'][2];
const settings = [0, 0.25, 0.5, 0.75, 0.9, 1];

// Plays a whole game, checking the rule after every move.
const play = (seed, aggression, tap = () => {}) => {
  const g = new SnakeGame(12, 9, open, seeded(seed));
  g.aggression = aggression;
  const span = () => g.body.slice(1).reduce((sum, s, i) => sum + g.distance(g.body[i], s), 0);
  for (let moves = 0; !g.finished; moves++) {
    assert.ok(moves < 60000, 'did not finish');
    tap(g, moves);
    const { head, growth, foodValue, body: { length } } = g;
    if (!g.step()) break;
    assert.ok(neighbours(g, head, g.head), 'moved more than one square');
    assert.equal(g.body.length, length + (growth > 0 ? 1 : 0), 'put off growing');
    // From tail to head, the body goes forwards along the tour, and not as far as a lap.
    assert.ok(span() < g.size, 'the body is out of tour order');
    if (g.shortcut[g.head]) {
      const owed = Math.max(0, growth - 1);
      assert.ok(g.size - span() - 1 >= owed + spareMeals(g.aggression) * foodValue, 'a shortcut left too little room');
    }
  }
  if (!g.crashed) assert.equal(g.body.length, g.size);
  return g;
};

test('it keeps in tour order and grows at once, and is likelier to win the less aggressive it is', () => {
  const wins = [0, 0.5, 1].map((aggression) => {
    let won = 0;
    for (let seed = 1; seed <= 12; seed++) {
      const g = play(seed, aggression);
      assert.equal(g.dared, false);
      won += !g.crashed;
    }
    return won;
  });
  assert.ok(wins[0] >= 11 && wins[0] >= wins[1] && wins[1] > wins[2], wins.join(', '));
});

test('it keeps in tour order when a visitor keeps moving its food and the slider', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const random = seeded(seed + 50);
    play(seed, 1, (g, moves) => {
      if (moves > 20000 || moves % 15) return;
      g.placeFood(g.tour[Math.floor(random() * g.size)]);
      if (moves % 600 === 0) g.aggression = settings[Math.floor(random() * settings.length)];
    });
  }
});

test('a visitor who keeps putting food in front of it traps it', () => {
  for (const aggression of [0.9, 1]) {
    for (let seed = 1; seed <= 10; seed++) {
      const g = new SnakeGame(24, 16, () => true, seeded(seed));
      g.aggression = aggression;
      for (let moves = 0; !g.finished; moves++) {
        if (moves % 18 === 0) g.placeFood(g.tour[(g.tourNumber[g.head] + 4) % g.size]);
        g.step();
      }
      assert.ok(g.crashed && g.dared, `aggression ${aggression}, seed ${seed}`);
    }
  }
});

test('it takes a shortcut whenever one is allowed', () => {
  let checked = 0;
  for (const aggression of settings) {
    for (let seed = 1; seed <= 4; seed++) {
      const g = new SnakeGame(12, 9, open, seeded(seed));
      g.aggression = aggression;
      for (let moves = 0; moves < 3000 && !g.finished; moves++) {
        const { head, body, growth, food, tail, foodValue } = g;
        const last = growth > 0 ? tail : body[1] ?? head;
        const allowed = g.around(head).filter((s) => g.distance(head, s) > 1
          && g.distance(head, s) < g.distance(head, tail) && g.distance(head, s) <= g.distance(head, food)
          && g.distance(s, last) - 1 >= Math.max(0, growth - 1) + spareMeals(aggression) * foodValue);
        if (!g.step() || !allowed.length) continue;
        checked++;
        assert.ok(allowed.includes(g.head), 'passed up a shortcut');
      }
    }
  }
  assert.ok(checked > 1000);
});

test('while short, it goes fairly directly for its food', () => {
  let taken = 0, straight = 0;
  for (let seed = 1; seed <= 20; seed++) {
    const g = new SnakeGame(24, 16, () => true, seeded(seed));
    while (g.eaten < 8) {
      const { eaten, head, food, width } = g;
      straight += Math.abs((head % width) - (food % width)) + Math.abs(Math.floor(head / width) - Math.floor(food / width));
      while (g.eaten === eaten) { g.step(); taken++; }
    }
  }
  assert.ok(taken < straight * 2.5, `${(taken / straight).toFixed(2)} times the straight way`);
});

test('food can only be placed on a free square', () => {
  const g = new SnakeGame(4, 4, (x, y) => x > 0 || y > 0, seeded(3));
  assert.equal(g.placeFood(g.head), false);
  assert.equal(g.placeFood(0), false);
  assert.equal(g.placeFood(g.tour.find((s) => !g.occupied[s])), true);
});
