import {useEffect,useRef,useState} from 'react';
import type {PublicState} from '../games/common/types';

// Animate phase transitions, never read the kitty or an opponent's hand.
export function CardFlight({state,seat}:{state:PublicState;seat:number}){
  const previous=useRef<PublicState>();
  const [flight,setFlight]=useState<{version:number;kind:'deal'|'bury'}>();
  useEffect(()=>{
    const last=previous.current;
    previous.current=state;
    if(last?.version===state.version)return;
    if((state.phase==='declare'||state.phase==='bid')&&(!last||last.phase==='finished'||last.round!==state.round)){
      if(!last && (state.declarations.length || state.bid || state.passes))return;
      setFlight({version:state.version,kind:'deal'});
    }else if(last?.phase==='bury'&&state.phase==='play'){
      setFlight({version:state.version,kind:'bury'});
    }
  },[state]);
  if(!flight)return null;
  return <div aria-hidden="true" key={flight.version} className={'card-flight '+flight.kind+' from-'+((state.dealer-seat+4)%4)} onAnimationEnd={e=>{
    if(e.target===e.currentTarget)setFlight(undefined);
  }}>{Array.from({length:8},(_,i)=><i key={i} style={{animationDelay:i*38+'ms'}}/>)}</div>;
}
