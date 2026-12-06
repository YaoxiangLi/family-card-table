// Positive pieces are red, playing from row 9 towards row 0.
export const KING=1, GUARD=2, ELEPHANT=3, HORSE=4, ROOK=5, CANNON=6, PAWN=7;
export interface ChessMove {type:'move';from:number;to:number}
export interface ChessPosition {board:number[]; quiet:number; positions:string[]; last?:ChessMove}
const orthogonal=[[1,0],[-1,0],[0,1],[0,-1]];
const diagonal=[[1,1],[1,-1],[-1,1],[-1,-1]];
const jumps=[[1,2],[2,1],[-1,2],[-2,1],[1,-2],[2,-1],[-1,-2],[-2,-1]];
export const keyOf=(board:number[],turn:number)=>String.fromCharCode(65+turn,...board.map(p=>72+p));
export function opening():ChessPosition {
  const board=Array<number>(90).fill(0);
  const back=[ROOK,HORSE,ELEPHANT,GUARD,KING,GUARD,ELEPHANT,HORSE,ROOK];
  for(const sign of [1,-1]){
    const place=(x:number,y:number,p:number)=>{board[(sign===1?9-y:y)*9+x]=sign*p;};
    back.forEach((p,x)=>place(x,0,p));place(1,2,CANNON);place(7,2,CANNON);
    for(let x=0;x<9;x+=2)place(x,3,PAWN);
  }
  return {board,quiet:0,positions:[keyOf(board,0)]};
}
const crossed=(y:number,sign:number)=>sign===1?y<5:y>=5;
function targets(b:number[],from:number):number[]{
  const p=b[from],sign=Math.sign(p),kind=Math.abs(p),x=from%9,y=Math.floor(from/9),out:number[]=[];
  function add(a:number,r:number){
    if(a>=0&&a<9&&r>=0&&r<10&&b[r*9+a]*sign<=0)out.push(r*9+a);
  }
  if(kind===ROOK||kind===CANNON){
    for(const [dx,dy] of orthogonal){
      let screen=false;
      for(let a=x+dx,r=y+dy;a>=0&&a<9&&r>=0&&r<10;a+=dx,r+=dy){
        const hit=b[r*9+a];
        if(!hit){if(!screen)out.push(r*9+a);continue;}
        if(kind===ROOK||screen){if(hit*sign<0)out.push(r*9+a);break;}
        screen=true;
      }
    }
  } else if(kind===HORSE){
    for(const [dx,dy] of jumps){
      const leg=from+(Math.abs(dx)===2?Math.sign(dx):9*Math.sign(dy));
      if(!b[leg])add(x+dx,y+dy);
    }
  } else if(kind===ELEPHANT){
    for(const [dx,dy] of diagonal){
      const row=y+2*dy;
      if(!crossed(row,sign)&&!b[from+dx+9*dy])add(x+2*dx,row);
    }
  } else if(kind===PAWN){
    add(x,y-sign);if(crossed(y,sign)){add(x-1,y);add(x+1,y);}
  } else if(kind===GUARD||kind===KING){
    for(const [dx,dy] of kind===KING?orthogonal:diagonal){
      const a=x+dx,r=y+dy;
      if(a>=3&&a<=5&&(sign===1?r>=7:r<=2))add(a,r);
    }
    if(kind===KING)for(let r=y-sign;r>=0&&r<10;r-=sign){
      const hit=b[r*9+x];if(!hit)continue;
      if(hit===-sign*KING)out.push(r*9+x);break;
    }
  }
  return out;
}
export function checked(board:number[],turn:number){
  const sign=turn===0?1:-1,king=board.indexOf(sign*KING);
  if(king<0)return true;
  const x=king%9,y=Math.floor(king/9);
  for(const [dx,dy] of orthogonal){
    let screen=false;
    for(let a=x+dx,r=y+dy;a>=0&&a<9&&r>=0&&r<10;a+=dx,r+=dy){
      const hit=board[r*9+a];
      if(!hit)continue;
      if(screen){if(hit===-sign*CANNON)return true;break;}
      if(hit===-sign*ROOK || (dx===0&&hit===-sign*KING))return true;
      if(hit===-sign*PAWN && Math.abs(a-x)+Math.abs(r-y)===1 && (dy===-sign || (dy===0&&crossed(r,-sign))))return true;
      screen=true;
    }
  }
  for(const [dx,dy] of jumps){
    const a=x+dx,r=y+dy;
    if(a<0||a>=9||r<0||r>=10||board[r*9+a]!==-sign*HORSE)continue;
    const leg=r*9+a-(Math.abs(dx)===2?Math.sign(dx):9*Math.sign(dy));
    if(!board[leg])return true;
  }
  return false;
}
export function moved(board:number[],m:ChessMove){
  const b=board.slice();b[m.to]=b[m.from];b[m.from]=0;return b;
}
export function moves(b:number[],turn:number):ChessMove[]{
  const sign=turn===0?1:-1,all:ChessMove[]=[];
  for(let from=0;from<90;from++)if(b[from]*sign>0){
    for(const to of targets(b,from)){
      const move:ChessMove={type:'move',from,to};
      if(!checked(moved(b,move),turn))all.push(move);
    }
  }
  return all;
}
