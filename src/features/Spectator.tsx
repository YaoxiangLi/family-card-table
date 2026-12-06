import {useGameSounds} from '../audio/useGameSounds';
import {TractorTrick} from '../components/TractorTrick';
import {useTranslation} from 'react-i18next';
import {PlayingCard} from '../components/PlayingCard';
import {ChipBalance} from '../components/ChipBalance';
import {TurnBanner} from '../components/TurnBanner';
import {rankLabel,suitSymbol} from '../games/common/cards';
import {startingChips} from '../games/common/chips';
import type {Observation} from '../games/common/types';
import type {RoomView} from '../multiplayer/room';
import {ChessTable} from './ChessTable';

export function Spectator({room,leave}:{room:RoomView;leave:()=>void}){
  const {t}=useTranslation(),p=room.watched;
  useGameSounds(p,undefined,!room.connected);
  if(!p)return <main className="panel"><h1>{t('watch')}</h1><p>{t('watchWait')}</p><button className="soft" onClick={leave}>{t('back')}</button></main>;
  const seats=p.counts.map((_,i)=>room.names?.[i]??{nickname:t('seat',{n:i+1})});
  const name=(i:number)=>seats[i].nickname??t('ai',{n:seats[i].bot??i+1});
  const view:Observation={...p,seat:0,ownHand:[],knownKitty:[]};
  if(p.game==='xiangqi')return <ChessTable spectating o={view} seats={seats} send={()=>{}} leave={leave} paused={!room.connected} controlled={false} offset={room.offset}/>;
  return <main className="table watch-table" data-version={p.version}><header className="table-head"><button onClick={leave}>{t('back')}</button><strong>{t(p.game)}</strong><small>{t('round',{n:p.round})}</small></header>
    {p.phase==='finished'?<h2>{t('winner',{name:p.game==='tractor'?t(p.winner===p.dealer%2?'defenders':'attackers'):name(p.winner)})}</h2>:<TurnBanner spectating o={view} name={name(p.turn)} offset={room.offset}/>}
    {p.game==='tractor'&&<div className="stats"><span>{t('trump')} {suitSymbol[p.trump]??t('noTrump')}</span><span>{t('level')} {rankLabel[p.level]}</span><span>{t('score')} {p.points[1-p.dealer%2]}</span></div>}
    <div className="watch-seats">{seats.map((_,i)=><section className={'watch-seat '+(p.turn===i?'current':'')} key={i}><b>{name(i)}</b><ChipBalance owner={name(i)} balance={p.chips?.[i]??startingChips}/><small>{t('cardCount',{n:p.counts[i]})}</small></section>)}</div>
    {p.game==='tractor'&&(p.phase==='declare'||p.phase==='bury')&&p.lastDeclarationPass!==undefined&&<p role="status">{t('declinedTrump',{name:name(p.lastDeclarationPass)})}</p>}
    {p.game==='tractor'?(p.phase==='play'||p.phase==='finished')&&<TractorTrick state={p} name={name}/>:<section className="watch-plays"><h2>{t('played')}</h2>{(p.trick.length?p.trick:p.last).map((play,i)=><div key={i}><strong>{name(play.seat)}</strong><div>{play.cards.map(c=><PlayingCard mini id={c} key={c}/>)}</div></div>)}</section>}</main>;
}
