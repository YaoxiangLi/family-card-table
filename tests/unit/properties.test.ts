import { it, expect } from 'vitest';
import fc from 'fast-check';
import { dealCards } from '../../src/games/common/cards';
import { classifyMove, plays } from '../../src/games/doudizhu/rules';
import { follows, points, fastFollow } from '../../src/games/tractor/rules';
it('seeded deals preserve physical cards, scores and counts', () => fc.assert(fc.property(fc.integer(), seed => {
  for (const d of [1, 2]) {
    const {
        hands,
        kitty
      } = dealCards(d, d + 2, d === 1 ? 17 : 25, seed),
      all = hands.flat().concat(kitty);
    expect(new Set(all).size).toBe(54 * d);
    expect(all.length).toBe(54 * d);
    expect(kitty.length).toBe(d === 1 ? 3 : 8);
    if (d === 2) expect(points(all)).toBe(200);
  }
})));
it('physical legal move generation matches exhaustive subsets', () => fc.assert(fc.property(fc.uniqueArray(fc.integer({
  min: 0,
  max: 53
}), {
  minLength: 3,
  maxLength: 10
}), h => {
  const generated = new Set([...plays(h, null, true)].map(cs => cs.sort((a, b) => a - b).join(',')));
  for (let mask = 1; mask < 2 ** h.length; mask++) {
    const cards = h.filter((_, i) => mask & 1 << i);
    expect(generated.has(cards.sort((a, b) => a - b).join(','))).toBe(!!classifyMove(cards));
  }
}), {
  numRuns: 30
}));
it('fast tractor following always satisfies the validator', () => fc.assert(fc.property(fc.integer(), seed => {
  const {
      hands
    } = dealCards(2, 4, 25, seed),
    p = {
      level: 0,
      trump: 2
    },
    lead = [1, 55, 2, 56];
  expect(follows(hands[0], fastFollow(hands[0], lead, p), lead, p)).toBe(true);
})));

it('preserves secondary tractor runs when following long leads under the new house profile',()=>{
  const contract={level:12,trump:1,rules:{tractorFollow:'segments' as const}};
  const doubles=(...faces:number[])=>faces.flatMap(face=>[face,face+54]);
  const lead=doubles(8,9,10,11),hand=doubles(0,1,3,4,6,7);
  expect(follows(hand,doubles(0,1,4,7),lead,contract)).toBe(false);
  expect(follows(hand,doubles(0,1,3,4),lead,contract)).toBe(true);
  expect(follows(hand,fastFollow(hand,lead,contract),lead,contract)).toBe(true);
  expect(follows(hand,doubles(0,1,4,7),lead,{...contract,rules:{tractorFollow:'longest'}})).toBe(true);
});

it('keeps the last passer through contract settlement and the last winner through the next lead',async()=>{
  const {createGame,apply}=await import('../../src/games');
  let state=createGame('tractor',128);
  for(let seat=0;seat<4;seat++){
    state=apply(state,seat,{type:'pass'});
    expect(state.pub.lastDeclarationPass).toBe(seat);
  }
  expect(state.pub.phase).toBe('bury');
  state=apply(state,0,{type:'bury',cards:state.hands[0].slice(0,8)});
  state.hands=[[3,4],[7,8],[1,2],[6,5]];
  for(let seat=0;seat<4;seat++)state=apply(state,seat,{type:'play',cards:[state.hands[seat][0]]});
  expect(state.pub.lastTrickWinner).toBe(1);
  expect(state.pub.turn).toBe(1);
  expect(state.pub.tricks).toBe(1);
  state=apply(state,1,{type:'play',cards:[8]});
  expect(state.pub.lastTrickWinner).toBe(1);
  expect(state.pub.turn).toBe(2);
});
