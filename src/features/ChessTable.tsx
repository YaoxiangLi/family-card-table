import {ChessHints} from './chessHints';
import {useContext,useEffect,useMemo,useRef,useState} from 'react';
import {useTranslation} from 'react-i18next';
import {think} from '../ai/worker';
import {Lightbulb,LogOut} from 'lucide-react';
import {moves,checked,type ChessMove} from '../games/xiangqi/rules';
import type {Observation,Action} from '../games/common/types';
import {ChipBalance} from '../components/ChipBalance';
import {TurnBanner} from '../components/TurnBanner';
import {startingChips} from '../games/common/chips';
import type {Seat} from './Table';

const glyphs=['','帥仕相傌俥炮兵','將士象馬車砲卒'];
export function ChessTable({o,seats,send,leave,next,paused,controlled,offset,spectating=false}:{spectating?:boolean;o:Observation;seats:Seat[];send:(a:Action)=>void;leave:()=>void;next?:()=>void;paused:boolean;controlled:boolean;offset:number}){
  const {t}=useTranslation(),c=o.chess!;
  const [selection,select]=useState<{version:number,square:number}>();
  const hints=useContext(ChessHints);
  
  const active=!spectating&&!paused&&!controlled&&o.turn===o.seat&&o.phase==='play';
  const legal=useMemo(()=>active?moves(c.board,o.turn):[],[active,c.board,o.turn]);
  const cancelHint=useRef<(()=>void)|undefined>();
  const [hint,setHint]=useState<{version:number;move?:ChessMove;error?:boolean}>();
  useEffect(()=>()=>{cancelHint.current?.();cancelHint.current=undefined;},[o.version,active,hints]);
  useEffect(()=>{if(!hints){setHint(undefined);}},[hints]);
  const currentHint=hints&&active&&hint?.version===o.version?hint:undefined;
  const selected=currentHint?.move?.from??(selection?.version===o.version?selection.square:undefined);
  const pending=!!currentHint&&!currentHint.move&&!currentHint.error;
  function requestHint(){
    if(!hints||!active||pending)return;
    const version=o.version;
    setHint({version});
    cancelHint.current=think(o,'challenge',action=>{
      if(action.type!=='move')return;

      setHint({version,move:action});
    },()=>setHint({version,error:true}));
  }
  const color=(s:number)=>t(s?'blackSide':'redSide');
  const name=(s:number)=>!spectating&&s===o.seat?t('you'):seats[s]?.nickname||t('ai',{n:s+1});
  function pick(i:number,m?:ChessMove){
    if(!active)return;
    cancelHint.current?.();setHint(undefined);
    if(m){select(undefined);send(m);return;}
    select(selected!==i&&legal.some(a=>a.from===i)?{version:o.version,square:i}:undefined);
  }
  const player=(s:number)=><div className={'chess-player '+(o.turn===s?'current':'')}><b>{name(s)} · {color(s)}</b><ChipBalance owner={name(s)} balance={o.chips?.[s]??startingChips} delta={o.phase==='finished'?o.score[s]:0}/></div>;
  return <main className="table chess-table" data-version={o.version}><header className="table-head"><button aria-label={t('leave')} onClick={()=>{if(confirm(t('confirmLeave')))leave();}}><LogOut size={18}/></button><strong>{t('xiangqi')}</strong><small>{t('round',{n:o.round})}</small></header>
    {o.phase==='finished'?<div className="turn-banner"><strong>{o.winner<0?t('draw'):t('winner',{name:color(o.winner)})}</strong>{next&&<button className="primary" onClick={next}>{t('next')}</button>}</div>:<TurnBanner spectating={spectating} o={o} name={name(o.turn)} offset={offset} paused={paused} controlled={controlled}/>}
    {player(1-o.seat)}
    <div className="chessboard">
      <svg className="chess-lines" viewBox="0 0 90 100" aria-hidden="true">
        {Array.from({length:10},(_,y)=><path key={'h'+y} d={`M5 ${5+10*y}h80`}/>)}
        {Array.from({length:9},(_,x)=><path key={'v'+x} d={`M${5+10*x} 5`+(x===0||x===8?'v90':'v40m0 10v40')}/>)}
        <path d="M35 5l20 20m-20 0l20-20M35 75l20 20m-20 0l20-20"/>
      </svg>
      <span className="river" aria-hidden="true">{t('river')}</span>
      {Array.from({length:90},(_,index)=>{
        const i=o.seat===1?89-index:index,p=c.board[i],glyph=p?glyphs[p>0?1:2][Math.abs(p)-1]:'';
        const m=legal.find(a=>a.from===selected&&a.to===i),last=c.last?.from===i||c.last?.to===i;
        return <button key={i} className={'square '+(m?'target ':'')+(selected===i?'picked ':'')+(last?'last-square ':'')+(currentHint?.move?.to===i?'hint-target':'')} aria-label={String.fromCharCode(97+i%9)+(10-Math.floor(i/9))+' '+(p?t('piece'+Math.abs(p))+' '+color(p>0?0:1):'')} aria-pressed={selected===i} onClick={()=>pick(i,m)} disabled={!active}>{p!==0&&<span className={'stone '+(p>0?'red-stone':'')}>{glyph}</span>}</button>;
      })}
    </div>{player(o.seat)}
    {hints&&!spectating&&o.phase==='play'&&<div className="chess-hints"><button className="soft" disabled={!active||pending} onClick={requestHint}><Lightbulb size={17}/>{t(pending?'hintThinking':'hint')}</button>
      <span role="status">{currentHint?.error?t('errMove'):currentHint?.move?t('hintChoose'):''}</span></div>}{o.phase==='play'&&checked(c.board,o.turn)&&<b className="check-alert">{t('check')}</b>}</main>;
}
