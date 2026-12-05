import { rank, face } from '../common/cards';
import { defaults, type Observation, type Rules } from '../common/types';
export function strength(cards: number[], o: Observation) {
  const r = rank(cards[0]),
    priority = o.rules.declarationPriority;
  if (cards.length === 1 && r === o.level) return priority.singleLevel;
  if (cards.length !== 2 || face(cards[0]) !== face(cards[1])) return 0;
  return r === o.level ? priority.pairLevel : r === 13 ? priority.lowJokers : r === 14 ? priority.highJokers : 0;
}
export function settle(attack: number, dealer: number, levels: number[], threshold: number, step: number, rules: Rules = defaults) {
  const takeover = attack >= threshold,
    side = (dealer + Number(takeover)) % 2;
  const advance = takeover ? Math.floor((attack - threshold) / step) : attack === 0 ? rules.shutoutLevels : Math.ceil((threshold - attack) / step);
  const next = [...levels];
  next[side] += advance;
  const matchEnd = next[side] > 12;
  next[side] = Math.min(12, next[side]);
  return {
    levels: next,
    matchEnd,
    dealer: (dealer + (takeover ? rules.attackingDealerOffset : rules.retainingDealerOffset)) % 4,
    side,
    advance
  };
}
