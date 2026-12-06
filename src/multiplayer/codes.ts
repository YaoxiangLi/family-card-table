export const validRoomCode=(code:string)=>/^(?:[0-9]{4}|[0-9]{6}|[A-HJ-NP-Z2-9]{6})$/.test(code);
export function newRoomCode(){
  // Reject the short last interval so all ten thousand codes are equally likely.
  const limit=Math.floor(2 ** 32 / 10000) * 10000;
  let n:number;
  do {n=crypto.getRandomValues(new Uint32Array(1))[0];} while(n>=limit);
  return String(n%10000).padStart(4,'0');
}
