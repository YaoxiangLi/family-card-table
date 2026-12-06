import {startingChips} from './chips';
import { dealCards } from './cards';
import { playerCount, defaults, type Game, type State, type Rules } from './types';
export function initial(game: Game, seed: number, rules: Rules = defaults): State {
  const tractor = game === 'tractor',
    count = playerCount(game);
  const deal = game==='xiangqi'?{hands:[[],[]],kitty:[]}:dealCards(tractor ? 2 : 1, count, tractor ? 25 : 17, seed);
  return {
    ...deal,
    seed,
    pub: {
      game,
      phase: tractor ? 'declare' : 'bid',
      version: 0,
      turn: 0,
      dealer: 0,
      round: 1,
      firstCaller: -1,
      bid: 0,
      passes: 0,
      turns: 0,
      multiplier: 1,
      trump: -1,
      level: 0,
      levels: [0, 0],
      strength: 0,
      declarations: [],
      trick: [],
      history: [],
      last: [],
      tricks: 0,
      points: [0, 0],
      score: Array(count).fill(0),
      chips: Array(count).fill(startingChips),
      counts: deal.hands.map(h => h.length),
      winner: -1,
      bottom: [],
      rules: structuredClone(rules),
      matchEnd: false
    }
  };
}
export function owns(hand: number[], cards: number[]) {
  return cards.length > 0 && new Set(cards).size === cards.length && cards.every(c => hand.includes(c));
}
export function remove(hand: number[], cards: number[]) {
  const used = new Set(cards);
  return hand.filter(c => !used.has(c));
}
