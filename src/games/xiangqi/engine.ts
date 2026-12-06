import {initial} from '../common/state';
import type {Action,Observation,State,Rules} from '../common/types';
import {opening,moves,moved,keyOf} from './rules';
export function create(seed:number,rules?:Rules){
  const s=initial('xiangqi',seed,rules);
  s.hands=[[],[]];s.kitty=[];
  Object.assign(s.pub,{phase:'play',chess:opening(),counts:[16,16],score:[0,0]});
  return s;
}
export function legal(o:Observation){
  return o.chess && o.turn===o.seat && o.phase==='play'?moves(o.chess.board,o.turn):[];
}
export function valid(o:Observation,a:Action){
  return a.type==='move'&&legal(o).some(m=>m.from===a.from&&m.to===a.to);
}
export function applyMove(s:State,seat:number,a:Action):State{
  const c=s.pub.chess;
  if(!c||s.pub.phase!=='play'||seat!==s.pub.turn||a.type!=='move'||!moves(c.board,seat).some(m=>m.from===a.from&&m.to===a.to))throw Error('errMove');
  const board=moved(c.board,a),turn=1-seat,quiet=c.board[a.to]?0:c.quiet+1,key=keyOf(board,turn);
  const positions=quiet?[...c.positions,key]:[key];
  const win=!moves(board,turn).length,draw=!win&&(quiet>=120||positions.filter(k=>k===key).length>=3);
  return {...s,pub:{...s.pub,chess:{board,quiet,positions,last:a},turn,phase:win||draw?'finished':'play',
    counts:[board.filter(p=>p>0).length,board.filter(p=>p<0).length],winner:win?seat:-1,
    score:win?(seat===0?[1,-1]:[-1,1]):[0,0],version:s.pub.version+1}};
}
