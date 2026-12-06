import {moves,type ChessMove} from '../games/xiangqi/rules';
import type {Observation} from '../games/common/types';

// The engine only receives the public board. Its suggestion still goes through our rules.
export function wizard(o:Observation,ms:number,done:(move:ChessMove)=>void,fallback:()=>()=>void){
  const c=o.chess!;
  const legal=moves(c.board,o.turn);
  let engine:Worker|undefined,latest:ChessMove|undefined,backup:(()=>void)|undefined;
  let stopped=false, timer:ReturnType<typeof setTimeout>;
  function finish(){
    if(stopped)return;
    clearTimeout(timer);engine?.terminate();engine=undefined;
    if(latest){stopped=true;done(latest);}
    else if(!backup)backup=fallback();
  }
  try{
    engine=new Worker(import.meta.env.BASE_URL+'engines/xqwlight/worker.js');
    engine.onmessage=({data})=>{
      if(stopped||!engine)return;
      const action=legal.find(m=>m.from===data.action?.from&&m.to===data.action?.to);
      if(action)latest=action;
      if(data.done)finish();
    };
    engine.onerror=finish;
    timer=setTimeout(finish,ms+1250);
    engine.postMessage({board:c.board,turn:o.turn,ms});
  }catch{finish();}
  return ()=>{stopped=true;clearTimeout(timer);engine?.terminate();backup?.();};
}
