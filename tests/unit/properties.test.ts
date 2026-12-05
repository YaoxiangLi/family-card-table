import { it, expect } from 'vitest';
import fc from 'fast-check';
import { dealCards } from '../../src/games/common/cards';
import { classifyMove, plays } from '../../src/games/doudizhu/rules';
import { follows, points, fastFollow } from '../../src/games/tractor/rules';
it('seeded deals preserve physical cards, scores and counts', () => fc.assert(fc.property(fc.integer(), seed => {
  for (const d of [1, 2]) {
    const {
        hands,
        kitty
      } = dealCards(d, d + 2, d === 1 ? 17 : 25, seed),
      all = hands.flat().concat(kitty);
    expect(new Set(all).size).toBe(54 * d);
    expect(all.length).toBe(54 * d);
    expect(kitty.length).toBe(d === 1 ? 3 : 8);
    if (d === 2) expect(points(all)).toBe(200);
  }
})));
it('physical legal move generation matches exhaustive subsets', () => fc.assert(fc.property(fc.uniqueArray(fc.integer({
  min: 0,
  max: 53
}), {
  minLength: 3,
  maxLength: 10
}), h => {
  const generated = new Set([...plays(h, null, true)].map(cs => cs.sort((a, b) => a - b).join(',')));
  for (let mask = 1; mask < 2 ** h.length; mask++) {
    const cards = h.filter((_, i) => mask & 1 << i);
    expect(generated.has(cards.sort((a, b) => a - b).join(','))).toBe(!!classifyMove(cards));
  }
}), {
  numRuns: 30
}));
it('fast tractor following always satisfies the validator', () => fc.assert(fc.property(fc.integer(), seed => {
  const {
      hands
    } = dealCards(2, 4, 25, seed),
    p = {
      level: 0,
      trump: 2
    },
    lead = [1, 55, 2, 56];
  expect(follows(hands[0], fastFollow(hands[0], lead, p), lead, p)).toBe(true);
})));
