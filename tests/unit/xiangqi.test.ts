import {it,expect} from 'vitest';
import {opening,moves,moved,checked,ROOK,KING,HORSE,PAWN} from '../../src/games/xiangqi/rules';
import {chessAction} from '../../src/ai/xiangqi';
import {createGame,apply,next} from '../../src/games';
import {secondsLeft,TURN_MS} from '../../src/games/common/clock';

it('reproduces the Xiangqi opening move tree through three plies',()=>{
  const board=opening().board,first=moves(board,0);
  let second=0,third=0;
  for(const a of first){const b=moved(board,a);for(const m of moves(b,1)){second++;third+=moves(moved(b,m),0).length;}}
  expect([first.length,second,third]).toEqual([44,1920,79666]);
});
it('keeps the generals apart and disallows blocked horse legs',()=>{
  const b=Array<number>(90).fill(0);b[4]=-KING;b[85]=KING;b[49]=ROOK;b[82]=HORSE;b[73]=PAWN;
  expect(moves(b,0).some(m=>m.from===49&&m.to===48)).toBe(false);
  expect(moves(b,0).some(m=>m.from===82&&m.to===65)).toBe(false);
});
it('finds mate in one and awards chips',()=>{
  const s=createGame('xiangqi',1),c=s.pub.chess!;
  const b=c.board=Array<number>(90).fill(0);
  b[4]=-KING;b[85]=KING;b[49]=PAWN;b[9]=ROOK;b[19]=ROOK;
  const action=chessAction(c,0,'challenge',300);
  const end=apply(s,0,action);
  expect(checked(end.pub.chess!.board,1)).toBe(true);
  expect(end.pub.phase).toBe('finished');
  expect(end.pub.chips).toEqual([101,99]);expect(next(end).pub.chips).toEqual([101,99]);
});
it('turn deadline reaches zero without going negative',()=>{
  expect(secondsLeft(1000+TURN_MS,1000)).toBe(30);
  expect(secondsLeft(1100,1000)).toBe(1);
  expect(secondsLeft(1000,2000)).toBe(0);
});
