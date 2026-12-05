import type { Seat } from '../features/Table';
import type { Options } from '../features/Setup';
import { shuffled } from '../games/common/cards';
export interface Player {
  slot: number;
  nickname: string;
  ready: boolean;
  partner?: number;
}
export type Players = Record<string, Player>;
export function arrange(n: number, players: Players, options: Options, random: () => number = Math.random): Seat[] {
  const seats: Seat[] = Array.from({
    length: n
  }, (_, i) => ({
    bot: i
  }));
  for (const [uid, p] of Object.entries(players)) seats[p.slot] = {
    uid,
    nickname: p.nickname
  };
  if (n !== 4) return seats;
  if (options.teams === 'random') return [seats[0], ...shuffled(seats.slice(1), random)];
  if (options.teams === 'choose') {
    const preferences = Object.values(players).filter(p => p.partner !== undefined && p.partner >= 0);
    const partner = [1, 2, 3].find(i => preferences.every(p => {
      const pair = [0, i];
      return p.slot !== p.partner && pair.includes(p.slot) === pair.includes(p.partner!);
    }));
    if (!partner) throw Error('conflict');
    [seats[2], seats[partner]] = [seats[partner], seats[2]];
  }
  return seats;
}
