// One level of Lean Cards, "Commutativity", worked out in advance: every goal
// you can reach, and what each card does there. The real game asks Lean.

export const cards = [
  { id: 'induction', name: 'induction', rule: 'b = 0, then b + 1' },
  { id: 'add_zero', name: 'add_zero', rule: 'a + 0 = a' },
  { id: 'zero_add', name: 'zero_add', rule: '0 + a = a' },
  { id: 'add_succ', name: 'add_succ', rule: 'a + (b + 1) = a + b + 1' },
  { id: 'succ_add', name: 'succ_add', rule: 'a + 1 + b = a + b + 1' },
  { id: 'ih', name: 'rw ih', rule: 'a + b = b + a' },
  { id: 'rfl', name: 'rfl', rule: 'x = x' },
];

const ZERO = 'First, when b is 0', STEP = 'Now, if it’s true for b, show it for b + 1';
export const goals = {
  start: { text: 'a + b = b + a', part: 'Prove this for every a and b', plays: { induction: 'zero' } },
  zero: { text: 'a + 0 = 0 + a', part: ZERO, plays: { add_zero: 'zeroRight', zero_add: 'zeroLeft' } },
  zeroRight: { text: 'a = 0 + a', part: ZERO, plays: { zero_add: 'zeroSame' } },
  zeroLeft: { text: 'a + 0 = a', part: ZERO, plays: { add_zero: 'zeroSame' } },
  zeroSame: { text: 'a = a', part: ZERO, plays: { rfl: 'step' } },
  step: { text: 'a + (b + 1) = b + 1 + a', part: STEP, ih: true, plays: { add_succ: 'left', succ_add: 'right' } },
  left: { text: 'a + b + 1 = b + 1 + a', part: STEP, ih: true, plays: { succ_add: 'both', ih: 'turned' } },
  right: { text: 'a + (b + 1) = b + a + 1', part: STEP, ih: true, plays: { add_succ: 'both' } },
  turned: { text: 'b + a + 1 = b + 1 + a', part: STEP, ih: true, plays: { succ_add: 'same' } },
  both: { text: 'a + b + 1 = b + a + 1', part: STEP, ih: true, plays: { ih: 'same' } },
  same: { text: 'b + a + 1 = b + a + 1', part: STEP, ih: true, plays: { rfl: 'done' } },
  done: { text: 'a + b = b + a', part: 'Proved', plays: {} },
};

/** Why a card can't be played here. */
export function refusal(goal, card) {
  if (card === 'rfl') return 'rfl only works when both sides are exactly the same.';
  if (card === 'induction') return 'You have already split the problem into two cases.';
  if (card === 'ih' && !goals[goal].ih) return 'ih is what induction lets you assume. You don’t have it yet.';
  return `Nothing in the goal looks like ${cards.find((c) => c.id === card).rule.split(' = ')[0]}.`;
}

/** The shortest list of cards that finishes the proof from here. */
export function solve(from) {
  const queue = [[from, []]], seen = new Set([from]);
  while (queue.length) {
    const [goal, path] = queue.shift();
    if (goal === 'done') return path;
    for (const [card, next] of Object.entries(goals[goal].plays)) {
      if (!seen.has(next)) { seen.add(next); queue.push([next, [...path, card]]); }
    }
  }
  return null;
}
