import assert from 'node:assert/strict';
import { dealCards, power, rng } from '../src/games/common/cards';
import { createGame, apply, valid, legal, next } from '../src/games';
import { getPlayerObservation } from '../src/games/common/types';
import { compareMoves, classifyMove, plays } from '../src/games/doudizhu/rules';
import { calculateScore } from '../src/games/doudizhu/engine';
import { follows, pattern, winningSeat, lane, height, points, fastFollow } from '../src/games/tractor/rules';
import { settle } from '../src/games/tractor/contract';
import { basic } from '../src/ai/policy';
import { arrange } from '../src/multiplayer/teams';
import { defaults } from '../src/games/common/types';
function hand(powers: number[]) {
  const used = new Set<number>();
  return powers.map(r => {
    const c = Array.from({
      length: 54
    }, (_, i) => i).find(i => power(i) === r && !used.has(i))!;
    used.add(c);
    return c;
  });
}
export function registerRules(it: (name: string, run: () => void) => void) {
  {
    const cases: [string, number[]][] = [['single', [0]], ['pair', [0, 0]], ['triple', [0, 0, 0]], ['tripleSingle', [0, 0, 0, 1]], ['triplePair', [0, 0, 0, 1, 1]], ['straight', [0, 1, 2, 3, 4]], ['pairRun', [0, 0, 1, 1, 2, 2]], ['plane', [0, 0, 0, 1, 1, 1]], ['planeSingles', [0, 0, 0, 1, 1, 1, 2, 2]], ['planePairs', [0, 0, 0, 1, 1, 1, 2, 2, 3, 3]], ['fourSingles', [0, 0, 0, 0, 1, 2]], ['fourPairs', [0, 0, 0, 0, 1, 1, 2, 2]], ['bomb', [0, 0, 0, 0]], ['rocket', [13, 14]]];
    for (const [kind, r] of cases) it(kind, () => {
      const cards = hand(r);
      assert.equal(classifyMove(cards)?.kind, kind);
      assert.equal([...plays(cards, null)].some(a => a.length === cards.length), true);
    });
    it('excludes two and jokers from runs', () => {
      for (const r of [[8, 9, 10, 11, 12], [10, 10, 11, 11, 12, 12], [11, 12, 13, 14]]) assert.equal(classifyMove(hand(r)), null);
    });
    it('bombs, rocket and unequal lengths', () => {
      const p = (r: number[]) => classifyMove(hand(r))!;
      assert.equal(compareMoves(p([1, 1, 1, 1]), p([0, 0, 0, 0])), true);
      assert.equal(compareMoves(p([13, 14]), p([1, 1, 1, 1])), true);
      assert.equal(compareMoves(p([3, 4, 5, 6, 7, 8]), p([1, 2, 3, 4, 5])), false);
      assert.deepEqual(calculateScore(1, 0, 3, 4), [12, -24, 12]);
    });
    it('redeals all passes and resets a trick after two passes', () => {
      let s = createGame('doudizhu', 21);
      for (let i = 0; i < 3; i++) s = apply(s, i, {
        type: 'pass'
      });
      assert.equal(s.seed, 22);
      s = apply(s, 0, {
        type: 'bid',
        value: 3
      });
      assert.equal(s.hands[0].length, 20);
      assert.throws(() => apply(s, 0, {
        type: 'pass'
      }));
      s = apply(s, 0, {
        type: 'play',
        cards: [s.hands[0][0]]
      });
      for (const i of [1, 2]) s = apply(s, i, {
        type: 'pass'
      });
      assert.deepEqual(s.pub.trick, []);
      assert.equal(s.pub.turn, 0);
    });
  }
  {
    const c = {
      level: 0,
      trump: 2
    };
    it('ranks level cards, jokers, equal off-suit levels and skips level gaps', () => {
      assert.equal(lane(0, c), 4);
      assert.equal(lane(52, c), 4);
      assert.ok(height(26, c) > height(13, c));
      assert.equal(height(0, c), height(13, c));
      assert.ok(height(53, c) > height(52, c));
      assert.equal(pattern([1, 55, 3, 57], {
        level: 2,
        trump: 1
      }), 'tractor');
      assert.equal(pattern([0, 54, 13, 67], c), null);
    });
    it('requires full suit, pairs, and the longest available chain', () => {
      const lead = [2, 56, 3, 57],
        h = [4, 58, 5, 59, 8, 62, 9, 14];
      assert.equal(follows(h, [4, 58, 8, 62], lead, c), false);
      assert.equal(follows(h, [4, 58, 5, 59], lead, c), true);
      assert.equal(follows([4, 58, 9, 14], [4, 58, 9, 14], lead, c), true);
      assert.equal(follows([4, 58, 9, 14, 15], [4, 58, 14, 15], lead, c), false);
      assert.equal(follows(h, [4, 5], [2, 56], c), false);
      assert.equal(pattern([2, 3], c), null);
    });
    it('only matching all-trump structures ruff; first equal play wins', () => {
      const t = (cs: number[][]) => winningSeat(cs.map((cards, seat) => ({
        seat,
        cards
      })), c);
      assert.equal(t([[2, 56], [4, 58], [27, 28], [14, 68]]), 1);
      assert.equal(t([[2, 56], [27, 81], [5, 59], [14, 68]]), 1);
      assert.equal(t([[0], [13]]), 0);
    });
    it('supports overcall, private burial and count conservation', () => {
      let s = createGame('tractor', 1);
      s.hands[0] = [0, ...s.hands[0].filter(c => c !== 0)];
      s.hands[1] = [13, 67, ...s.hands[1].filter(c => c !== 13 && c !== 67)];
      s = apply(s, 0, {
        type: 'declare',
        cards: [0]
      });
      s = apply(s, 1, {
        type: 'declare',
        cards: [13, 67]
      });
      for (const seat of [2, 3, 0]) s = apply(s, seat, {
        type: 'pass'
      });
      assert.equal(s.pub.dealer, 1);
      assert.equal(s.pub.trump, 1);
      const cards = s.hands[1].slice(0, 8);
      s = apply(s, 1, {
        type: 'bury',
        cards
      });
      assert.deepEqual(getPlayerObservation(s, 0).knownKitty, []);
      assert.deepEqual(getPlayerObservation(s, 1).knownKitty, cards);
    });
    for (const [score, advance, dealer] of [[0, 3, 2], [39, 2, 2], [40, 1, 2], [79, 1, 2], [80, 0, 1], [120, 1, 1], [160, 2, 1]]) it('settles ' + score, () => {
      assert.ok(settle(score, 0, [0, 0], 80, 40).advance === advance && settle(score, 0, [0, 0], 80, 40).dealer === dealer);
    });
    it('awards multiplied kitty points to last-trick attackers', () => {
      let s = createGame('tractor', 1);
      Object.assign(s.pub, {
        phase: 'play',
        dealer: 0,
        trump: 1
      });
      s.hands = [[1], [12], [2], [3]];
      s.kitty = [8, 11];
      for (const seat of [0, 1, 2, 3]) s = apply(s, seat, {
        type: 'play',
        cards: [s.hands[seat][0]]
      });
      assert.equal(s.pub.phase, 'finished');
      assert.equal(s.pub.points[1], 45);
      assert.deepEqual(s.pub.bottom, [8, 11]);
      assert.equal(next(s).pub.level, 1);
    });
  }
  for (const game of (['doudizhu', 'tractor'] as const)) it(game + ' finishes and exposes only the active hand', () => {
    let s = createGame(game, 42);
    for (let i = 0; i < 500 && s.pub.phase !== 'finished'; i++) {
      const o = getPlayerObservation(s, s.pub.turn);
      assert.equal('hands' in o, false);
      assert.equal('seed' in o, false);
      const a = basic(o, () => .5);
      assert.equal(valid(o, a), true);
      if (a.type === 'play') assert.equal(valid(o, {
        type: 'play',
        cards: [a.cards[0], a.cards[0]]
      }), false);
      const before = s.pub.version;
      s = apply(s, o.seat, a);
      assert.equal(s.pub.version, before + 1);
      assert.deepEqual(s.pub.counts, s.hands.map(h => h.length));
    }
    assert.equal(s.pub.phase, 'finished');
    assert.deepEqual([...legal(getPlayerObservation(s, 0))], []);
  });
  it('maps selected AI partners opposite and reports conflicts', () => {
    const o = {
      teams: ('choose' as const),
      partner: 3,
      humans: 2,
      rules: defaults,
      difficulty: ('strong' as const)
    };
    const p = {
      slot: 0,
      nickname: 'A',
      ready: true,
      partner: 3
    };
    assert.equal(arrange(4, {
      a: p
    }, o)[2].bot, 3);
    assert.throws(() => arrange(4, {
      a: p,
      b: {
        ...p,
        slot: 1,
        partner: 0
      }
    }, o), new RegExp('conflict'));
  });
  it('exhaustively matches physical subsets on 100 reproducible small hands', () => {
    for (let seed = 0; seed < 100; seed++) {
      const hand = dealCards(1, 3, 10, seed).hands[0];
      const legal = new Set([...plays(hand, null, true)].map(cs => cs.sort((a, b) => a - b).join(',')));
      for (let mask = 1; mask < 1024; mask++) {
        const cards = hand.filter((_, i) => mask & 1 << i);
        assert.equal(legal.has(cards.sort((a, b) => a - b).join(',')), !!classifyMove(cards));
      }
    }
  });
  it('conserves deck and follow obligations across 500 shuffled deals', () => {
    for (let seed = 0; seed < 500; seed++) {
      for (const d of [1, 2]) {
        const {
            hands,
            kitty
          } = dealCards(d, d + 2, d === 1 ? 17 : 25, seed),
          all = hands.flat().concat(kitty);
        assert.equal(new Set(all).size, 54 * d);
        assert.equal(all.length, 54 * d);
        if (d === 2) {
          assert.equal(points(all), 200);
          const p = {
            level: seed % 13,
            trump: seed % 5 - 1
          };
          const lead = [3, 57, 4, 58];
          if (pattern(lead, p)) for (const hand of hands) assert.ok(follows(hand, fastFollow(hand, lead, p), lead, p));
        }
      }
    }
  });
  it('returns the final rob decision to the caller', () => {
    let state = createGame('doudizhu', 17, {
      ...defaults,
      rob: true
    });
    state = apply(state, 0, {
      type: 'bid',
      value: 1
    });
    state = apply(state, 1, {
      type: 'bid',
      value: 1
    });
    state = apply(state, 2, {
      type: 'pass'
    });
    assert.equal(state.pub.turn, 0);
    state = apply(state, 0, {
      type: 'bid',
      value: 1
    });
    assert.equal(state.pub.phase, 'play');
    assert.equal(state.pub.dealer, 0);
    assert.equal(state.pub.multiplier, 4);
    assert.equal(state.hands[0].length, 20);
  });
  it('includes public joker declarations and enforces counterdeclare settings', () => {
    let s = createGame('tractor', 9);
    s.hands = [[0], [52, 106], [53, 107], [13, 67]];
    s = apply(s, 0, {
      type: 'declare',
      cards: [0]
    });
    s = apply(s, 1, {
      type: 'declare',
      cards: [52, 106]
    });
    s = apply(s, 2, {
      type: 'declare',
      cards: [53, 107]
    });
    assert.equal(s.pub.trump, -1);
    assert.equal(s.pub.dealer, 2);
    assert.throws(() => apply(s, 3, {
      type: 'declare',
      cards: [13, 67]
    }));
    const frozen = createGame('tractor', 4, {
      ...defaults,
      overcall: false
    });
    frozen.hands = [[0], [13, 67], [], []];
    assert.throws(() => apply(apply(frozen, 0, {
      type: 'declare',
      cards: [0]
    }), 1, {
      type: 'declare',
      cards: [13, 67]
    }));
  });
  it('doubles spring, anti-spring and bomb according to configuration', () => {
    const setup = (spring: boolean, antiSpring: boolean, bombDouble: boolean) => {
      const s = createGame('doudizhu', 1, {
        ...defaults,
        spring,
        antiSpring,
        bombDouble
      });
      Object.assign(s.pub, {
        phase: 'play',
        bid: 2,
        dealer: 0
      });
      s.hands = [hand([1, 1, 1, 1]), [0], [52]];
      return s;
    };
    for (const enabled of [true, false]) {
      const s = setup(enabled, enabled, enabled);
      const end = apply(s, 0, {
        type: 'play',
        cards: s.hands[0]
      });
      assert.equal(end.pub.multiplier, enabled ? 4 : 1);
      s.pub.turn = 1;
      s.pub.history = [{
        seat: 0,
        cards: [8]
      }];
      assert.equal(apply(s, 1, {
        type: 'play',
        cards: [0]
      }).pub.multiplier, enabled ? 2 : 1);
    }
  });
  it('crosses ace only by earning a further level', () => {
    assert.equal(settle(80, 0, [12, 12], 80, 40).matchEnd, false);
    assert.equal(settle(120, 0, [12, 12], 80, 40).matchEnd, true);
  });
  it('moves partners opposite in every two-human assignment', () => {
    const o = {
      teams: ('choose' as const),
      partner: 1,
      humans: 2,
      rules: defaults,
      difficulty: ('strong' as const)
    };
    for (const partner of [1, 2, 3]) {
      const seats = arrange(4, {
        a: {
          slot: 0,
          nickname: 'A',
          ready: true,
          partner
        },
        b: {
          slot: 1,
          nickname: 'B',
          ready: true
        }
      }, o, rng(2));
      assert.equal(seats[2].uid === 'b', partner === 1);
    }
  });
}
