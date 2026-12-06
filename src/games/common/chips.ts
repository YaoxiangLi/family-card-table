import type { PublicState } from './types';

export const startingChips = 100;
export function chipChanges(p: PublicState): number[] {
  if (p.phase !== 'finished') return p.counts.map(() => 0);
  if (p.game === 'doudizhu') return [...p.score];
  const stake = Math.max(1, p.score[p.winner]);
  return p.counts.map((_, seat) => seat % 2 === p.winner ? stake : -stake);
}
