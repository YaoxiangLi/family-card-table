import { choose, rank, suit } from '../common/cards';
import { initial, owns, remove } from '../common/state';
import { getPlayerObservation, type State, type Rules, type Action, type Observation } from '../common/types';
import { strength, settle } from './contract';
import { follows, pattern, leads, responses, winningSeat, points, pairs } from './rules';
export const createTractorGame = (seed = Date.now(), rules?: Rules) => initial('tractor', seed, rules);
export function valid(o: Observation, a: Action) {
  if (o.turn !== o.seat) return false;
  if (a.type === 'pass') return o.phase === 'declare';
  if (!('cards' in a) || !owns(o.ownHand, a.cards)) return false;
  if (a.type === 'declare') return o.phase === 'declare' && (o.rules.overcall || !o.strength) && strength(a.cards, o) > o.strength;
  if (a.type === 'bury') return o.phase === 'bury' && a.cards.length === 8;
  return a.type === 'play' && o.phase === 'play' && (o.trick.length ? follows(o.ownHand, a.cards, o.trick[0].cards, o) : !!pattern(a.cards, o));
}
export function* legal(o: Observation): Generator<Action> {
  if (o.turn !== o.seat) return;
  if (o.phase === 'declare') {
    yield {
      type: 'pass'
    };
    for (const cards of [...o.ownHand.map(c => [c]), ...pairs(o.ownHand)]) {
      const a = ({
        type: 'declare',
        cards
      } as const);
      if (valid(o, a)) yield a;
    }
  } else if (o.phase === 'bury') {
    for (const cards of choose(o.ownHand, 8)) yield {
      type: 'bury',
      cards
    };
  } else if (o.phase === 'play') {
    const moves = o.trick.length ? responses(o.ownHand, o.trick[0].cards, o) : leads(o.ownHand, o);
    for (const cards of moves) yield {
      type: 'play',
      cards
    };
  }
}
export const getLegalMoves = legal;
export function applyMove(state: State, seat: number, a: Action) {
  if (!valid(getPlayerObservation(state, seat), a)) throw Error('errMove');
  const s = structuredClone(state),
    p = s.pub;
  p.version++;
  if (p.phase === 'declare') {
    if (a.type === 'declare') {
      p.strength = strength(a.cards, getPlayerObservation(state, seat));
      p.trump = rank(a.cards[0]) >= 13 ? -1 : suit(a.cards[0]);
      p.declarations.push({
        seat,
        cards: a.cards
      });
      if (p.round === 1) p.dealer = seat;
      delete p.lastDeclarationPass;
      p.passes = 0;
    } else {
      p.lastDeclarationPass=seat;
      p.passes++;
    }
    p.turn = (seat + 1) % 4;
    if (p.passes >= (p.strength ? 3 : 4)) {
      p.turn = p.dealer;
      p.phase = 'bury';
      s.hands[p.dealer].push(...s.kitty);
      s.kitty = [];
    }
  } else if (a.type === 'bury') {
    s.kitty = [...a.cards];
    s.hands[seat] = remove(s.hands[seat], a.cards);
    p.phase = 'play';
  } else if (a.type === 'play') {
    s.hands[seat] = remove(s.hands[seat], a.cards);
    p.trick.push({
      seat,
      cards: [...a.cards]
    });
    p.history.push({
      seat,
      cards: [...a.cards]
    });
    p.turn = (seat + 1) % 4;
    if (p.trick.length === 4) {
      const win = winningSeat(p.trick, p);
      p.points[win % 2] += points(p.trick.flatMap(x => x.cards));
      p.tricks++;
      p.lastTrickWinner=win;
      p.last = p.trick;
      p.trick = [];
      p.turn = win;
      if (!s.hands[seat].length) {
        p.phase = 'finished';
        p.bottom = [...s.kitty];
        const attack = 1 - p.dealer % 2;
        const factor = p.rules.kittyMode === 'fixed' ? p.rules.kittyBase : p.rules.kittyBase ** (1 + Math.floor(a.cards.length / 2));
        p.multiplier = win % 2 === attack ? factor : 1;
        p.points[win % 2] += points(s.kitty) * p.multiplier;
        const result = settle(p.points[attack], p.dealer, p.levels, p.rules.threshold, p.rules.step, p.rules);
        p.score = [0, 0];
        p.score[result.side] = result.advance;
        p.winner = result.side;
        p.matchEnd = result.matchEnd;
      }
    }
  }
  p.counts = s.hands.map(h => h.length);
  return s;
}
export function nextRound(s: State) {
  if (s.pub.phase !== 'finished') throw Error('errMove');
  const p = s.pub,
    n = createTractorGame(s.seed + 1, p.rules);
  if (!p.matchEnd) {
    const result = settle(p.points[1 - p.dealer % 2], p.dealer, p.levels, p.rules.threshold, p.rules.step, p.rules);
    Object.assign(n.pub, {
      dealer: result.dealer,
      turn: result.dealer,
      levels: result.levels,
      level: result.levels[result.dealer % 2],
      round: p.round + 1
    });
  }
  n.pub.version = p.version + 1;
  return n;
}
