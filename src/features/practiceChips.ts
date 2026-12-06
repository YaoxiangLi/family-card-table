import { startingChips } from '../games/common/chips';
import type { Game } from '../games/common/types';
import type { Seat } from './Table';

// Each practice session owns one cumulative entry. Two tabs can settle independently.
export function practiceChips(game: Game, seats: Seat[], storage: Storage) {
  const prefix = 'table.chips.v1.' + game + '.';
  const key = prefix + crypto.randomUUID();
  const ids = seats.map(s => s.uid ?? 'bot-' + s.bot);
  const earned: Record<string,number> = {};
  function balances() {
    const totals = ids.map(() => startingChips);
    for (let i = 0; i < storage.length; i++) {
      const entry = storage.key(i);
      if (!entry?.startsWith(prefix)) continue;
      try {
        const values = JSON.parse(storage.getItem(entry) ?? '{}');
        ids.forEach((id,seat) => {
          if (Number.isSafeInteger(values?.[id])) totals[seat] += values[id];
        });
      } catch { /* Ignore incomplete entries from older clients. */ }
    }
    return totals;
  }
  return {
    balances,
    settle(delta: number[]) {
      ids.forEach((id,i) => { earned[id] = (earned[id] ?? 0) + delta[i]; });
      storage.setItem(key, JSON.stringify(earned));
      return balances();
    }
  };
}
