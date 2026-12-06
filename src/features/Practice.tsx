import {PracticeBroadcast} from './PracticeBroadcast';
import {TURN_MS} from '../games/common/clock';
import {practiceChips} from './practiceChips';
import {chipChanges} from '../games/common/chips';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { createGame, apply, next } from '../games';
import { getPlayerObservation, type Game, type Action, type Difficulty, type Rules, type Observation } from '../games/common/types';
import { Table, type Seat } from './Table';
import { thinkBot } from '../ai/worker';
// Authority lives outside React; components only receive one observation.
function practice(game: Game, rules: Rules, seats:Seat[]) {
  let state = createGame(game, crypto.getRandomValues(new Uint32Array(1))[0], rules);
  state.pub.deadline=Date.now()+TURN_MS;
  let cache: ReturnType<typeof practiceChips> | undefined;
  try { cache=practiceChips(game,seats,localStorage); state.pub.chips=cache.balances(); } catch { cache=undefined; }
  return {
    publicView: () => state.pub,
    bot: (difficulty: Difficulty, done: (a: Action)=>void, fail: ()=>void)=>thinkBot(state,difficulty,done,fail),
    view: (seat: number) => getPlayerObservation(state, seat),
    move: (seat: number, a: Action) => {
      state = apply(state, seat, a);
      state.pub.deadline=Date.now()+TURN_MS;
      if (state.pub.phase==='finished' && cache) {
        try { state.pub.chips=cache.settle(chipChanges(state.pub)); } catch { cache=undefined; }
      }
    },
    again: () => {
      state = next(state);
      state.pub.deadline=Date.now()+TURN_MS;
    }
  };
}
export function Practice({
  game,
  rules,
  difficulty,
  leave,
  seats
}: {
  game: Game;
  rules: Rules;
  difficulty: Difficulty;
  leave: () => void;
  seats: Seat[];
}) {
  const model = useRef<ReturnType<typeof practice>>();
  if (!model.current) model.current = practice(game, rules,seats);
  const client = model.current,
    [o, set] = useState<Observation>(() => client.view(0)),
    [error, fail] = useState(false),
    {
      t
    } = useTranslation();
  function move(seat: number, a: Action) {
    client.move(seat, a);
    set(client.view(0));
  }
  useEffect(() => {
    if (o.turn === 0 || o.phase === 'finished') return;
    let stop: (() => void) | undefined;
    const timer = setTimeout(() => {
      stop = client.bot(difficulty, a => move(o.turn, a), () => fail(true));
    }, 180);
    return () => {
      clearTimeout(timer);
      stop?.();
    };
  }, [o, client, difficulty]);
  return <><PracticeBroadcast state={client.publicView()} seats={seats} difficulty={difficulty}/>{error && <p role="alert">{t('errMove')}</p>}<Table o={o} seats={seats} send={a => move(0, a)} leave={leave} next={() => {
      client.again();
      set(client.view(0));
    }} /></>;
}
