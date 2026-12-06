import * as chess from './xiangqi/engine';
import {chipChanges,startingChips} from './common/chips';
import * as dd from './doudizhu/engine';
import * as tr from './tractor/engine';
import type { Action, Game, Observation, Rules, State } from './common/types';
export const createGame = (game: Game, seed: number, rules?: Rules) => game==='xiangqi'?chess.create(seed,rules):game === 'tractor' ? tr.createTractorGame(seed, rules) : dd.createDouDizhuGame(seed, rules);
export const valid = (o: Observation, a: Action) => o.game==='xiangqi'?chess.valid(o,a):o.game === 'tractor' ? tr.valid(o, a) : dd.valid(o, a);
export const legal = (o: Observation) => o.game==='xiangqi'?chess.legal(o):o.game === 'tractor' ? tr.legal(o) : dd.legal(o);
export function apply(s:State, seat:number, action:Action) {
  const result=s.pub.game==='xiangqi'?chess.applyMove(s,seat,action):s.pub.game==='tractor'?tr.applyMove(s,seat,action):dd.applyMove(s,seat,action);
  const previous=s.pub.chips??s.hands.map(()=>startingChips);
  const delta=chipChanges(result.pub);
  result.pub.chips=previous.map((balance,i)=>balance+delta[i]);
  return result;
}
export function next(s: State) {
  if (s.pub.phase !== 'finished') throw Error('errMove');
  const n=s.pub.game==='tractor'?tr.nextRound(s):createGame(s.pub.game,s.seed+1,s.pub.rules);
  if (s.pub.game!=='tractor') n.pub.round=s.pub.round+1;
  n.pub.version=s.pub.version+1;
  n.pub.chips=s.pub.chips?.slice()??s.hands.map(()=>startingChips);
  return n;
}
