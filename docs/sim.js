/* Game runner: plays a faction's strategy against adaptive opponents, detects inflection points, forks stay / switch. */
(function(root){
const nod=typeof module!=='undefined',E=nod?require('./engine.js'):root.AA,A=nod?require('./ai.js'):root.AI;
const SMARTS={2:{seq:1,econ:2,op:2,depth:3},3:{seq:1,econ:2,op:2,depth:3,reach:1},4:{seq:1,econ:2,op:2,depth:3,reach:1,gate:1}},SMART=SMARTS[3]; // versions are pinned so a saved game always replays
const TEMPER={defensive:.15,balanced:.5,aggressive:.85};
function index(S){const i=[0,0],t=[0,0];for(let k=0;k<5;k++){i[E.SIDE[k]]+=E.income(S,k);t[E.SIDE[k]]+=E.tuv(S,k)}return 50*i[1]/(i[0]+i[1])+50*t[1]/(t[0]+t[1])}
/* outcome, always from the Axis point of view */
function verdict(G){const S=G.S,x=G.idx[G.idx.length-1]||50;if(S.win===1)return'axis_win';if(S.win===0)return'allies_win';if(G.conceded===1)return'axis_concession';if(G.conceded===0)return'allies_concession';return x>=55?'axis_ahead':x<=45?'allies_ahead':'even'}
function start(cfg){const S=E.newGame(cfg.seed,{original2012:!!cfg.original2012});const B={};for(let p=0;p<5;p++){const own=p===cfg.tester,pick=own?cfg.doc:cfg.docs&&A.DOC[p][cfg.docs[p]]?cfg.docs[p]:null;B[p]={doc:pick||A.DEFAULT[p],aggr:cfg.aggr[p],locked:!!pick,strict:pick&&cfg.strict?true:undefined,x:cfg.smart?(Array.isArray(cfg.smart)?cfg.smart[p]:SMARTS[cfg.smart]||SMART)||undefined:undefined}}
 return{cfg,S,B,idx:[],inc:[],hist:[],forks:0,lastFork:-9,done:false,conceded:null,moscow:0,caps:0}}
function copy(G){return{cfg:G.cfg,S:E.clone(G.S),B:JSON.parse(JSON.stringify(G.B)),idx:G.idx.slice(),inc:G.inc.slice(),hist:G.hist.slice(),forks:G.forks,lastFork:G.lastFork,done:G.done,conceded:G.conceded,moscow:G.moscow}}
/* compare the tester's strategies by look-ahead from here; returns [{doc,v}] best first */
function compare(G,n,rounds){const S=G.S,p=S.turn,sg=E.SIDE[p]?1:-1,b=G.B[p],g={rng:(S.rng^0x2545F491)|0},seeds=[];for(let i=0;i<n;i++)seeds.push((E.rnd(g)*4294967296)|0);const out=[];
 for(const doc in A.DOC[p]){let v=0;for(const s of seeds){const X=E.clone(S);X.rng=s;for(let k=0;k<5*rounds&&X.win===null;k++){const q=X.turn;A.run(X,G.B[q].x?{doc:q===p?doc:G.B[q].doc,aggr:G.B[q].aggr,x:G.B[q].x,op:G.B[q].op}:q===p?{doc,aggr:b.aggr}:{doc:G.B[q].doc,aggr:G.B[q].aggr})}v+=A.evaluate(X)*sg}out.push({doc,v:v/n})}
 return out.sort((x,y)=>y.v-x.v)}
function trigger(G){const S=G.S,p=G.cfg.tester,sd=E.SIDE[p],h=G.hist,r=S.round;if(r<2||!E.capHeld(S,p))return null;
 const now=h[h.length-1],d=A.DOC[p][G.B[p].doc];const f=[];
 const C=A.context(S),th=A.threatOn(S,E.CAP[p],sd,E.sumSide(S,E.CAP[p],sd,A.zero()),C).win;
 if(th>.25)f.push(['home',`the enemy could take the capital next turn (${Math.round(th*100)}% odds)`]);
 if(h.length>=2){const a=h[h.length-1],b=h[h.length-2];const c=E.tuv(S,p);if(c<b.tuv*.8)f.push(['bleeding',`unit value fell from ${b.tuv} to ${c} in two rounds`]);
  if(r>=4&&!a.took&&!b.took)f.push(['stall','two turns in a row without taking any ground'])}
 const m=Object.entries(d.m).sort((x,y)=>y[1]-x[1])[0];if(m&&m[1]>1.5){const L=A.G[m[0]].map(t=>E.id[t]);const got=L.filter(t=>E.SIDE[S.own[t]]===sd).length;if(got>=Math.ceil(L.length*.75)&&!G.objDone)f.push(['objective',`the plan's main area is mostly taken (${got} of ${L.length})`])}
 return f}
function outcome(G){const S=G.S;return{v:verdict(G),idx:+(G.idx[G.idx.length-1]||index(S)).toFixed(1),r:S.round-1,inc:[0,1,2,3,4].map(p=>E.income(S,p)),tuv:[0,1,2,3,4].map(p=>E.tuv(S,p)),cap:[0,1,2,3,4].map(p=>E.capHeld(S,p)?1:0),moscow:G.moscow}}
/* advance one power's turn. returns the turn record, or {fork} when an inflection point is reached and forks are allowed */
function step(G,o){o=o||{};const{S,B,cfg}=G,p=S.turn,r=S.round;
 if(p===cfg.tester&&o.forks>G.forks&&r-G.lastFork>=3&&!G.skipFork){const f=trigger(G);if(f){if(f.length){const deep=compare(G,3,2),alt=deep.find(c=>c.doc!==B[p].doc),c2=deep.find(c=>c.doc===B[p].doc);G.lastFork=r;G.forks++;if(f.some(x=>x[0]==='objective'))G.objDone=true;
    return{fork:{r,why:f[0][0],text:f.map(x=>x[1]).join('; '),from:B[p].doc,to:alt.doc,gain:+(alt.v-c2.v).toFixed(1)}}}}}
 G.skipFork=false;
 const rec=o.record?{r,p,moves:[]}:{r,p,moves:null};const d=A.decide(S,B,{search:cfg.search!==false,samples:B[p].x&&B[p].x.n||cfg.samples||2,temp:cfg.temp===undefined?1.5:cfg.temp});
 if(!B[p].locked)B[p].doc=d.doc;if(B[p].x)B[p].op=d.op||undefined;const R={moves:rec.moves,err:null};const before=S.ipc[p];A.run(S,d,R);
 rec.doc=d.doc;rec.aggr=d.aggr;rec.tmpl=d.tmpl;rec.alts=d.alts;rec.buy=R.buy;rec.ev=R.ev;rec.place=R.place;rec.income=R.income;rec.had=before;rec.turtling=R.turtling;if(B[p].x){rec.risk0=R.risk0;rec.risk1=R.risk1;rec.op=R.op}
 return finish(G,rec)}
function finish(G,rec){const S=G.S,p=rec.p,cfg=G.cfg;
 if(p===cfg.tester)G.hist.push({tuv:E.tuv(S,p),inc:E.income(S,p),took:rec.ev.some(e=>e.e==='cap')});
 if(!G.moscow&&!E.capHeld(S,0))G.moscow=rec.r;
 if(p===4){G.idx.push(+index(S).toFixed(1));G.inc.push(E.income(S,cfg.tester));const n=G.idx.length;
  if(n>=7&&cfg.concede!==false){if(G.idx[n-1]>=62&&G.idx[n-2]>=62)G.conceded=1;if(G.idx[n-1]<=38&&G.idx[n-2]<=38)G.conceded=0}
  if(S.round>(cfg.rounds||12)||G.conceded!==null)G.done=true}
 if(S.win!==null)G.done=true;return rec}
/* play to the end, following every fork; returns a tree of segments */
function tree(G,o){const seg={turns:[],fork:null,kids:null,out:null};while(!G.done){const t=step(G,o);if(t.fork){seg.fork=t.fork;const a=G,b=copy(G);b.B[G.cfg.tester].doc=t.fork.to;a.skipFork=b.skipFork=true;b.objDone=a.objDone=G.objDone;seg.kids=[tree(a,o),tree(b,o)];return seg}if(o.record)seg.turns.push(o.pack?o.pack(t,G):t)}
 seg.out=outcome(G);seg.idx=G.idx;seg.inc=G.inc;return seg}
const api={SMARTS,SMART,TEMPER,index,verdict,start,copy,step,finish,tree,compare,outcome,trigger};
if(nod)module.exports=api;else root.SIM=api;
})(typeof self!=='undefined'?self:this);
