import test from 'node:test';
import assert from 'node:assert/strict';
import { cards, goals, refusal, solve } from '../src/lean.js';

// Work out each side for some numbers, so a wrong goal can't slip in.
const value = (text, a, b) => Function('a', 'b', `return ${text}`)(a, b);

test('every goal is true, and can still be finished', () => {
  for (const [name, { text }] of Object.entries(goals)) {
    const [left, right] = text.split(' = ');
    for (const [a, b] of [[0, 0], [3, 5], [7, 2]]) assert.equal(value(left, a, b), value(right, a, b), name);
    assert.ok(solve(name), name);
  }
  assert.equal(solve('start').length, 8);
});

test('rfl is accepted exactly when both sides match', () => {
  for (const [name, { text, plays }] of Object.entries(goals)) {
    if (name === 'done') continue;
    const [left, right] = text.split(' = ');
    assert.equal('rfl' in plays, left === right, name);
  }
});

test('every card is explained when it does not fit', () => {
  for (const name of Object.keys(goals)) for (const { id } of cards) if (!goals[name].plays[id]) assert.ok(refusal(name, id).length > 10);
});
