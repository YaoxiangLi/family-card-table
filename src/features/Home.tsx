import {lastRoom} from '../multiplayer/lastRoom';
import {playerCount} from '../games/common/types';
import { ArrowUpRight, UsersRound, KeyRound, ArrowRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useState } from 'react';
import type { Game } from '../games/common/types';
function Artwork({
  game
}: {
  game: Game;
}) {
  if(game==='xiangqi')return <div className="art chess-art" aria-hidden="true"><div className="felt-line"/><i>馬</i><i>帥</i></div>;
  const tractor = game === 'tractor';
  return <div className={'art ' + game} aria-hidden="true"><div className="felt-line" /><div className="fan">{(tractor ? ['K', 'K', 'A', 'A'] : ['J', 'Q', 'K']).map((r, i) => <div key={i} className={'illustration face f' + i}><small>{r}<em>{tractor ? '♦' : '♠'}</em></small><div className="engraving"><span>{tractor ? '♦' : '♠'}</span></div><small>{r}</small></div>)}</div><span className="art-suit">{tractor ? '♦' : '♠'}</span></div>;
}
export function JoinForm({
  join
}: {
  join: (c: string,watch?:boolean) => void;
}) {
  const {
      t
    } = useTranslation(),
    [code, setCode] = useState('');
  return <form className="join" onSubmit={e => {
    e.preventDefault();
    const button=(e.nativeEvent as SubmitEvent).submitter;
    join(code,button?.getAttribute('value')==='watch');
  }}><KeyRound /><strong>{t('join')}</strong><input aria-label={t('code')} placeholder={t('code')} required type="text" inputMode="numeric" enterKeyHint="go" autoComplete="off" pattern="([0-9]{4}|[0-9]{6}|[A-HJ-NP-Z2-9]{6})" value={code} onChange={e => setCode(e.target.value.normalize('NFKC').trim().toUpperCase())} maxLength={6} /><button aria-label={t('joinButton')}><ArrowRight size={20} /></button><button className="watch-link" type="submit" value="watch">{t('watch')}</button></form>;
}
export function Home({
  pick,
  join
}: {
  pick: (g: Game) => void;
  join: (c: string,watch?:boolean) => void;
}) {
  const {
    t
  } = useTranslation();
  const recent=lastRoom();
  return <main className="home"><header className="intro"><h1>{t('title')}</h1><p>{t('subtitle')}</p></header><div className="games">{(['doudizhu', 'tractor','xiangqi'] as const).map(g => <button className="game" key={g} onClick={() => pick(g)}><Artwork game={g} /><div className="game-body"><div className="row"><h2>{t(g)}</h2><small><UsersRound size={15} />{t('players', {
                n: playerCount(g)
              })}</small></div><p>{t(g==='xiangqi'?'chessDesc':g==='tractor'?'trDesc':'ddDesc')}</p><span className="entry">{t('start')} <ArrowUpRight size={17} /></span></div></button>)}</div><JoinForm join={join} />{recent&&<button className="soft" onClick={()=>join(recent)}>{t('returnSeat')} · {recent}</button>}</main>;
}
