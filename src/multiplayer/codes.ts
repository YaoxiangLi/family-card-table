export const validRoomCode=(code:string)=>/^(?:[0-9]{6}|[A-HJ-NP-Z2-9]{6})$/.test(code);
export function newRoomCode(){
  // Reject the short last interval so all one million codes are equally likely.
  const limit=4294000000;
  let n:number;
  do {n=crypto.getRandomValues(new Uint32Array(1))[0];} while(n>=limit);
  return String(n%1000000).padStart(6,'0');
}
