// XiangQi Wizard Light worker adapter. Distributed under GPL-2.0-or-later.
// Upstream files and their license are served alongside this readable adapter.
importScripts('cchess.js','book.js','position.js','search.js');
function boardIndex(square) {
  return 9*(RANK_Y(square)-RANK_TOP)+FILE_X(square)-FILE_LEFT;
}
function fen(board,turn){
  const ranks=[];
  for(let row=0;row<10;row++){
    let rank='',empty=0;
    for(const p of board.slice(row*9,row*9+9)){
      if(!p){empty++;continue;}
      if(empty){rank+=empty;empty=0;}
      const symbol=' KABNRCP'[Math.abs(p)];
      rank+=p>0?symbol:symbol.toLowerCase();
    }
    ranks.push(rank+(empty||''));
  }
  return ranks.join('/')+(turn?' b':' w');
}
self.onmessage=({data})=>{
  const position=new Position();
  position.fromFen(fen(data.board,data.turn));
  const search=new Search(position,16);
  function report(m,done){
    if(m)self.postMessage({done,action:{type:'move',from:boardIndex(SRC(m)),to:boardIndex(DST(m))}});
  }
  const root=search.searchRoot;
  search.searchRoot=function(depth){
    const score=root.call(this,depth);
    report(this.mvResult,false);
    return score;
  };
  report(search.searchMain(64,data.ms),true);
};
