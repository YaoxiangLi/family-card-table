import {useEffect,useState} from 'react';
import {Timer} from 'lucide-react';
import {useTranslation} from 'react-i18next';
import type {Observation} from '../games/common/types';

import {secondsLeft} from '../games/common/clock';
export function TurnBanner({o,name,paused=false,controlled=false,offset=0,spectating=false}:{spectating?:boolean;o:Observation;name:string;paused?:boolean;controlled?:boolean;offset?:number}){
  const {t}=useTranslation();
  const [now,setNow]=useState(Date.now);
  useEffect(()=>{
    setNow(Date.now());
    if(paused)return;
    const tick=window.setInterval(()=>setNow(Date.now()),250);
    return ()=>window.clearInterval(tick);
  },[o.version,paused]);
  const remaining=o.deadline===undefined?null:secondsLeft(o.deadline,now+offset);
  const mine=!spectating&&o.turn===o.seat&&!controlled;
  const phase=o.game==='xiangqi'?'chessMove':o.phase;
  return <div className={'turn-banner row '+(mine?'my-turn ':'')+(remaining!==null&&remaining<=5?'urgent':'')}>
    <strong aria-live="polite">{paused?t('hostAway'):controlled&&o.turn===o.seat?t('controlAway'):t('turn',{name})+' · '+t(phase)}</strong>
    {!paused&&remaining!==null&&<span className="turn-clock" role="timer" aria-label={t('secondsLeft',{n:remaining})}><Timer size={19}/>{remaining}<small>{t('seconds')}</small></span>}
  </div>;
}
