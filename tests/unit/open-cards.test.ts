import {it,expect} from 'vitest';
import {createGame,apply,valid} from '../../src/games';
import {getPlayerObservation} from '../../src/games/common/types';
import {openCardsAction} from '../../src/ai/openCards';
import {roomError} from '../../src/multiplayer/errors';

it.each(['tractor','doudizhu'] as const)('full-information bot finishes a legal %s deal', game=>{
  let s=createGame(game,128);
  for(let n=0;n<500 && s.pub.phase!=='finished';n++){
    const action=openCardsAction(s,3);
    expect(valid(getPlayerObservation(s,s.pub.turn),action)).toBe(true);
    s=apply(s,s.pub.turn,action);
  }
  expect(s.pub.phase).toBe('finished');
});
it('identifies denied database reads and writes separately from sign-in failures',()=>{
  expect(roomError(new Error('Permission denied'))).toBe('databaseDenied');
  expect(roomError({code:'PERMISSION_DENIED'})).toBe('databaseDenied');
  expect(roomError({code:'auth/operation-not-allowed'})).toBe('authenticationFailed');
  expect(roomError({code:'auth/network-request-failed'})).toBe('networkFailed');
});
