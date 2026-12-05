import { shuffled } from '../games/common/cards';
import type { Action, Observation } from '../games/common/types';
import { legal } from '../games';
export function randomAction(o: Observation, random: () => number): Action {
  if (o.phase === 'bury') return {
    type: 'bury',
    cards: shuffled(o.ownHand, random).slice(0, 8)
  };
  let count = 0,
    chosen: Action | undefined;
  for (const action of legal(o)) if (random() < 1 / ++count) chosen = action;
  if (!chosen) throw Error('errMove');
  return chosen;
}
