import {CardFlight} from '../components/CardFlight';
import {useGameSounds} from '../audio/useGameSounds';
import {AdvancedCardHints} from './chessHints';
import {TractorTrick} from '../components/TractorTrick';
import {TurnBanner} from '../components/TurnBanner';
import {ChessTable} from './ChessTable';
import {ChipBalance} from '../components/ChipBalance';
import {startingChips,chipChanges} from '../games/common/chips';
import { useContext, useEffect, useState } from 'react';
import { Bot, UserRound, LogOut, Lightbulb, ArrowUpDown } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { motion, useReducedMotion } from 'framer-motion';
import { Hand } from '../components/Hand';
import { PlayingCard } from '../components/PlayingCard';
import { face, power, rankLabel, suit, suitSymbol } from '../games/common/cards';
import { valid } from '../games';
import { height, lane, pattern } from '../games/tractor/rules';
import type { Action, Observation } from '../games/common/types';
import { think } from '../ai/worker';
export interface Seat {
  uid?: string;
  nickname?: string;
  bot?: number;
}
export function Table({
  o,
  seats,
  send,
  leave,
  next,
  paused = false,
  controlled = false,
  presence,
  offset=0,
  taken = {}
}: {
  o: Observation;
  seats: Seat[];
  send: (a: Action) => void;
  leave: () => void;
  next?: () => void;
  paused?: boolean;
  controlled?: boolean;
  presence?: Record<string, unknown>;
  offset?:number;
  taken?: Record<string, boolean>;
}) {
  const {
      t
    } = useTranslation(),
    [selected, pick] = useState<number[]>([]),
    [bySuit, sort] = useState(false),
    [hint, setHint] = useState(false),
    [suggestPass, setSuggestPass] = useState(false),
    [error, fail] = useState(false);
  const advancedHints=useContext(AdvancedCardHints);
  useGameSounds(o,o.seat,paused||controlled);
  const reduced = useReducedMotion(),
    tr = o.game === 'tractor',
    active = o.turn === o.seat && !paused && !controlled,
    finished = o.phase === 'finished';
  const name = (s: number) => s === o.seat ? t('you') : seats[s]?.nickname || t('ai', {
    n: seats[s]?.bot ?? s + 1
  });
  const identified=(s:number)=> s!==o.seat&&seats.filter(seat=>seat.nickname&&seat.nickname===seats[s]?.nickname).length>1 ? name(s)+' · '+t('seat',{n:s+1}) : name(s);
  const selectionScope = tr ? [o.round,o.phase,o.tricks,o.trick[0]?.cards.join(','),o.ownHand.join(',')].join('/') : o.version;
  useEffect(() => { pick([]); }, [selectionScope]);
  useEffect(() => {
    setHint(false);
    setSuggestPass(false);
    fail(false);
  }, [o.version]);
  useEffect(() => {
    if (hint && active) return think(o, advancedHints?'challenge':'normal', a => {
      setSuggestPass(a.type === 'pass');
      if ('cards' in a) pick(a.cards);else if (a.type === 'pass') pick([]);
      setHint(false);
    }, () => {
      fail(true);
      setHint(false);
    });
  }, [hint, active, o, advancedHints]);
  if(o.game==='xiangqi')return <ChessTable o={o} seats={seats} send={send} leave={leave} next={next} paused={paused} controlled={controlled} offset={offset}/>;
  const action: Action = {
    type: o.phase === 'bury' ? 'bury' : o.phase === 'declare' ? 'declare' : 'play',
    cards: selected
  };
  const lead=o.trick[0]?.cards;
  const leadLane=lead?.length?lane(lead[0],o):-1;
  const mustFollowLane=tr && o.phase==='play' && !!lead && o.ownHand.filter(c=>lane(c,o)===leadLane).length>=lead.length;
  const laneName=leadLane===4?t('trump'):t(['spades','hearts','diamonds','clubs'][leadLane]??'');
  const sorted = [...o.ownHand].sort((a, b) => (bySuit ? suit(a) - suit(b) : tr ? lane(b, o) - lane(a, o) : 0) || (tr ? height(b, o) - height(a, o) : power(b) - power(a)) || face(a)-face(b) || a - b);
  const changes=chipChanges(o);
  const chips=(seat:number)=><ChipBalance owner={name(seat)} balance={o.chips?.[seat]??startingChips} delta={changes[seat]}/>;
  const meta = (s: number) => tr ? s % 2 === o.seat % 2 ? t('partner') : t('opponent') : o.phase === 'bid' ? '' : t(s === o.dealer ? 'landlord' : 'farmer');
  return <main className={tr?"table card-table tractor-table":"table card-table"} data-version={o.version}><header className="table-head"><button aria-label={t('leave')} onClick={() => {
        if (confirm(t('confirmLeave'))) leave();
      }}><LogOut size={18} /></button><strong>{t(o.game)}</strong><small>{t('round', {
          n: o.round
        })}</small></header><div className="stats">{tr ? <><span>{t('trump')} {(o.phase==='declare'&&!o.strength)?t('undecided'):suitSymbol[o.trump] ?? t('noTrump')}</span><span>{t('level')} {rankLabel[o.level]}</span><span>{t('score')} {o.points[1 - o.dealer % 2]}</span></> : <span>{t('multiplier')} ×{o.multiplier * Math.max(1, o.bid)}</span>}<span>{t(o.phase)}</span></div>
 {!tr && o.bottom.length > 0 && <div className="contract-strip"><small>{t('kitty')}</small>{o.bottom.map(c => <PlayingCard id={c} key={c} mini />)}</div>}
 {tr && <div className="contract-strip"><small>{t('defenders')} · {rankLabel[o.levels[o.dealer % 2]]} · {o.points[o.dealer % 2]}</small><small>{t('attackers')} · {rankLabel[o.levels[1 - o.dealer % 2]]} · {o.points[1 - o.dealer % 2]}</small></div>}
 <section className={'arena seats' + seats.length}><CardFlight state={o} seat={o.seat}/>{seats.map((s, i) => {
        if (i === o.seat) return null;
        const rel = (i - o.seat + seats.length) % seats.length;
        return <div key={i} className={'seat pos' + rel + (o.turn === i && !finished ? ' current' : '')}>{s.uid && !taken[s.uid] ? <UserRound /> : <Bot />}<strong>{name(i)}</strong>{chips(i)}<small>{s.uid && presence && !presence[s.uid] ? t('offline') : meta(i)}</small><span className="back-count">▧ {o.counts[i]}</span></div>;
      })}
 {tr && <div className="home-seat"><UserRound size={15}/><strong>{t('you')}</strong>{chips(o.seat)}</div>}
 {tr ? (o.phase==='play'||finished) ? <TractorTrick state={o} name={identified}/> :
 <div className="contract-center"><strong>{t(o.phase)}</strong>{o.lastDeclarationPass!==undefined&&<small role="status">{t('declinedTrump',{name:identified(o.lastDeclarationPass)})}</small>}{o.phase==='declare' ? o.declarations.slice(-1).map(d=><div key={d.seat}><small>{name(d.seat)}</small>{d.cards.map(c=><PlayingCard key={c} id={c} mini/>)}</div>) : <small>{t('dealer')} · {name(o.dealer)}</small>}</div>
 : <div className="center">{(o.trick.length>0||o.last.length>0)&&<small>{t('played')}</small>}{(o.trick.length ? o.trick : o.last).map((p, i) => <motion.div className="played" key={p.cards.join(',') + i} initial={reduced ? false : {
          opacity: .5,
          y: 4
        }} animate={{
          opacity: 1,
          y: 0
        }}><span>{name(p.seat)}</span><div>{p.cards.map(c => <PlayingCard id={c} key={c} mini />)}</div></motion.div>)}</div>}</section>
 <section className="controls">{!tr&&<div className="my-chips"><span>{t('yourChips')}</span>{chips(o.seat)}</div>}{finished?<div className="row"><strong>{t('winner',{name:tr?t(o.winner===o.dealer%2?'defenders':'attackers'):t(o.winner===o.dealer?'landlord':'farmer')})}</strong></div>:<TurnBanner o={o} name={name(o.turn)} paused={paused} controlled={controlled} offset={offset}/>}
 {finished ? <><p>{t('kitty')} {o.bottom.map(c => <PlayingCard key={c} id={c} mini />)}</p><strong>{tr ? o.matchEnd ? t('matchEnd') : '+' + o.score[o.winner] : o.score[o.seat]}</strong>{next && <button className="primary" onClick={next}>{t('next')}</button>}</> : <>
  {tr&&<div className="hand-caption"><strong>{t('handCount',{n:sorted.length})}</strong>{lead&&<span>{t('followShape',{lane:laneName,n:lead.length,shape:t('shape'+pattern(lead,o))})}</span>}</div>}
 <Hand unavailable={mustFollowLane?c=>lane(c,o)!==leadLane:undefined} markTrump={tr?c=>lane(c,o)===4?t('trumpShort'):undefined:undefined} cards={sorted} selected={selected} onChange={cards => {
   setHint(false);
   setSuggestPass(false);
   pick(cards);
 }} />
 <small role="status">{suggestPass ? t('suggestPass') : o.phase === 'bury' && active ? t('needBury', {
            n: Math.max(0, 8 - selected.length)
          }) : t('selection', {
            n: selected.length
          })}</small><div className="actions">
 {o.phase === 'bid' ? (o.rules.rob ? [1] : [1, 2, 3]).map(value => <button className="primary" key={value} disabled={!active || !valid(o, {
            type: 'bid',
            value
          })} onClick={() => send({
            type: 'bid',
            value
          })}>{o.rules.rob ? t(o.firstCaller < 0 ? 'call' : 'rob') : t('bidValue', {
              n: value
            })}</button>) : <button className="primary" disabled={!active || !valid(o, action)} onClick={() => send(action)}>{t(o.phase)}</button>}
 {valid(o, {
            type: 'pass'
          }) && <button className="soft" disabled={!active} onClick={() => send({
            type: 'pass'
          })}>{t('pass')}</button>}
 {o.phase !== 'bid' && <button className="soft" disabled={!active || hint} onClick={() => {fail(false);setHint(true);}}><Lightbulb size={16} />{t('hint')}</button>}<button className="soft" onClick={() => sort(!bySuit)}><ArrowUpDown size={16} />{t('sort')}</button></div>{error && <p role="alert">{t('errMove')}</p>}</>}</section></main>;
}
