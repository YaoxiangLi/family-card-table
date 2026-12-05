import * as dd from './doudizhu/engine';
import * as tr from './tractor/engine';
import type { Action, Game, Observation, Rules, State } from './common/types';
export const createGame = (game: Game, seed: number, rules?: Rules) => game === 'tractor' ? tr.createTractorGame(seed, rules) : dd.createDouDizhuGame(seed, rules);
export const valid = (o: Observation, a: Action) => o.game === 'tractor' ? tr.valid(o, a) : dd.valid(o, a);
export const legal = (o: Observation) => o.game === 'tractor' ? tr.legal(o) : dd.legal(o);
export const apply = (s: State, seat: number, a: Action) => s.pub.game === 'tractor' ? tr.applyMove(s, seat, a) : dd.applyMove(s, seat, a);
export function next(s: State) {
  if (s.pub.phase !== 'finished') throw Error('errMove');
  if (s.pub.game === 'tractor') return tr.nextRound(s);
  const n = dd.createDouDizhuGame(s.seed + 1, s.pub.rules);
  n.pub.version = s.pub.version + 1;
  n.pub.round = s.pub.round + 1;
  return n;
}
