import {rememberRoom} from '../multiplayer/lastRoom';
import {Spectator} from './Spectator';
import {playerCount} from '../games/common/types';
import {roomError} from '../multiplayer/errors';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { QRCodeSVG } from 'qrcode.react';
import { Bot, UserRound } from 'lucide-react';
import { openRoom, invite, type RoomClient, type RoomView } from '../multiplayer/room';
import { rng } from '../games/common/cards';
import type { Game } from '../games/common/types';
import type { Seat } from './Table';
import { arrange } from '../multiplayer/teams';
import { Table } from './Table';
export function Room({
  watchOnly,expectedGame,
  code,
  nickname,
  leave
}: {
  watchOnly?:boolean;
  expectedGame?: Game;
  code: string;
  nickname: string;
  leave: () => void;
}) {
  const arrivalName = useRef(nickname).current;
  const {
      t
    } = useTranslation(),
    [view, set] = useState<RoomView>(),
    [err, fail] = useState(''),
    [copied, copy] = useState(false),
    client = useRef<RoomClient>();
  useEffect(() => {
    let active = true;
    openRoom(code, arrivalName, v => {
      if (active) set(v);
    }, e => {
      if (active) fail(e);
    }, expectedGame,watchOnly).then(c => {
      if (active) client.current = c;else c.close();
    }).catch(e => {
      if (active) fail(roomError(e));
    });
    return () => {
      active = false;
      client.current?.close();
    };
  }, [code, arrivalName, expectedGame,watchOnly]);
  function run(p: Promise<unknown> | undefined) {
    fail('');
    p?.catch(e => fail(roomError(e)));
  }
  const host = view?.meta.hostUid === view?.uid,
    me = view?.players[view.uid],
    o = view?.observation,
    board = view?.board,
    paused = !!view && (!view.connected || !view.presence[view.meta.hostUid]);
  const expiresAt=view?.meta.expiresAt;
  useEffect(()=>{if(me && expiresAt)rememberRoom(code,expiresAt);},[code,me,expiresAt]);
  const error = err && <p role="alert">{t(err)}</p>;
  async function copyInvite(){
    try {
      await navigator.clipboard.writeText(invite(code));
      copy(true);
    } catch {
      window.prompt(t('copy'),invite(code));
    }
  }
  const roomStrip=<div className="room-strip"><b>{t('code')} {code}</b><button className="soft" onClick={()=>void copyInvite()}>{t(copied?'copied':'copy')}</button>{view?.spectator&&<span>{t('watch')}</span>}</div>;
  if(view?.spectator)return <>{error}{roomStrip}<Spectator room={view} leave={leave}/></>;
  if (o && board && view) return <>{error}{roomStrip}<Table offset={view.offset} o={o} seats={board.seats} send={a => run(client.current?.send(a))} leave={leave} paused={paused} presence={view.presence} taken={view.taken} controlled={!!view.taken[view.uid]} next={host ? () => run(client.current?.next()) : undefined} />
 <div className="actions">{host && Object.keys(view.players).filter(id => id !== view.uid && (!view.presence[id] || view.taken[id])).map(id => <button className="soft" key={id} onClick={() => run(client.current?.takeover(id, !view.taken[id]))}>{view.players[id].nickname} · {t(view.taken[id] ? 'restore' : 'takeover')}</button>)}{view.taken[view.uid] && <button onClick={() => run(client.current?.takeover(view.uid, false))}>{t('restore')}</button>}</div></>;
  let conflict = false,
    teams: Seat[] = [];
  if (view?.meta.game === 'tractor') {
    try {
      teams = arrange(4, view.players, view.meta.options, rng(view.meta.createdAt));
    } catch {
      conflict = true;
    }
  }
  return <main className="panel"><button className="soft justify-self-start" onClick={leave}>← {t('back')}</button><h1>{t('room')}</h1>{error}
 {view && <><strong className="room-code">{code}</strong><p>{t('difficulty')} · {t(view.meta.options.difficulty)}</p><div className="qr"><QRCodeSVG value={invite(code)} size={116} /></div><button className="soft" onClick={() => void copyInvite()}>{t(copied ? 'copied' : 'copy')}</button>
 {Array.from({
        length: playerCount(view.meta.game)
      }, (_, slot) => {
        const p = Object.entries(view.players).find(([, v]) => v.slot === slot);
        return <div className="room-row" key={slot}>{p ? <UserRound /> : <Bot />}{p ? p[1].nickname : t('ai', {
            n: slot
          })}<small>{p ? t(!view.presence[p[0]] ? 'offline' : p[1].ready ? 'ready' : 'waiting') : null}</small></div>;
      })}
 {me && <label>{t('nickname')}<input key={me.nickname} maxLength={24} defaultValue={me.nickname} onBlur={e => {
          const name = e.target.value.trim();
          if (name && name !== me.nickname) run(client.current?.profile({
            nickname: name
          }));
        }} /></label>}
 {me && view.meta.options.teams === 'choose' && <label>{t('choosePrompt')}<select value={me.partner ?? -1} onChange={e => run(client.current?.profile({
          partner: +e.target.value
        }))}><option value="-1">{t('selected')}</option>{[0, 1, 2, 3].filter(s => me.slot !== s).map(s => <option key={s} value={s}>{t('seat', {
              n: s + 1
            })}</option>)}</select></label>}
 {!me && <p>{t('waitingHost')}</p>}{teams.length === 4 && <section><h2>{t('teamsPreview')}</h2>{[0, 1].map(i => <p key={i}>{[teams[i], teams[i + 2]].map(s => s.nickname || t('ai', {
            n: s.bot
          })).join(' ＋ ')}</p>)}</section>}
 {conflict && <p role="alert">{t('conflict')}</p>}{me && !host && <button className="primary" aria-pressed={me.ready} onClick={() => run(client.current?.profile({
        ready: !me.ready
      }))}>{t(me.ready ? 'cancel' : 'ready')}</button>}
 {me && host && <button className="primary" disabled={conflict || !Object.values(view.players).every(p => p.ready)} onClick={() => run(client.current?.start())}>{t('begin')}</button>}{paused && me && <p>{t('hostAway')}</p>}</>}</main>;
}
