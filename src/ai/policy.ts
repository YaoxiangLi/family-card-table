import { legal, apply } from '../games';
import { classifyMove } from '../games/doudizhu/rules';
import { fastFollow, height, lane, pairs, points, winningSeat } from '../games/tractor/rules';
import { strength } from '../games/tractor/contract';
import { groups, power, rng, shuffled } from '../games/common/cards';
import { remove } from '../games/common/state';
import { getPlayerObservation, type Action, type Difficulty, type Observation, type State } from '../games/common/types';
export type Random = () => number;
const allied = (o: Observation, s: number) => o.game === 'tractor' ? s % 2 === o.seat % 2 : s === o.dealer === (o.seat === o.dealer);
function bury(o: Observation) {
  const hand = o.ownHand,
    protectedCards = new Set(pairs(hand).flat()),
    lanes = groups(hand, c => lane(c, o));
  const cost = (c: number) => (lane(c, o) === 4 ? 40 : 0) + points([c]) * 2 + (protectedCards.has(c) ? 12 : 0) + height(c, o) + lanes.get(lane(c, o))!.length;
  return [...hand].sort((a, b) => cost(a) - cost(b)).slice(0, 8);
}
export function candidates(o: Observation, random: Random): Action[] {
  if (o.phase === 'bury') return [{
    type: 'bury',
    cards: bury(o)
  }];
  if (o.game === 'tractor' && o.trick.length && o.trick[0].cards.length > 2) {
    const unique = new Map<string, Action>();
    for (let i = 0; i < 20; i++) {
      const cards = fastFollow(shuffled(o.ownHand, random), o.trick[0].cards, o);
      unique.set([...cards].sort().join(','), {
        type: 'play',
        cards
      });
    }
    return [...unique.values()];
  }
  return [...legal(o)];
}
export function evaluate(o: Observation, a: Action) {
  if (o.phase === 'bid') {
    const value = o.ownHand.reduce((sum, c) => sum + Math.max(0, power(c) - 10), 0) + [...groups(o.ownHand, power).values()].filter(g => g.length === 4).length * 3;
    return a.type === 'bid' ? value >= 4 + a.value * 2 ? a.value : -a.value : 0;
  }
  if (a.type === 'declare') return strength(a.cards, o) + o.ownHand.filter(c => lane(c, {
    ...o,
    trump: Math.floor(a.cards[0] % 54 / 13)
  }) === 4).length / 10;
  if (a.type === 'pass') return o.game === 'doudizhu' && o.trick[0] && allied(o, o.trick[0].seat) ? 30 : -2;
  if (a.type !== 'play') return 0;
  if (o.game === 'doudizhu') {
    if (a.cards.length === o.ownHand.length) return 1000;
    const rest = groups(remove(o.ownHand, a.cards), power),
      p = classifyMove(a.cards)!;
    const threat = o.counts.some((n, i) => !allied(o, i) && n <= 2);
    const fragments = [...rest.values()].reduce((v, g) => v + (g.length === 1 ? 1 : .4), 0);
    return a.cards.length * 2.5 - fragments * .6 - p.high * .16 + 3 - (['bomb', 'rocket'].includes(p.kind) && !threat ? 14 : 0) + (threat ? p.high * .55 : 0);
  }
  const trick = [...o.trick, {
      seat: o.seat,
      cards: a.cards
    }],
    safe = allied(o, winningSeat(trick, o));
  const expense = a.cards.reduce((sum, c) => sum + height(c, o) * .17 + (lane(c, o) === 4 ? 3 : 0), 0);
  return (safe ? 1 : -1) * (points(a.cards) + points(trick.slice(0, -1).flatMap(x => x.cards)) * .5 + 3) - expense + a.cards.length * .6;
}
export function basic(o: Observation, random: Random) {
  const options = candidates(o, random);
  return options.reduce((best, a) => evaluate(o, a) > evaluate(o, best) ? a : best);
}
// Assign unseen physical cards, honoring public declarations, exposed bottom cards and void suits.
function sample(o: Observation, random: Random): State | null {
  const played = new Set(o.history.flatMap(x => x.cards)),
    known = new Set([...played, ...o.ownHand, ...o.knownKitty]);
  const hands = o.counts.map(() => ([] as number[]));
  hands[o.seat] = [...o.ownHand];
  for (const {
    seat,
    cards
  } of [...o.declarations, ...(o.game === 'doudizhu' ? [{
    seat: o.dealer,
    cards: o.bottom
  }] : [])]) {
    // A dealer may have buried a declared card.
    if (o.game === 'tractor' && seat === o.dealer) continue;
    for (const c of cards) if (!known.has(c)) {
      hands[seat].push(c);
      known.add(c);
    }
  }
  const voids = o.counts.map(() => new Set<number>());
  if (o.game === 'tractor') for (let i = 0; i < o.history.length; i += 4) {
    const lead = lane(o.history[i].cards[0], o);
    for (const p of o.history.slice(i + 1, i + 4)) if (p.cards.some(c => lane(c, o) !== lead)) voids[p.seat].add(lead);
  }
  const total = o.game === 'tractor' ? 108 : 54,
    kitty = [...o.knownKitty];
  const unknown = shuffled(Array.from({
    length: total
  }, (_, i) => i).filter(c => !known.has(c)), random);
  const eligible = (c: number) => hands.flatMap((h, s) => h.length < o.counts[s] && !voids[s].has(lane(c, o)) ? [s] : []);
  unknown.sort((a, b) => voids.filter(v => v.has(lane(b, o))).length - voids.filter(v => v.has(lane(a, o))).length);
  for (const c of unknown) {
    const seats = eligible(c);
    if (o.game === 'tractor' && kitty.length < 8) seats.push(-1);
    if (!seats.length) return null;
    const weighted = seats.flatMap(s => Array<number>(s < 0 ? 8 - kitty.length : o.counts[s] - hands[s].length).fill(s));
    const s = weighted[Math.floor(random() * weighted.length)];
    if (s < 0) kitty.push(c);else hands[s].push(c);
  }
  const {
    ownHand: _hand,
    seat: _seat,
    knownKitty: _kitty,
    ...pub
  } = o;
  void _hand;
  void _seat;
  void _kitty;
  return {
    pub,
    hands,
    kitty,
    seed: 0
  };
}
export function chooseAction(o: Observation, difficulty: Difficulty, ms = 100, seed = o.version * 107 + o.seat, iterations = Infinity): Action {
  const random = rng(seed),
    actions = candidates(o, random).map(action => ({
      action,
      prior: evaluate(o, action),
      value: 0,
      n: 0
    })).sort((a, b) => b.prior - a.prior);
  if (!actions.length) throw Error('errMove');
  if (difficulty === 'normal' || o.phase !== 'play' || actions.length === 1 || actions[0].prior >= 1000) return actions[0].action;
  const top = actions.slice(0, difficulty === 'challenge' ? 6 : 4),
    end = performance.now() + ms;
  for (let i = 0; i < iterations && performance.now() < end; i++) {
    const world = sample(o, random);
    if (!world) continue;
    const choice = top[i % top.length];
    let s = apply(world, o.seat, choice.action);
    const horizon = Math.max(...o.counts) <= 4 ? 32 : difficulty === 'challenge' ? 8 : 4;
    for (let depth = 1; depth < horizon && s.pub.phase === 'play' && performance.now() < end; depth++) {
      const ob = getPlayerObservation(s, s.pub.turn);
      s = apply(s, ob.seat, basic(ob, random));
    }
    const team = o.seat % 2;
    const value = o.game === 'tractor' ? (s.pub.points[team] - o.points[team] - s.pub.points[1 - team] + o.points[1 - team]) * .5 : s.pub.counts.reduce((v, c, j) => v + (allied(o, j) ? 1 : -1) * (o.counts[j] - c), 0);
    choice.value += s.pub.phase === 'finished' ? (o.game === 'tractor' ? s.pub.winner === team : allied(o, s.pub.winner)) ? 40 : -40 : value;
    choice.n++;
  }
  return top.reduce((best, x) => x.prior + x.value / (x.n + 1) > best.prior + best.value / (best.n + 1) ? x : best).action;
}
