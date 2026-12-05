import { createGame, apply, valid } from '../src/games';
import { basic, chooseAction } from '../src/ai/policy';
import { getPlayerObservation, type Game } from '../src/games/common/types';
import { rng } from '../src/games/common/cards';
import { randomAction } from '../src/ai/baseline';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
async function main() {
  const archive = process.argv[4];
  const previous: typeof chooseAction | undefined = archive ? (await import(pathToFileURL(resolve(archive)).href)).chooseAction : undefined;
  if (archive && typeof previous !== 'function') throw Error('Archived policy must export chooseAction');
  const game = (process.argv[2] as Game);
  if (!['doudizhu', 'tractor'].includes(game)) throw Error('Expected doudizhu or tractor');
  const rounds = Number(process.argv[3] ?? 12);
  for (const opponent of previous ? ['random', 'basic', 'previous'] : ['random', 'basic']) {
    const rows = [];
    for (let i = 0; i < rounds; i++) {
      const seed = 417 + i,
        random = rng(seed),
        seat = i % (game === 'tractor' ? 4 : 3);
      let state = createGame(game, seed),
        elapsed = 0,
        decisions = 0,
        illegal = 0;
      for (let n = 0; state.pub.phase !== 'finished'; n++) {
        if (n > 2000) throw Error('Non-terminating game');
        const o = getPlayerObservation(state, state.pub.turn),
          me = o.seat === seat || game === 'tractor' && o.seat % 2 === seat % 2;
        const before = performance.now();
        const a = me ? chooseAction(o, 'strong', Infinity, seed + n, 4) : opponent === 'previous' ? previous!(o, 'strong', Infinity, seed + n, 4) : opponent === 'basic' ? basic(o, random) : randomAction(o, random);
        if (me) {
          decisions++;
          elapsed += performance.now() - before;
        }
        if (!valid(o, a)) {
          illegal++;
          throw Error('Illegal move at seed ' + seed);
        }
        state = apply(state, o.seat, a);
      }
      const p = state.pub,
        tractor = game === 'tractor';
      rows.push({
        seed,
        role: tractor ? seat % 2 === p.dealer % 2 ? 'defender' : 'attacker' : seat === p.dealer ? 'landlord' : 'farmer',
        win: tractor ? p.winner === seat % 2 : p.winner === p.dealer === (seat === p.dealer),
        score: tractor ? p.points[seat % 2] : p.score[seat],
        advance: tractor ? p.score[seat % 2] : 0,
        decisions,
        elapsed,
        illegal
      });
    }
    console.log(JSON.stringify({
      game,
      opponent,
      rounds,
      wins: rows.filter(r => r.win).length,
      meanScore: rows.reduce((s, r) => s + r.score, 0) / rounds,
      meanAdvance: rows.reduce((s, r) => s + r.advance, 0) / rounds,
      rows
    }));
  }
}
void main().catch(e => {
  console.error(e);
  process.exitCode = 1;
});
