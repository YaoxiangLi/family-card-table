import {describe,it,expect} from 'vitest';
import {createGame,apply,next} from '../../src/games';
import {chipChanges} from '../../src/games/common/chips';
import {practiceChips} from '../../src/features/practiceChips';

describe('table chips',()=>{
  it('settles a winning play once and carries all balances to the next hand',()=>{
    const s=createGame('doudizhu',1);
    Object.assign(s.pub,{phase:'play',turn:0,dealer:0,bid:1,counts:[1,1,1],chips:[125,70,105]});
    s.hands=[[1],[2],[3]];
    const end=apply(s,0,{type:'play',cards:[1]});
    expect(end.pub.chips).toEqual(end.pub.score.map((n,i)=>s.pub.chips![i]+n));
    expect(next(end).pub.chips).toEqual(end.pub.chips);
    expect(()=>apply(end,0,{type:'play',cards:[1]})).toThrow();
  });
  it('awards chips to both Tractor partners even on a zero-level takeover',()=>{
    const s=createGame('tractor',2);
    Object.assign(s.pub,{phase:'finished',winner:1,score:[0,0]});
    expect(chipChanges(s.pub)).toEqual([-1,1,-1,1]);
  });
  it('restores practice balances by player when AI seats are rearranged',()=>{
    const entries=new Map<string,string>();
    const storage:Storage={get length(){return entries.size},key:i=>[...entries.keys()][i]??null,getItem:k=>entries.get(k)??null,setItem:(k,v)=>{entries.set(k,v)},removeItem:k=>{entries.delete(k)},clear:()=>entries.clear()};
    const players=[{uid:'local'},{bot:1},{bot:2}];
    const first=practiceChips('doudizhu',players,storage);
    const second=practiceChips('doudizhu',players,storage);
    first.settle([4,-2,-2]);second.settle([-1,2,-1]);
    expect(practiceChips('doudizhu',[players[2],players[0],players[1]],storage).balances()).toEqual([97,103,100]);
  });
});
