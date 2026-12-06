import {useEffect,useRef,useState} from 'react';
import {useTranslation} from 'react-i18next';
import {onDisconnect,onValue,ref,remove,set} from 'firebase/database';
import {configured,identity} from '../multiplayer/firebase';
import {createRoom,invite} from '../multiplayer/room';
import type {PublicState,Difficulty} from '../games/common/types';
import type {Seat} from './Table';

export function PracticeBroadcast({state,seats,difficulty}:{state:PublicState;seats:Seat[];difficulty:Difficulty}){
  const {t}=useTranslation();
  const [code,showCode]=useState(''),[failed,fail]=useState(false),[attempt,retry]=useState(0);
  const latest=useRef(state),publish=useRef<()=>void>();
  useEffect(()=>{latest.current=state;publish.current?.();},[state]);
  useEffect(()=>{
    if(!configured)return;
    let active=true,stop:(()=>void)|undefined,clear:(()=>void)|undefined;
    const initial=latest.current;
    async function connect(){
      const {db}=await identity();
      if(!active)return;
      const room=await createRoom(initial.game,{humans:1,teams:'fixed',partner:2,rules:initial.rules,difficulty},seats[0].nickname!,true);
      if(!active)return;
      const target=ref(db,'rooms/'+room+'/broadcast');
      const names=seats.map(s=>s.uid?{nickname:s.nickname}:{bot:s.bot});
      clear=()=>{void remove(target).catch(()=>{});};
      let epoch=0;
      stop=onValue(ref(db,'/.info/connected'),async status=>{
        const session=++epoch;
        publish.current=undefined;
        if(!status.val()){showCode('');return;}
        try{
          await onDisconnect(target).remove();
          if(!active||session!==epoch)return;
          publish.current=()=>{
            void set(target,{public:JSON.stringify(latest.current),names}).then(()=>{
              if(active&&session===epoch){showCode(room);fail(false);}
            }).catch(()=>{if(active&&session===epoch){showCode('');fail(true);}});
          };
          publish.current();
        }catch{if(active)fail(true);}
      });
    }
    void connect().catch(()=>{if(active)fail(true);});
    return ()=>{active=false;stop?.();publish.current=undefined;clear?.();};
  },[attempt,difficulty,seats]);
  if(!configured)return null;
  return <div className="room-strip">{code?<><b>{t('practiceCode')} <span data-testid="practice-code">{code}</span></b><a className="soft" href={invite(code)} target="_blank" rel="noreferrer">{t('watch')}</a></>:failed?<>{t('watchUnavailable')} <button className="soft" onClick={()=>{fail(false);retry(n=>n+1);}}>{t('retryWatch')}</button></>:t('watchConnect')}</div>;
}
