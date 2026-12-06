import type {ChessMove,ChessPosition} from '../xiangqi/rules';
export type Game = 'doudizhu' | 'tractor' | 'xiangqi';
export const playerCount=(g:Game)=>g==='tractor'?4:g==='xiangqi'?2:3;
export type Difficulty = 'normal' | 'strong' | 'challenge';
export type Action = ChessMove | {
  type: 'bid';
  value: number;
} | {
  type: 'pass';
} | {
  type: 'play' | 'bury' | 'declare';
  cards: number[];
};
export type Play = {
  seat: number;
  cards: number[];
};
export type Rules = {
  tractorFollow?: 'longest' | 'segments';
  rob: boolean;
  spring: boolean;
  antiSpring: boolean;
  bombDouble: boolean;
  overcall: boolean;
  threshold: number;
  step: number;
  kittyBase: number;
  declarationPriority: {
    singleLevel: number;
    pairLevel: number;
    lowJokers: number;
    highJokers: number;
  };
  kittyMode: 'structure' | 'fixed';
  shutoutLevels: number;
  retainingDealerOffset: 0 | 2;
  attackingDealerOffset: 1 | 3;
};
export const defaults: Rules = {
  tractorFollow: 'segments',
  rob: false,
  spring: true,
  antiSpring: true,
  bombDouble: true,
  overcall: true,
  threshold: 80,
  step: 40,
  kittyBase: 2,
  declarationPriority: {
    singleLevel: 1,
    pairLevel: 2,
    lowJokers: 3,
    highJokers: 4
  },
  kittyMode: 'structure',
  shutoutLevels: 3,
  retainingDealerOffset: 2,
  attackingDealerOffset: 1
};
export interface PublicState {
  game: Game;
  phase: 'bid' | 'declare' | 'bury' | 'play' | 'finished';
  version: number;
  turn: number;
  dealer: number;
  round: number;
  firstCaller: number;
  bid: number;
  passes: number;
  turns: number;
  multiplier: number;
  trump: number;
  level: number;
  levels: number[];
  strength: number;
  declarations: Play[];
  lastDeclarationPass?: number;
  lastTrickWinner?: number;
  trick: Play[];
  history: Play[];
  last: Play[];
  tricks: number;
  points: number[];
  score: number[];
  counts: number[];
  chips?: number[];
  chess?:ChessPosition;
  deadline?:number;
  winner: number;
  bottom: number[];
  rules: Rules;
  matchEnd: boolean;
}
export interface State {
  pub: PublicState;
  hands: number[][];
  kitty: number[];
  seed: number;
}
export interface Observation extends PublicState {
  seat: number;
  ownHand: number[];
  knownKitty: number[];
}
export const getPlayerObservation = (s: State, seat: number): Observation => ({
  ...structuredClone(s.pub),
  seat,
  ownHand: [...s.hands[seat]],
  knownKitty: s.pub.game === 'tractor' && seat === s.pub.dealer && ['play', 'finished'].includes(s.pub.phase) ? [...s.kitty] : []
});
