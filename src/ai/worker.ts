import {wizard} from './wizard';
import { type Action, type Difficulty, type Observation, type State, getPlayerObservation } from '../games/common/types';
export function thinkBot(state: State, difficulty: Difficulty, done: (a: Action) => void, onError: () => void) {
  const o = getPlayerObservation(state, state.pub.turn);
  const delay=o.game!=='tractor'?0:o.phase==='declare'||o.phase==='bury'?1100:o.phase==='play'&&!o.trick.length?1200:0;
  let timer: ReturnType<typeof setTimeout>|undefined;
  const started=performance.now();
  const finish=(action:Action)=>{
    const remaining=delay-(performance.now()-started);
    if(remaining>0)timer=setTimeout(()=>done(action),remaining);
    else done(action);
  };
  const stop=start(o, difficulty, finish, onError, difficulty === 'challenge' ? state : undefined);
  return ()=>{clearTimeout(timer);stop();};
}
export function think(o: Observation, difficulty: Difficulty, done: (a: Action) => void, onError: () => void) {
  return start(o,difficulty,done,onError);
}
function start(o: Observation, difficulty: Difficulty, done: (a: Action) => void, onError: () => void, state?: State) {
  if(o.game==='xiangqi' && o.chess && difficulty==='challenge'){
    const mobile=navigator.hardwareConcurrency<=4;
    const ms=state ? (mobile?2400:3600) : (mobile?4000:6000);
    return wizard(o,ms,done,()=>nativeWorker(o,difficulty,done,onError));
  }
  return nativeWorker(o,difficulty,done,onError,state);
}
function nativeWorker(o: Observation, difficulty: Difficulty, done: (a: Action) => void, onError: () => void, state?:State) {
  const worker = new Worker(new URL('../workers/agent.worker.ts', import.meta.url), {
    type: 'module'
  });
  const scale = navigator.hardwareConcurrency <= 4 ? .55 : 1,
    ms = (o.game==='xiangqi'?{normal:180,strong:800,challenge:1800}[difficulty]:difficulty === 'challenge' ? (state?280:1000) : 100) * scale;
  let timer: ReturnType<typeof setTimeout> | undefined,
    closed = false,
    best: Action | undefined;
  function cancel() {
    closed = true;
    clearTimeout(timer);
    worker.terminate();
  }
  function finish() {
    if (closed) return;
    cancel();
    if (best) done(best);else onError();
  }
  worker.onmessage = ({
    data
  }: {
    data: {
      done: boolean;
      action: Action;
    };
  }) => {
    if (closed) return;
    best = data.action;
    if (data.done) finish();else if (!timer) timer = setTimeout(finish, ms + 12);
  };
  worker.onerror = finish;
  worker.postMessage({
    o,
    difficulty,
    state,
    ms
  });
  return cancel;
}
