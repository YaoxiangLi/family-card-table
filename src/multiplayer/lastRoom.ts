import {validRoomCode} from './codes';
const key='table.lastRoom';
export function rememberRoom(code:string,expiresAt:number){
  try{localStorage.setItem(key,JSON.stringify({code,expiresAt}));}catch{ /* Invitations still work. */ }
}
export function lastRoom():string|undefined{
  try{
    const entry=JSON.parse(localStorage.getItem(key)??'null');
    if(entry && validRoomCode(entry.code) && entry.expiresAt>Date.now())return entry.code;
  }catch{ /* Missing or expired browser storage. */ }
}
