// Called only by the authority's bot worker. No private data is returned with the action.
import { apply } from '../games';
import { groups, power, rng } from '../games/common/cards';
import { getPlayerObservation, type Action, type State } from '../games/common/types';
import { height, lane, points, winningSeat } from '../games/tractor/rules';
import { candidates, evaluate } from './policy';

function side(s: State, seat: number) {
  return s.pub.game === 'tractor' ? seat % 2 : Number(seat === s.pub.dealer);
}

function handCost(hand: number[]) {
  const stacks = groups(hand, power);
  const controls = hand.reduce((sum, c) => sum + Math.max(0, power(c) - 10), 0);
  return hand.length + stacks.size * 2 - controls * .45;
}

function position(s: State, seat: number) {
  const p = s.pub, team = side(s, seat);
  if (p.phase === 'finished') {
    const winner = p.game === 'tractor' ? p.winner : side(s, p.winner);
    return (winner === team ? 10000 : -10000) + (p.game === 'tractor' ? p.points[team] : p.score[seat]);
  }
  if (p.game === 'doudizhu') {
    const own: number[] = [], opponents: number[] = [];
    s.hands.forEach((hand, i) => (side(s, i) === team ? own : opponents).push(handCost(hand)));
    return Math.min(...opponents) - Math.min(...own);
  }
  let score = p.points[team] - p.points[1-team];
  if (p.trick.length) {
    const winning = winningSeat(p.trick, p) % 2;
    score += (winning === team ? 1 : -1) * (1 + points(p.trick.flatMap(t => t.cards))) * p.trick.length / 4;
  }
  s.hands.forEach((hand, i) => {
    const control = hand.reduce((v,c) => v + (lane(c,p) === 4 ? 2 : 0) + height(c,p) * .12, 0);
    score += i % 2 === team ? control : -control;
  });
  return score;
}

export function openCardsAction(state: State, budget: number, progress?: (action: Action) => void): Action {
  const seat = state.pub.turn, o = getPlayerObservation(state, seat);
  const end = performance.now() + budget, random = rng(o.version * 107 + seat);
  function ordered(s: State) {
    const obs = getPlayerObservation(s, s.pub.turn);
    return candidates(obs, random).map(action => ({action, score:evaluate(obs, action)}))
      .sort((a,b) => b.score - a.score);
  }
  const root = ordered(state);
  if (o.phase === 'bid') {
    const enemy = state.hands.filter((_,i) => i !== seat).map(handCost);
    const margin = Math.min(...enemy) - handCost(o.ownHand.concat(state.kitty));
    for (const entry of root) if (entry.action.type === 'bid') entry.score += margin;
    root.sort((a,b) => b.score-a.score);
  }
  let best = root[0].action;
  if (o.phase !== 'play' || root.length === 1 || root[0].score >= 1000) return best;
  progress?.(best);
  const team = side(state, seat);
  function search(s: State, depth: number, alpha: number, beta: number): number | undefined {
    if (performance.now() >= end) return undefined;
    if (!depth || s.pub.phase === 'finished') return position(s, seat);
    const maximize = side(s,s.pub.turn) === team;
    let value = maximize ? -Infinity : Infinity;
    for (const {action} of ordered(s).slice(0,8)) {
      const result = search(apply(s,s.pub.turn,action), depth-1, alpha,beta);
      if (result === undefined) return undefined;
      value = maximize ? Math.max(value,result) : Math.min(value,result);
      if (maximize) alpha=Math.max(alpha,value); else beta=Math.min(beta,value);
      if (alpha >= beta) break;
    }
    return value;
  }
  const choices = root.slice(0,12);
  for (let depth=1; depth<=10; depth++) {
    let candidate = best, high = -Infinity;
    for (const entry of choices) {
      const result=search(apply(state,seat,entry.action),depth-1,high,Infinity);
      if (result === undefined) return best;
      if (result > high) { high=result; candidate=entry.action; }
    }
    best=candidate;
    progress?.(best);
    choices.sort((a,b)=>Number(b.action===best)-Number(a.action===best));
    if (high >= 10000) break;
  }
  return best;
}
