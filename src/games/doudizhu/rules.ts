import { groups, power, choose } from '../common/cards';
export interface Pattern {
  kind: string;
  high: number;
  size: number;
}
export function classifyMove(cards: number[]): Pattern | null {
  const counts = groups(cards, power),
    r = [...counts.keys()].sort((a, b) => a - b),
    n = cards.length;
  const of = (k: number) => r.filter(x => counts.get(x)!.length === k);
  const make = (kind: string, high = r.at(-1)!) => ({
    kind,
    high,
    size: n
  });
  if (!n || new Set(cards).size !== n) return null;
  if (n === 2 && r[0] === 13 && r[1] === 14) return make('rocket');
  if (r.length === 1 && n <= 4) return make(['', 'single', 'pair', 'triple', 'bomb'][n]);
  const consecutive = (a: number[]) => a.length > 0 && a.at(-1)! < 12 && a.at(-1)! - a[0] === a.length - 1;
  if (of(3).length === 1 && (n === 4 || n === 5 && of(2).length === 1)) return make(n === 4 ? 'tripleSingle' : 'triplePair', of(3)[0]);
  if (of(4).length === 1 && (n === 6 || n === 8 && of(2).length === 2)) return make(n === 6 ? 'fourSingles' : 'fourPairs', of(4)[0]);
  if (consecutive(r) && r.length >= 5 && r.length === n) return make('straight');
  if (consecutive(r) && r.length >= 3 && of(2).length === r.length) return make('pairRun');
  for (const [unit, kind] of ([[3, 'plane'], [4, 'planeSingles'], [5, 'planePairs']] as const)) {
    const len = n / unit;
    if (!Number.isInteger(len) || len < 2) continue;
    for (const lo of of(3)) {
      const body = Array.from({
        length: len
      }, (_, i) => lo + i);
      if (body.at(-1)! >= 12 || !body.every(x => counts.get(x)?.length === 3)) continue;
      if (unit === 5 && of(2).length !== len) continue;
      return make(kind, body.at(-1)!);
    }
  }
  return null;
}
export function compareMoves(a: Pattern, b: Pattern) {
  if (a.kind === 'rocket') return b.kind !== 'rocket';
  if (a.kind === 'bomb' && b.kind !== 'bomb') return b.kind !== 'rocket';
  return a.kind === b.kind && a.size === b.size && a.high > b.high;
}
// Emit rank-equivalent actions once; expand equivalent physical cards when requested.
export function* plays(hand: number[], target: Pattern | null, physical = false): Generator<number[]> {
  const g = groups(hand, power),
    seen = new Set<string>();
  function* emit(base: number[], wing = 0, pairs = false): Generator<number[]> {
    const used = new Set(base.map(power)),
      remaining = hand.filter(c => !used.has(power(c)));
    const pool = pairs ? [...groups(remaining, power).values()].filter(x => x.length >= 2).map(x => x.slice(0, 2)) : remaining.map(c => [c]);
    for (const tail of choose(pool, wing)) {
      const cards = base.concat(tail.flat()),
        key = cards.map(power).sort((a, b) => a - b).join(',');
      if (seen.has(key)) continue;
      seen.add(key);
      const p = classifyMove(cards);
      if (!p || target && !compareMoves(p, target)) continue;
      if (!physical) {
        yield cards;
        continue;
      }
      const sets = [...groups(cards, power)].map(([r, c]) => [...choose(g.get(r)!, c.length)]);
      function* expand(i: number, prefix: number[]): Generator<number[]> {
        if (i === sets.length) {
          yield prefix;
          return;
        }
        for (const opt of sets[i]) yield* expand(i + 1, prefix.concat(opt));
      }
      yield* expand(0, []);
    }
  }
  for (const [low, stack] of g) {
    for (let n = 1; n <= stack.length; n++) {
      const base = stack.slice(0, n);
      yield* emit(base);
      if (n >= 3) {
        yield* emit(base, n - 2);
        yield* emit(base, n - 2, true);
      }
    }
    for (let width = 1; width <= 3; width++) {
      const chain: number[] = [];
      for (let r = low; r < 12 && (g.get(r)?.length ?? 0) >= width; r++) {
        chain.push(...g.get(r)!.slice(0, width));
        const len = r - low + 1;
        if (len < [0, 5, 3, 2][width]) continue;
        yield* emit(chain);
        if (width === 3) {
          yield* emit(chain, len);
          yield* emit(chain, len, true);
        }
      }
    }
  }
  if (g.has(13) && g.has(14)) yield* emit([g.get(13)![0], g.get(14)![0]]);
}
