import { choose, face, groups, rank, suit } from '../common/cards';
import type { Play, PublicState } from '../common/types';
export type Contract = Pick<PublicState, 'level' | 'trump'>;
export const lane = (c: number, p: Contract) => rank(c) >= 13 || rank(c) === p.level || suit(c) === p.trump ? 4 : suit(c);
export function height(c: number, p: Contract) {
  const r = rank(c);
  if (r >= 13) return (p.trump < 0 ? 1 : 14) + r - 13;
  if (r === p.level) return p.trump < 0 ? 0 : suit(c) === p.trump ? 13 : 12;
  return r - (r > p.level ? 1 : 0);
}
export const points = (cards: number[]) => cards.reduce((sum, c) => sum + (rank(c) === 3 ? 5 : [8, 11].includes(rank(c)) ? 10 : 0), 0);
export const pairs = (cards: number[]) => [...groups(cards, face).values()].filter(g => g.length === 2);
function longest(heights: number[]) {
  let best = 0,
    count = 0,
    prev = -2;
  for (const h of [...new Set(heights)].sort((a, b) => a - b)) {
    count = h === prev + 1 ? count + 1 : 1;
    best = Math.max(best, count);
    prev = h;
  }
  return best;
}
export function pattern(cards: number[], p: Contract) {
  if (!cards.length || cards.some(c => lane(c, p) !== lane(cards[0], p))) return null;
  if (cards.length === 1) return 'single';
  const ps = pairs(cards);
  if (ps.length * 2 !== cards.length || longest(ps.map(g => height(g[0], p))) !== ps.length) return null;
  return ps.length === 1 ? 'pair' : 'tractor';
}
export function follows(hand: number[], cards: number[], lead: number[], p: Contract) {
  if (cards.length !== lead.length) return false;
  const same = (c: number) => lane(c, p) === lane(lead[0], p),
    available = hand.filter(same),
    used = cards.filter(same);
  if (used.length !== Math.min(available.length, lead.length)) return false;
  if (lead.length === 1 || available.length <= lead.length) return true;
  const need = lead.length / 2,
    have = pairs(available),
    sent = pairs(used);
  return sent.length === Math.min(need, have.length) && longest(sent.map(g => height(g[0], p))) === Math.min(need, longest(have.map(g => height(g[0], p))));
}
export function winningSeat(trick: Play[], p: Contract) {
  let best = trick[0];
  for (const play of trick.slice(1)) {
    const a = play.cards,
      b = best.cards;
    if (pattern(a, p) !== pattern(trick[0].cards, p)) continue;
    const al = lane(a[0], p),
      bl = lane(b[0], p);
    if (al === 4 && bl !== 4 || al === bl && Math.max(...a.map(c => height(c, p))) > Math.max(...b.map(c => height(c, p)))) best = play;
  }
  return best.seat;
}
export function* leads(hand: number[], p: Contract): Generator<number[]> {
  for (const c of hand) yield [c];
  for (const ps of groups(pairs(hand).map(g => g[0]), c => lane(c, p)).values()) {
    const byHeight = groups(ps, c => height(c, p));
    function* extend(run: number[], h: number): Generator<number[]> {
      for (const card of byHeight.get(h) ?? []) {
        const chain = run.concat(hand.filter(c => face(c) === face(card)));
        yield chain;
        yield* extend(chain, h + 1);
      }
    }
    for (const low of byHeight.keys()) yield* extend([], low);
  }
}
export function* responses(hand: number[], lead: number[], p: Contract) {
  const suit = lane(lead[0], p),
    same = hand.filter(c => lane(c, p) === suit);
  const n = Math.min(lead.length, same.length);
  for (const suited of choose(same, n)) for (const extra of choose(hand.filter(c => lane(c, p) !== suit), lead.length - n)) {
    const cards = suited.concat(extra);
    if (follows(hand, cards, lead, p)) yield cards;
  }
}
// Construct a legal follow without enumerating all combinations in long tricks.
export function fastFollow(hand: number[], lead: number[], p: Contract) {
  const same = hand.filter(c => lane(c, p) === lane(lead[0], p));
  if (same.length <= lead.length) return same.concat(hand.filter(c => !same.includes(c)).slice(0, lead.length - same.length));
  const options = [...leads(same, p)].filter(cs => cs.length <= lead.length).sort((a, b) => b.length - a.length);
  const selected = [...options[0]];
  for (const pair of pairs(same)) if (selected.length + 2 <= lead.length && !pair.some(c => selected.includes(c))) selected.push(...pair);
  return selected.concat(same.filter(c => !selected.includes(c)).slice(0, lead.length - selected.length));
}
