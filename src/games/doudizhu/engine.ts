import { initial, owns, remove } from '../common/state';
import { getPlayerObservation, type Action, type Observation, type State, type Rules } from '../common/types';
import { classifyMove, compareMoves, plays } from './rules';
export { classifyMove, compareMoves, getPlayerObservation };
export { dealCards } from '../common/cards';
export const createDouDizhuGame = (seed = Date.now(), rules?: Rules) => initial('doudizhu', seed, rules);
export function* legal(o: Observation, physical = false): Generator<Action> {
  if (o.seat !== o.turn) return;
  if (o.phase === 'bid') {
    yield {
      type: 'pass'
    };
    if (o.rules.rob) {
      yield {
        type: 'bid',
        value: 1
      };
      return;
    }
    for (let value = o.bid + 1; value <= 3; value++) yield {
      type: 'bid',
      value
    };
    return;
  }
  if (o.phase !== 'play') return;
  const target = o.trick[0] ? classifyMove(o.trick[0].cards) : null;
  if (target) yield {
    type: 'pass'
  };
  for (const cards of plays(o.ownHand, target, physical)) yield {
    type: 'play',
    cards
  };
}
export const getLegalMoves = (o: Observation) => [...legal(o, true)];
export function valid(o: Observation, a: Action) {
  if (o.seat !== o.turn) return false;
  if (o.phase === 'bid') return a.type === 'pass' || a.type === 'bid' && (o.rules.rob ? a.value === 1 : Number.isInteger(a.value) && a.value > o.bid && a.value <= 3);
  if (o.phase !== 'play') return false;
  if (a.type === 'pass') return o.trick.length > 0;
  if (a.type !== 'play' || !owns(o.ownHand, a.cards)) return false;
  const p = classifyMove(a.cards);
  return !!p && (!o.trick.length || compareMoves(p, classifyMove(o.trick[0].cards)!));
}
export function calculateScore(dealer: number, winner: number, bid: number, multiplier: number) {
  return Array.from({
    length: 3
  }, (_, i) => (i === dealer ? 2 : -1) * (dealer === winner ? 1 : -1) * bid * multiplier);
}
export const getGameResult = (s: State) => s.pub.phase === 'finished' ? s.pub.score : null;
export function applyMove(state: State, seat: number, a: Action): State {
  if (!valid(getPlayerObservation(state, seat), a)) throw Error('errMove');
  const s = structuredClone(state),
    p = s.pub;
  p.version++;
  p.turn = (seat + 1) % 3;
  if (p.phase === 'bid') {
    p.turns++;
    if (a.type === 'bid') {
      if (p.rules.rob && p.firstCaller !== -1) p.multiplier *= 2;
      if (p.firstCaller === -1) p.firstCaller = seat;
      p.bid = a.value;
      p.dealer = seat;
    }
    const finalRob = p.rules.rob && p.turns === 3 && p.dealer !== p.firstCaller;
    if (finalRob) p.turn = p.firstCaller;
    if (!finalRob && (p.bid === 3 || p.turns >= 3)) {
      if (!p.bid) {
        const next = createDouDizhuGame(s.seed + 1, p.rules);
        next.pub.version = p.version;
        next.pub.round = p.round;
        return next;
      }
      p.phase = 'play';
      p.turn = p.dealer;
      p.bottom = [...s.kitty];
      s.hands[p.dealer].push(...s.kitty);
      s.kitty = [];
      p.counts[p.dealer] = 20;
    }
  } else if (a.type === 'pass') {
    p.passes++;
    if (p.passes === 2) {
      p.trick = [];
      p.passes = 0;
    }
  } else if (a.type === 'play') {
    p.passes = 0;
    p.trick = [{
      seat,
      cards: [...a.cards]
    }];
    p.history.push(p.trick[0]);
    p.last = p.trick;
    s.hands[seat] = remove(s.hands[seat], a.cards);
    p.counts[seat] = s.hands[seat].length;
    if (p.rules.bombDouble && ['bomb', 'rocket'].includes(classifyMove(a.cards)!.kind)) p.multiplier *= 2;
    if (!p.counts[seat]) {
      p.winner = seat;
      p.phase = 'finished';
      const landlordPlays = p.history.filter(x => x.seat === p.dealer).length;
      if (seat === p.dealer ? p.rules.spring && landlordPlays === p.history.length : p.rules.antiSpring && landlordPlays === 1) p.multiplier *= 2;
      p.score = calculateScore(p.dealer, seat, p.bid, p.multiplier);
    }
  }
  return s;
}
