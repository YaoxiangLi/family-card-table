import {startLoungeMusic} from './loungeMusic';
type Cue = 'deal'|'select'|'release'|'play'|'piece'|'turn'|'finish'|'pass';

// Frequencies, onset and duration in seconds. Short envelopes avoid clicks.
const cues:Record<Cue,Array<[number,number,number]>>={
  deal:[[420,0,.05],[510,.06,.05],[610,.12,.07]],
  select:[[720,0,.055]], release:[[470,0,.045]],
  play:[[320,0,.055],[220,.03,.075]], piece:[[480,0,.035],[210,.015,.07]],
  turn:[[554,0,.09],[740,.11,.12]], finish:[[440,0,.11],[554,.10,.11],[659,.20,.18]],
  pass:[[330,0,.07]]
};
const key='table.sound';
export function soundEnabled(){
  try{return localStorage.getItem(key)!=='off';}catch{return true;}
}
let enabled=soundEnabled(),context:AudioContext|undefined,master:GainNode|undefined;
export function musicEnabled(){
  try{return localStorage.getItem('table.music')==='on';}catch{return false;}
}
let music=musicEnabled(),atTable=false,stopMusic:(()=>void)|undefined;
function syncMusic(){
  if(music&&atTable&&!document.hidden&&context?.state==='running'){
    stopMusic??=startLoungeMusic(context);
  }else{stopMusic?.();stopMusic=undefined;}
}
export function setMusicEnabled(value:boolean){
  music=value;
  try{localStorage.setItem('table.music',value?'on':'off');}catch{/* Session preference remains active. */}
  if(value)unlock();
  syncMusic();
}
export function setAtTable(value:boolean){atTable=value;syncMusic();}
function unlock(){
  if(!enabled&&!music)return;
  try{
    const Engine=window.AudioContext??(window as Window & {webkitAudioContext?:typeof AudioContext}).webkitAudioContext;
    if(!Engine)return;
    if(!context){
      context=new Engine();
      context.onstatechange=syncMusic;
      master=context.createGain();master.gain.value=.14;master.connect(context.destination);
    }
    if(context.state!=='running')void context.resume().catch(()=>{});
  }catch{ /* Gameplay remains available when the device has no audio output. */ }
}
export function listenForAudioGesture(){
  const events=['pointerup','touchend','keydown','click'];
  events.forEach(type=>window.addEventListener(type,unlock,true));
  document.addEventListener('visibilitychange',syncMusic);
  return ()=>{events.forEach(type=>window.removeEventListener(type,unlock,true));document.removeEventListener('visibilitychange',syncMusic);setAtTable(false);};
}
export function setSoundEnabled(value:boolean){
  enabled=value;
  try{localStorage.setItem(key,value?'on':'off');}catch{ /* Session setting still applies. */ }
  if(!value){if(master)master.gain.value=0;return;}
  unlock();
  if(master)master.gain.value=.14;
  playSound('select');
}
export function playSound(cue:Cue,delay=0){
  if(!enabled||!context||!master||context.state!=='running'||document.hidden)return;
  for(const [frequency,offset,length] of cues[cue]){
    const start=context.currentTime+delay+offset;
    const voice=context.createOscillator(),level=context.createGain();
    voice.type=cue==='piece'||cue==='play'?'triangle':'sine';
    voice.frequency.value=frequency;
    level.gain.setValueAtTime(.001,start);
    level.gain.exponentialRampToValueAtTime(.65,start+.008);
    level.gain.exponentialRampToValueAtTime(.001,start+length);
    voice.connect(level);level.connect(master);
    voice.onended=()=>{voice.disconnect();level.disconnect();};
    voice.start(start);voice.stop(start+length+.005);
  }
}
