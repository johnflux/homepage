import test from 'node:test';
import assert from 'node:assert/strict';
import { COLS, ROWS, look, nth, place } from '../src/hologram.js';

const picture = (turn) => Array.from({ length: COLS * ROWS }, (_, n) => look(place(...nth(n)), turn));

test('the head prints every dot once, always moving to a neighbour', () => {
  const dots = Array.from({ length: COLS * ROWS }, (_, n) => nth(n));
  assert.equal(new Set(dots.map(String)).size, COLS * ROWS);
  dots.slice(1).forEach(([c, r], i) => assert.equal(Math.abs(c - dots[i][0]) + Math.abs(r - dots[i][1]), 1));
});

test('many dots change colour as the plate turns', () => {
  const left = picture(-0.5), right = picture(0.5);
  const lit = left.filter((c, i) => c || right[i]).length;
  const changed = left.filter((c, i) => c !== right[i]).length;
  assert.ok(lit > 150, `${lit} lit`);
  assert.ok(changed > 100, `${changed} changed`);
});
