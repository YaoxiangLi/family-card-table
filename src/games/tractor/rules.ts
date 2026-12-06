import { choose, face, groups, rank, suit } from '../common/cards';
import { owns } from '../common/state';
import type { Play, PublicState, Rules } from '../common/types';
export type Contract = Pick<PublicState, 'level' | 'trump'> & {rules?: Pick<Rules,'tractorFollow'>};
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
// Remove one physical pair at each consecutive height. Several off-suit level
// pairs can have the same height, so the remaining run matters when chains tie.
function bestSegments(available: number[][], slots: number, p: Contract): {groups:number[][]; lengths:number[]} {
  if (!slots || !available.length) return {groups:[], lengths:[]};
  const heights = available.map(pair => height(pair[0], p));
  const length = Math.min(slots, longest(heights));
  if (length === 1) {
    const groups = available.slice(0, slots);
    return {groups, lengths:groups.map(() => 1)};
  }
  let best: ReturnType<typeof bestSegments> | undefined;
  for (const start of new Set(heights)) {
    const chain: number[][] = [];
    for (let i = 0; i < length; i++) {
      const index = heights.indexOf(start+i);
      if (index < 0) break;
      chain.push(available[index]);
    }
    if (chain.length !== length) continue;
    const rest = bestSegments(available.filter(pair => !chain.includes(pair)), slots-length, p);
    const result = {groups:chain.concat(rest.groups), lengths:[length,...rest.lengths]};
    const diff = result.lengths.findIndex((v,i) => v !== best?.lengths[i]);
    if (!best || (diff >= 0 && result.lengths[diff] > best.lengths[diff])) best = result;
    if (slots === length) break;
  }
  return best!;
}
export function follows(hand: number[], cards: number[], lead: number[], p: Contract) {
  if (!pattern(lead, p) || cards.length !== lead.length || !owns(hand,cards)) return false;
  const same = (c: number) => lane(c, p) === lane(lead[0], p),
    available = hand.filter(same),
    used = cards.filter(same);
  if (used.length !== Math.min(available.length, lead.length)) return false;
  if (lead.length === 1 || available.length <= lead.length) return true;
  const need = lead.length / 2,
    have = pairs(available),
    sent = pairs(used);
  if (p.rules?.tractorFollow === 'segments' && need >= 4) {
    const required = bestSegments(have, need, p).lengths;
    const actual = bestSegments(sent, need, p).lengths;
    return required.length === actual.length && required.every((v,i) => v === actual[i]);
  }
  return sent.length === Math.min(need, have.length) && longest(sent.map(g => height(g[0], p))) === Math.min(need, longest(have.map(g => height(g[0], p))));
}
export function winningSeat(trick: Play[], p: Contract) {
  let best = trick[0];
  for (const play of trick.slice(1)) {
    const a = play.cards,
      b = best.cards;
    if (a.length !== trick[0].cards.length || pattern(a, p) !== pattern(trick[0].cards, p)) continue;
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
  if (p.rules?.tractorFollow === 'segments' && lead.length >= 8) {
    const selected = bestSegments(pairs(same), lead.length/2, p).groups.flat();
    return selected.concat(same.filter(c => !selected.includes(c)).slice(0,lead.length-selected.length));
  }
  const options = [...leads(same, p)].filter(cs => cs.length <= lead.length).sort((a, b) => b.length - a.length);
  const selected = [...options[0]];
  for (const pair of pairs(same)) if (selected.length + 2 <= lead.length && !pair.some(c => selected.includes(c))) selected.push(...pair);
  return selected.concat(same.filter(c => !selected.includes(c)).slice(0, lead.length - selected.length));
}
