import {moves,moved,checked,keyOf,PAWN,HORSE,CANNON,ROOK,type ChessMove,type ChessPosition} from '../games/xiangqi/rules';
import type {Difficulty} from '../games/common/types';
const values=[0,20000,210,220,430,930,475,100],mate=50000;
function evaluation(b:number[],turn:number){
  let red=0;
  for(let i=0;i<90;i++){
    const p=b[i];if(!p)continue;
    const kind=Math.abs(p),x=i%9,y=Math.floor(i/9),advance=p>0?9-y:y,central=4-Math.abs(x-4);
    let value=values[kind];
    if(kind===PAWN)value+=advance>=5?65+central*10:advance*5;
    if(kind===HORSE)value+=central*8+Math.min(advance,9-advance)*6;
    if(kind===CANNON||kind===ROOK)value+=central*3+Math.min(advance,6)*3;
    red+=Math.sign(p)*value;
  }
  return turn===0?red:-red;
}
export function chessAction(c:ChessPosition,turn:number,difficulty:Difficulty,ms:number,progress?:(m:ChessMove)=>void){
  const stop=performance.now()+ms,root=moves(c.board,turn);
  if(!root.length)throw Error('errMove');
  const book=new Map<string,ChessMove>(),path=new Map<string,number>();
  for(const key of c.positions)path.set(key,(path.get(key)??0)+1);
  const timeout=Symbol('timeout');
  const priority=(b:number[],m:ChessMove)=>b[m.to]?20*values[Math.abs(b[m.to])]-values[Math.abs(b[m.from])]:0;
  function search(b:number[],side:number,depth:number,alpha:number,beta:number,ply:number,quiet:number):number{
    if(performance.now()>=stop)throw timeout;
    const key=keyOf(b,side),count=path.get(key)??0;
    const legal=moves(b,side);
    if(!legal.length)return -mate+ply;
    if(count>=2||quiet>=120)return 0;
    if(depth<=0){
      const score=evaluation(b,side);
      if(depth<=-2)return score;
      if(!checked(b,side)){
        if(score>=beta)return score;
        alpha=Math.max(alpha,score);
        for(let i=legal.length-1;i>=0;i--)if(!b[legal[i].to])legal.splice(i,1);
      }
    }
    const principal=book.get(key);
    const rank=(m:ChessMove)=>principal?.from===m.from&&principal.to===m.to?Infinity:priority(b,m);
    legal.sort((a,b)=>rank(b)-rank(a));
    path.set(key,count+1);
    try{
      for(const m of legal){
        const score=-search(moved(b,m),1-side,depth-1,-beta,-alpha,ply+1,b[m.to]?0:quiet+1);
        if(score>alpha){alpha=score;book.set(key,m);}
        if(alpha>=beta)break;
      }
      return alpha;
    }finally{if(count)path.set(key,count);else path.delete(key);}
  }
  root.sort((a,b)=>priority(c.board,b)-priority(c.board,a));
  let best=root[0];progress?.(best);
  const limit={normal:2,strong:5,challenge:9}[difficulty];
  try{
    for(let d=1;d<=limit;d++){
      let high=-Infinity,candidate=best;
      for(const m of root){
        const score=-search(moved(c.board,m),1-turn,d-1,-Infinity,-high,1,c.board[m.to]?0:c.quiet+1);
        if(score>high){high=score;candidate=m;}
        if(score===mate-1)return m;
      }
      best=candidate;progress?.(best);
      root.sort((a,b)=>Number(b===best)-Number(a===best));
    }
  }catch(e){if(e!==timeout)throw e;}
  return best;
}
