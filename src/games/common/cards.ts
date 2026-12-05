// Physical card IDs remain unique across decks. Faces use ranks 2 through ace.
export const rankLabel = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A', '☆', '★'];
export const suitSymbol = ['♠', '♥', '♦', '♣'];
export const face = (id: number) => id % 54;
export const rank = (id: number) => face(id) >= 52 ? face(id) - 39 : face(id) % 13;
export const suit = (id: number) => face(id) >= 52 ? 4 : Math.floor(face(id) / 13);
export const power = (id: number) => rank(id) >= 13 ? rank(id) : (rank(id) + 12) % 13;
export function rng(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = Math.imul(1664525, state) + 1013904223 >>> 0;
    return state / 4294967296;
  };
}
export function shuffled<T>(items: T[], random: () => number) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}
export function dealCards(decks: number, players: number, size: number, seed: number) {
  const cards = shuffled(Array.from({
    length: 54 * decks
  }, (_, i) => i), rng(seed));
  return {
    hands: Array.from({
      length: players
    }, (_, i) => cards.slice(i * size, (i + 1) * size)),
    kitty: cards.slice(players * size)
  };
}
export function groups(cards: number[], key: (id: number) => number) {
  const result = new Map<number, number[]>();
  for (const id of cards) {
    const k = key(id);
    if (!result.has(k)) result.set(k, []);
    result.get(k)!.push(id);
  }
  return result;
}
export function* choose<T>(items: T[], n: number, start = 0, prefix: T[] = []): Generator<T[]> {
  if (n === 0) {
    yield [...prefix];
    return;
  }
  for (let i = start; i <= items.length - n; i++) {
    prefix.push(items[i]);
    yield* choose(items, n - 1, i + 1, prefix);
    prefix.pop();
  }
}
