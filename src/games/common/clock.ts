export const TURN_MS=30000;
export const secondsLeft=(deadline:number,now:number)=>Math.max(0,Math.ceil((deadline-now)/1000));
