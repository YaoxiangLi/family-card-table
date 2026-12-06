import { useTranslation } from 'react-i18next';
import type { PublicState } from '../games/common/types';
import { points,winningSeat } from '../games/tractor/rules';
import { PlayingCard } from './PlayingCard';

export function TractorTrick({state,name}:{state:PublicState;name:(s:number)=>string}){
  const {t}=useTranslation();
  const previous=!state.trick.length && state.last.length>0;
  const plays=previous?state.last:state.trick;
  const winner=state.last.length?(state.lastTrickWinner??winningSeat(state.last,state)):-1;
  return <section className="tractor-trick"><header><strong>{t('trick',{n:previous?state.tricks:state.tricks+1})}</strong>
    </header>
    {winner>=0&&<p className="last-trick-result">{t('trickResult',{n:state.tricks,name:name(winner),points:points(state.last.flatMap(play=>play.cards))})}</p>}
    <div className="trick-plays">{plays.map((play,i)=><div className={'trick-play'+(previous&&winner===play.seat?' took-trick':'')} key={play.seat}>
      <small>{name(play.seat)} {i===0&&t('leadSeat')}</small>
      <div>{play.cards.map(card=><PlayingCard key={card} id={card} mini/>)}</div>
    </div>)}</div></section>;
}
