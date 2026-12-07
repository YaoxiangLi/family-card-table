import {useEffect,useRef} from 'react';
import type {PublicState} from '../games/common/types';
import {playSound,setAtTable} from './tableAudio';

export function useGameSounds(p:PublicState|undefined,seat?:number,paused=false){
  const active=!!p&&!paused;
  useEffect(()=>{setAtTable(active);return ()=>setAtTable(false);},[active]);
  const previous=useRef<PublicState>();
  useEffect(()=>{
    if(!p)return;
    const last=previous.current;
    previous.current=p;
    if(paused||last?.version===p.version)return;
    if(!last){
      if(p.version===0)playSound('deal');
      return;
    }
    if(p.phase==='finished'){playSound('finish');return;}
    if(p.round!==last.round || last.phase==='finished'){playSound('deal');return;}
    if(p.game==='xiangqi')playSound('piece');
    else playSound(p.history.length!==last.history.length||p.phase!==last.phase||p.strength!==last.strength||p.bid!==last.bid?'play':'pass');
    if(p.turn===seat && last.turn!==seat)playSound('turn',.10);
  },[p,seat,paused]);
}
