/* Compact turn records, shared by saved games and games run live in the page. */
(function(root){
const nod=typeof module!=='undefined',E=nod?require('./engine.js'):root.AA;
function packState(S,G){const u=[];let last=0;for(let i=0;i<S.u.length;i++)if(S.u[i]){u.push(i-last,S.u[i]);last=i}return{u,o:Array.from(S.own.subarray(0,E.NL)).join(''),i:S.ipc.slice(),r:S.round,t:S.turn,g:S.rng,w:S.win,b:G?[0,1,2,3,4].map(p=>G.B[p].doc):null,...(G&&G.B[0]&&[0,1,2,3,4].some(p=>G.B[p].op)?{c:[0,1,2,3,4].map(p=>G.B[p].op?G.B[p].op.t:-1)}:{})}}
function unpackState(x){const S=E.newGame(1);S.u.fill(0);let k=0;for(let i=0;i<x.u.length;i+=2){k+=x.u[i];S.u[k]=x.u[i+1]}for(let i=0;i<E.NL;i++)S.own[i]=+x.o[i];S.ipc=x.i.slice();S.round=x.r;S.turn=x.t;S.rng=x.g;S.win=x.w;return S}
/* [space, likeliest attacker, % before its moves, % after] */
function risk(t){const m=new Map();for(const[s,e,w]of t.risk0)m.set(s,[s,e,w,0]);for(const[s,e,w]of t.risk1||[]){const x=m.get(s);if(x)x[3]=w;else m.set(s,[s,e,0,w])}return[...m.values()].slice(0,6)}
const arr=a=>a?Array.from(a):a;
function packTurn(t,G){const m={};for(const q of t.moves||[]){if(q.k==='amph'){for(const[u,l]of q.cargo){const k=['s',u,l,q.drop,q.from].join();m[k]=(m[k]||0)+1}}else if(q.k!=='ret'){const k=[q.k[0],q.u,q.from,q.to].join();m[k]=(m[k]||0)+q.n}}
 const mv=Object.entries(m).map(([k,n])=>{const x=k.split(',');return[x[0],+x[1],n,+x[2],+x[3]]});
 const ev=t.ev.map(e=>e.e==='battle'?{e:'b',s:e.s,od:+e.od.toFixed(2),q:e.q,w:e.won===undefined?(e.q===1?1:0):e.won?1:0,A:arr(e.a0),D:arr(e.d0),a:arr(e.a),d:arr(e.d),h:e.rounds}:e.e==='cap'?{e:'c',t:e.t,o:e.old,n:e.np,l:e.loot||0}:{...e});
 return{r:t.r,p:t.p,doc:t.doc,ag:t.aggr,tm:t.tmpl,buy:arr(t.buy),mv,ev,pl:t.place,inc:t.income,alt:t.alts?t.alts.slice(0,4):null,x:G.idx.length?G.idx[G.idx.length-1]:null,man:t.man?1:0,...(t.risk0?{rk:risk(t),op:t.op?[t.op.t,t.op.a,t.op.need,t.op.lack,Math.round(100*t.op.win),t.op.time]:null}:{}),st:packState(G.S,G)}}
const api={packState,unpackState,packTurn};if(nod)module.exports=api;else root.PACK=api;
})(typeof self!=='undefined'?self:this);
