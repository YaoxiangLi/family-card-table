import { useTranslation } from 'react-i18next';
import type { PublicState } from '../games/common/types';
import { winningSeat } from '../games/tractor/rules';
import { PlayingCard } from './PlayingCard';

export function TractorTrick({state,name}:{state:PublicState;name:(s:number)=>string}){
  const {t}=useTranslation();
  const previous=!state.trick.length && state.last.length>0;
  const plays=previous?state.last:state.trick;
  const winner=previous?winningSeat(plays,state):-1;
  return <section className="tractor-trick"><header><strong>{t('trick',{n:previous?state.tricks:state.tricks+1})}</strong>
    {previous&&<span>{t('trickWon',{name:name(winner)})}</span>}</header>
    <div className="trick-plays">{plays.map((play,i)=><div className="trick-play" key={play.seat}>
      <small>{name(play.seat)} {i===0&&t('leadSeat')}</small>
      <div>{play.cards.map(card=><PlayingCard key={card} id={card} mini/>)}</div>
    </div>)}</div></section>;
}
