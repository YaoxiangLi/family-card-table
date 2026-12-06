import {roomError} from './errors';
import {validRoomCode,newRoomCode} from './codes';
import {TURN_MS} from '../games/common/clock';
import {playerCount} from '../games/common/types';
import { ref, set, get, onValue, onChildAdded, onDisconnect, push, remove, serverTimestamp, update } from 'firebase/database';
import { identity } from './firebase';
import { arrange, type Players, type Player } from './teams';
import { rng } from '../games/common/cards';
import { createGame, apply, next } from '../games';
import { getPlayerObservation, type Action, type Game, type State, type PublicState, type Observation } from '../games/common/types';
import type { Options } from '../features/Setup';
import type { Seat } from '../features/Table';
import { thinkBot } from '../ai/worker';
export interface Meta {
  practice?: true;
  hostUid: string;
  game: Game;
  status: 'waiting' | 'playing';
  expiresAt: number;
  createdAt: number;
  options: Options;
}
interface Authority {
  state: State;
  seats: Seat[];
}
interface Board {
  version: number;
  seats: Seat[];
  public: string;
}
export interface RoomView {
  offset:number;
  spectator:boolean;
  watched?:PublicState;
  names?:Seat[];
  code: string;
  uid: string;
  meta: Meta;
  players: Players;
  presence: Record<string, unknown>;
  board?: Board;
  observation?: Observation;
  connected: boolean;
  taken: Record<string, boolean>;
}
interface Request {
  requestId: string;
  playerUid: string;
  seatIndex: number;
  expectedStateVersion: number;
  actionType: Action['type'];
  payload: string;
  clientTimestamp: number;
}
const randomSeed = () => crypto.getRandomValues(new Uint32Array(1))[0];
export function invite(code: string) {
  const u = new URL(location.href);
  u.search = '';
  u.hash = '';
  u.searchParams.set('room', code);
  return u.href;
}
export async function createRoom(game: Game, options: Options, nickname: string, practice=false) {
  const {
    db,
    uid
  } = await identity();
  const offset=Number((await get(ref(db,'/.info/serverTimeOffset'))).val())||0;
  for (let attempt = 0; attempt < 24; attempt++) {
    const code = newRoomCode();
    const root = ref(db, 'rooms/' + code),
      now = Date.now()+offset;
    const existing = (await get(ref(db, 'rooms/' + code + '/meta'))).val() as Meta | null;
    if (existing) {
      if (existing.expiresAt > now) continue;
      try { await remove(root); } catch { continue; }
    }
    const meta: Meta = {
      ...(practice ? {practice:true as const} : {}),
      hostUid: uid,
      game,
      status: 'waiting',
      options,
      createdAt: now,
      expiresAt: now + 86400000
    };
    const player: Player = {
      slot: 0,
      nickname,
      ready: true
    };
    if (game === 'tractor' && options.teams === 'choose') player.partner = options.partner;
    try { await update(root, {
      meta,
      epoch: 1,
      'slots/0': uid,
      ['players/' + uid]: player
    });
    } catch(error){
      if((await get(ref(db,'rooms/'+code+'/meta'))).exists())continue;
      throw error;
    }
    return code;
  }
  throw Error('failed');
}
export async function openRoom(code: string, nickname: string, notify: (view: RoomView) => void, fail: (id: string) => void, expectedGame?: Game, watchOnly=false) {
  if (!validRoomCode(code)) throw Error('roomMissing');
  const {
      db,
      uid
    } = await identity(),
    base = 'rooms/' + code + '/',
    r = (p: string) => ref(db, base + p);
  const meta = ((await get(r('meta'))).val() as Meta | null);
  if (!meta) throw Error('roomMissing');
  if (expectedGame && expectedGame !== meta.game) throw Error('wrongGame');
  const offset=Number((await get(ref(db,'/.info/serverTimeOffset'))).val())||0;
  if (meta.expiresAt <= Date.now()+offset) {
    if (uid === meta.hostUid) await remove(ref(db, 'rooms/' + code));
    throw Error('roomExpired');
  }
  const host = meta.hostUid === uid;
  const existing = !meta.practice && (await get(r('players/' + uid))).exists();
  let spectate=!!meta.practice||!existing&&(watchOnly||meta.status==='playing');
  if (!existing&&!spectate&&!(await get(r('joins/'+uid))).exists()) {
    try{await set(r('joins/'+uid),nickname);}
    catch(e){if((await get(r('meta/status'))).val()==='playing')spectate=true;else throw e;}
  }
  const room: RoomView = {
    offset:0,spectator:false,
    code,
    uid,
    meta,
    players: {},
    presence: {},
    connected: false,
    taken: {}
  };
  let closed = false,
    member = false,
    authority: Authority | undefined,
    connection: ReturnType<typeof ref> | undefined,
    serial = Promise.resolve(),
    stopAI: (() => void) | undefined,
    job = '',
    presenceEpoch = 0;
  const awayTimers=new Map<string,ReturnType<typeof setTimeout>>();
  let havePresence=false,haveCoverage=false;
  function clearAwayTimers(){
    for(const timer of awayTimers.values())clearTimeout(timer);
    awayTimers.clear();
  }
  function coverAbsentPlayers(){
    if(!host || !room.connected || !havePresence || !haveCoverage || !authority || authority.state.pub.phase==='finished'){
      clearAwayTimers();
      return;
    }
    for(const seat of authority.seats){
      const who=seat.uid;
      if(!who || who===uid)continue;
      if(room.presence[who] || room.taken[who]){
        clearTimeout(awayTimers.get(who));
        awayTimers.delete(who);
      }else if(!awayTimers.has(who)){
        awayTimers.set(who,setTimeout(()=>queue(async()=>{
          awayTimers.delete(who);
          if(!room.connected || room.presence[who] || room.taken[who] || authority?.state.pub.phase==='finished')return;
          if((await get(r('presence/'+who))).exists())return;
          try{await set(r('taken/'+who),true);}
          catch(error){if(!(await get(r('presence/'+who))).exists())throw error;}
        }),8000));
      }
    }
  }
  const stops: Array<() => void> = [];
  const emit = () => {
    if (!closed) notify({
      ...room
    });
  };
  const queue = (task: () => Promise<void>) => {
    serial = serial.then(async () => {
      if (!closed) await task();
    }).catch(() => {
      if (!closed) fail('failed');
    });
  };
  function watch(path: string, fn: (v: unknown) => void) {
    stops.push(onValue(r(path), snap => {
      if (!closed) {
        fn(snap.val());
        emit();
        schedule();
      }
    }, () => {
      if (!closed) fail('failed');
    }));
  }
  function listenMembers() {
    if (member || closed) return;
    member = true;
    watch('players', v => {
      room.players = ((v ?? {}) as Players);
    });
    watch('meta', v => {
      if (v) room.meta = (v as Meta);
    });
    watch('presence', v => {
      havePresence=true;
      room.presence = ((v ?? {}) as RoomView['presence']);
    });
    watch('taken', v => {
      haveCoverage=true;
      room.taken = ((v ?? {}) as RoomView['taken']);
    });
    watch('board', v => {
      room.board = (v as Board | undefined);
    });
    watch('views/' + uid, v => {
      room.observation = v ? JSON.parse(String(v)) : undefined;
    });
    stops.push(onValue(ref(db, '/.info/connected'), async snap => {
      const epoch = ++presenceEpoch;
      room.connected = snap.val() === true;
      emit();
      schedule();
      if (!room.connected || closed) return;
      const c = push(r('presence/' + uid));
      connection = c;
      try {
        await onDisconnect(c).remove();
        if (!closed && epoch === presenceEpoch) await update(ref(db,'rooms/'+code),{
          ['presence/'+uid+'/'+c.key]:serverTimestamp(),
          ['taken/'+uid]:null
        });
      } catch {
        if (!closed) fail('failed');
      }
    }));
    if (host) {
      watch('hostState', v => {
        authority = v ? JSON.parse(String(v)) : undefined;
      });
      stops.push(onChildAdded(r('joins'), snap => queue(async () => {
        const who = snap.key!;
        const epoch = Number((await get(r('epoch'))).val());
        const players = ((await get(r('players'))).val() as Players);
        if (players[who] || Object.keys(players).length >= meta!.options.humans || room.meta.status !== 'waiting') {
          await remove(snap.ref);
          return;
        }
        const used = new Set(Object.values(players).map(p => p.slot));
        const slot = [0, 1, 2, 3].find(n => !used.has(n))!;
        await update(ref(db, 'rooms/' + code), {
          epoch: epoch + 1,
          ['slots/' + slot]: who,
          ['players/' + who]: {
            nickname: snap.val(),
            slot,
            ready: false
          },
          ['joins/' + who]: null
        });
      })));
      stops.push(onChildAdded(r('requests'), snap => queue(async () => {
        const req = (snap.val() as Request);
        const saved = (await get(r('hostState'))).val();
        const a: Authority | undefined = saved ? JSON.parse(saved) : undefined;
        if (!a) return;
        if (req.requestId !== snap.key || a.state.pub.version !== req.expectedStateVersion || a.seats[req.seatIndex]?.uid !== req.playerUid || room.taken[req.playerUid]) {
          await remove(snap.ref);
          return;
        }
        let state: State;
        try {
          const action = (JSON.parse(req.payload) as Action);
          if (action.type !== req.actionType) throw Error();
          state = apply(a.state, req.seatIndex, action);
        } catch {
          await remove(snap.ref);
          return;
        }
        await publish({
          state,
          seats: a.seats
        }, {
          ['requests/' + req.requestId]: null,
          ['processed/' + req.requestId]: state.pub.version
        });
      })));
    }
  }
  async function publish(a: Authority, extra: Record<string, unknown> = {}) {
    const p = a.state.pub;
    p.deadline=Date.now()+room.offset+TURN_MS;
    const patch: Record<string, unknown> = {
      hostState: JSON.stringify(a),
      board: {
        version: p.version,
        seats: a.seats,
        names:a.seats.map(s=>s.uid?{nickname:s.nickname}:{bot:s.bot}),
        public: JSON.stringify(p)
      },
      ...extra
    };
    a.seats.forEach((s, i) => {
      if (s.uid) patch['views/' + s.uid] = JSON.stringify(getPlayerObservation(a.state, i));
    });
    await update(ref(db, 'rooms/' + code), patch);
  }
  function schedule() {
    if (!host || closed) return;
    coverAbsentPlayers();
    if (!authority) return;
    const {
        state,
        seats
      } = authority,
      player = seats[state.pub.turn];
    const auto = !player.uid || (havePresence && room.taken[player.uid] && !room.presence[player.uid]);
    const key = room.connected && auto && state.pub.phase !== 'finished' ? String(state.pub.version) : '';
    if (key === job) return;
    stopAI?.();
    job = key;
    if (!key) return;
    stopAI = thinkBot(state, meta!.options.difficulty, action => queue(async () => {
      if (authority?.state.pub.version !== state.pub.version || !room.connected || job !== key) return;
      const who=player.uid;
      if(who && (!room.taken[who] || room.presence[who]))return;
      try{
        await publish({seats,state:apply(state,state.pub.turn,action)},who?{['taken/'+who]:true}:{});
      }catch(error){
        if(!who || !(await get(r('presence/'+who))).exists())throw error;
      }
    }), () => fail('errMove'));
  }
  stops.push(onValue(ref(db,'/.info/serverTimeOffset'),snap=>{room.offset=Number(snap.val())||0;emit();}));
  function observe(){
    if(closed||member||room.spectator)return;
    room.spectator=true;
    if(meta?.practice){
      watch('broadcast',value=>{
        const data=value as {public:string;names:Seat[]}|null;
        room.watched=data?JSON.parse(data.public):undefined;
        room.names=data?.names;
      });
    }else{
    watch('board/public',v=>{room.watched=v?JSON.parse(String(v)):undefined;});
    watch('board/names',v=>{room.names=(v??[]) as Seat[];});
    }
    watch('meta',v=>{if(v)room.meta=v as Meta;});
    stops.push(onValue(ref(db,'/.info/connected'),s=>{room.connected=s.val()===true;emit();}));
    emit();
  }
  if (existing) listenMembers();else if(spectate)observe();else {
    stops.push(onValue(r('players/' + uid), snap => {
      if (snap.exists()) listenMembers();
    }));
    stops.push(onValue(r('joins/' + uid), async snap => {
      if (!snap.exists() && !member && !closed && !(await get(r('players/' + uid))).exists()) observe();
    }));
  }
  emit();
  return {
    profile: (patch: Partial<Pick<Player, 'nickname' | 'ready' | 'partner'>>) => update(r('players/' + uid), patch),
    start: async () => {
      if (!host || room.meta.status !== 'waiting') throw Error('failed');
      const epoch = Number((await get(r('epoch'))).val());
      const players = ((await get(r('players'))).val() as Players);
      if (!Object.values(players).every(p => p.ready)) throw Error('blink');
      const seats = arrange(playerCount(meta.game), players, meta.options, rng(meta.createdAt));
      await publish({
        seats,
        state: createGame(meta.game, randomSeed(), meta.options.rules)
      }, {
        'meta/status': 'playing',
        epoch: epoch + 1
      });
    },
    send: async (action: Action) => {
      const o = room.observation;
      if (!o || !room.connected) throw Error('failed');
      const id = crypto.randomUUID();
      const request: Request = {
        requestId: id,
        playerUid: uid,
        seatIndex: o.seat,
        expectedStateVersion: o.version,
        actionType: action.type,
        payload: JSON.stringify(action),
        clientTimestamp: Date.now()
      };
      try{await set(r('requests/' + id), request);}
      catch(error){
        if(roomError(error)==='databaseDenied'){
          const version=(await get(r('board/version'))).val();
          if(version!==request.expectedStateVersion)throw Error('moveExpired');
        }
        throw error;
      }
    },
    next: async () => {
      if (!host || !authority) throw Error('failed');
      await publish({
        ...authority,
        state: next(authority.state)
      });
    },
    takeover: (who: string, enabled: boolean) => set(r('taken/' + who), enabled || null),
    close: () => {
      closed = true;
      clearAwayTimers();
      presenceEpoch++;
      stops.forEach(f => f());
      stopAI?.();
      if (connection) void remove(connection).catch(() => {});
    }
  };
}
export type RoomClient = Awaited<ReturnType<typeof openRoom>>;
