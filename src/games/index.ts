import {chipChanges,startingChips} from './common/chips';
import * as dd from './doudizhu/engine';
import * as tr from './tractor/engine';
import type { Action, Game, Observation, Rules, State } from './common/types';
export const createGame = (game: Game, seed: number, rules?: Rules) => game === 'tractor' ? tr.createTractorGame(seed, rules) : dd.createDouDizhuGame(seed, rules);
export const valid = (o: Observation, a: Action) => o.game === 'tractor' ? tr.valid(o, a) : dd.valid(o, a);
export const legal = (o: Observation) => o.game === 'tractor' ? tr.legal(o) : dd.legal(o);
export function apply(s:State, seat:number, action:Action) {
  const result=s.pub.game==='tractor'?tr.applyMove(s,seat,action):dd.applyMove(s,seat,action);
  const previous=s.pub.chips??s.hands.map(()=>startingChips);
  const delta=chipChanges(result.pub);
  result.pub.chips=previous.map((balance,i)=>balance+delta[i]);
  return result;
}
export function next(s: State) {
  if (s.pub.phase !== 'finished') throw Error('errMove');
  const n=s.pub.game==='tractor'?tr.nextRound(s):dd.createDouDizhuGame(s.seed+1,s.pub.rules);
  if (s.pub.game==='doudizhu') n.pub.round=s.pub.round+1;
  n.pub.version=s.pub.version+1;
  n.pub.chips=s.pub.chips?.slice()??s.hands.map(()=>startingChips);
  return n;
}
