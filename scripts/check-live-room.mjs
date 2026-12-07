// Run with the same public web config used by Pages. No admin credential required.
import assert from 'node:assert/strict';
import {randomInt} from 'node:crypto';
import {setTimeout as delay} from 'node:timers/promises';
const api=process.env.VITE_FIREBASE_API_KEY,db=process.env.VITE_FIREBASE_DATABASE_URL;
if(!api||!db)throw Error('Missing web configuration');
const accounts=[];
async function request(label,url,method,body){
  const response=await fetch(url,{method,headers:{'Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body)});
  const json=await response.json();
  if(!response.ok)throw Error(label+' HTTP '+response.status+' '+String(json.error?.message??json.error??''));
  return json;
}
const auth=(action,body)=>request(action,'https://identitytoolkit.googleapis.com/v1/accounts:'+action+'?key='+api,'POST',body);
const account=async()=>{const user=await auth('signUp',{returnSecureToken:true});accounts.push(user);return user;};
const site=(label,who,path,method='GET',body)=>request(label,db.replace(/\/$/,'')+'/rooms/'+path+'.json?auth='+encodeURIComponent(who.idToken),method,body);
let room,host,expires;
try{
  host=await account();
  for(let i=0;i<20;i++){
    const code=String(randomInt(10000)).padStart(4,'0');
    if(await site('Read room metadata',host,code+'/meta')!==null)continue;
    const now=Date.now();expires=now+35000;
    const meta={hostUid:host.localId,createdAt:now,expiresAt:expires,status:'waiting',game:'xiangqi',options:{humans:2,difficulty:'challenge',teams:'fixed',partner:1,rules:{overcall:true}}};
    await site('Create four-digit room',host,code,'PATCH',{meta,epoch:1,'slots/0':host.localId,['players/'+host.localId]:{slot:0,nickname:'Connection check',ready:true}});
    room=code;break;
  }
  if(!room)throw Error('No free room in sample');
  const guest=await account();
  await site('Submit guest join',guest,room+'/joins/'+guest.localId,'PUT','Guest');
  if(await site('Host receives join',host,room+'/joins/'+guest.localId)!=='Guest')throw Error('Join did not arrive');
  const h=host.localId,g=guest.localId;
  await site('Seat guest',host,room,'PATCH',{'slots/1':g,['players/'+g]:{slot:1,ready:false,nickname:'Guest'},['joins/'+g]:null,epoch:2});
  await site('Guest ready',guest,room+'/players/'+g+'/ready','PUT',true);
  await site('Publish check state',host,room,'PATCH',{'meta/status':'playing',epoch:3,
    board:{version:0,seats:[{uid:h},{uid:g}],public:'{}',names:[{nickname:'Host'},{nickname:'Guest'}]},
    hostState:'test-authority',['views/'+h]:'host-view',['views/'+g]:'guest-view'});
  assert.equal(await site('Own view',guest,room+'/views/'+g),'guest-view');
  const denied=/HTTP (401|403) Permission denied/i;
  await assert.rejects(site('Other seat view',guest,room+'/views/'+h),denied);
  await assert.rejects(site('Read authority',guest,room+'/hostState'),denied);
  await assert.rejects(site('Write authority',guest,room+'/hostState','PUT','check'),denied);
  const viewer=await account();
  assert.equal(await site('Spectator public board',viewer,room+'/board/public'),'{}');
  await assert.rejects(site('Spectator private view',viewer,room+'/views/'+g),denied);
  const action={requestId:'check',playerUid:g,seatIndex:1,expectedStateVersion:0,actionType:'move',payload:'{}',clientTimestamp:Date.now()};
  await site('Submit versioned request',guest,room+'/requests/check','PUT',action);
  await assert.rejects(site('Duplicate request',guest,room+'/requests/check','PUT',action),denied);
  await site('Cover offline guest',host,room+'/taken/'+g,'PUT',true);
  await site('Return guest control',guest,room,'PATCH',{['presence/'+g+'/check']:Date.now()-1000,['taken/'+g]:null});
  await assert.rejects(site('Reject late proxy',host,room+'/taken/'+g,'PUT',true),denied);
  console.log('Production room, membership, private views, spectator access, action deduplication and reconnect checks passed.');
}finally{
  try{
    if(room){
      await delay(Math.max(0,expires-Date.now()+1200));
      const meta=await site('Check temporary room owner',host,room+'/meta');
      if(meta?.hostUid===host.localId)await site('Remove expired test room',host,room,'DELETE');
    }
  }finally{await Promise.all(accounts.map(user=>auth('delete',{idToken:user.idToken})));}
}
