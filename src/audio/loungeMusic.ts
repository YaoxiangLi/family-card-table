// Original four-bar instrumental loop, rendered locally by Web Audio.
export function startLoungeMusic(context:AudioContext){
  const output=context.createGain();
  output.gain.value=.045;
  output.connect(context.destination);
  const bars=[[60,64,67,71],[57,60,64,67],[53,57,60,64],[55,59,62,69]];
  const order=[0,2,1,3,2,1];
  let beat=0,next=context.currentTime+.06;
  const voices=new Set<OscillatorNode>();
  function schedule(){
    if(context.state!=='running')return;
    if(next<context.currentTime)next=context.currentTime+.03;
    while(next<context.currentTime+.25){
      const notes=bars[Math.floor(beat/order.length)%bars.length];
      const voice=context.createOscillator(),env=context.createGain();
      voice.frequency.value=440*2**((notes[order[beat%order.length]]-69)/12);
      env.gain.setValueAtTime(.001,next);
      env.gain.exponentialRampToValueAtTime(.42,next+.045);
      env.gain.exponentialRampToValueAtTime(.001,next+.85);
      voice.connect(env);env.connect(output);voices.add(voice);
      voice.onended=()=>{voices.delete(voice);voice.disconnect();env.disconnect();};
      voice.start(next);voice.stop(next+.86);
      next+=.55;beat++;
    }
  }
  schedule();
  const timer=window.setInterval(schedule,150);
  return ()=>{clearInterval(timer);output.disconnect();for(const voice of voices)voice.stop();};
}
