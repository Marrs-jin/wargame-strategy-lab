/* Runs games off the main thread so the map stays responsive. */
importScripts('data.js','engine.js','ai.js','sim.js','pack.js','orders.js');
let stop=false;
onmessage=async e=>{const m=e.data;
 if(m.k==='game'){const G=m.from?rebuild(m):SIM.start(m.cfg);if(m.skipFork)G.skipFork=true;stop=false;
  while(!G.done){const t=SIM.step(G,{record:true,forks:m.forks||0});
   if(t.fork){postMessage({k:'fork',id:m.id,fork:t.fork,meta:meta(G)});return}
   postMessage({k:'turn',id:m.id,t:PACK.packTurn(t,G),meta:meta(G)});await 0}
  postMessage({k:'done',id:m.id,out:SIM.outcome(G),idx:G.idx,inc:G.inc})}
 if(m.k==='batch'){for(let i=0;i<m.n;i++){const G=SIM.start({...m.cfg,seed:m.cfg.seed+i*104729});while(!G.done)SIM.step(G,{forks:0});postMessage({k:'b1',id:m.id,i,out:SIM.outcome(G),seed:m.cfg.seed+i*104729});await new Promise(r=>setTimeout(r))}postMessage({k:'bdone',id:m.id})}
 // paired test: every option starts from the same position and the same dice seed, then plays on
 if(m.k==='test'){for(let i=0;i<m.n;i++){const out=[];for(const v of m.opts){const G=rebuild({cfg:{...m.cfg,rounds:99},from:m.from,salt:Math.imul(i+1,0x9E3779B1),meta:{idx:[],inc:[],hist:[],forks:9,lastFork:99,conceded:null},cmd:{p:m.p,doc:v.doc,focus:v.focus,strict:v.strict}});G.cfg.concede=false;const end=G.S.round+m.rounds;
    if(v.plan){const S=G.S;ORD.carry(S,v.plan,{doc:v.doc,aggr:.5,focus:v.focus});if(v.plan.doc)G.B[m.p].doc=v.plan.doc;if(v.plan.focus)G.B[m.p].focus=v.plan.focus}
    while(G.S.win===null&&!(G.S.round>=end&&G.S.turn===m.p))SIM.step(G,{forks:0});out.push({x:G.S.win===1?100:G.S.win===0?0:SIM.index(G.S),inc:AA.income(G.S,m.p),cap:AA.capHeld(G.S,m.p)?1:0})}
   postMessage({k:'t1',id:m.id,i,out});await new Promise(r=>setTimeout(r))}postMessage({k:'tdone',id:m.id})}
};
function meta(G){return{idx:G.idx,inc:G.inc,hist:G.hist,forks:G.forks,lastFork:G.lastFork,moscow:G.moscow,objDone:!!G.objDone,conceded:G.conceded}}
function rebuild(m){const G=SIM.start(m.cfg);G.S=PACK.unpackState(m.from);if(m.salt)G.S.rng=(G.S.rng+m.salt)|0;const b=m.from.b||[];for(let p=0;p<5;p++){if(b[p])G.B[p].doc=b[p];if(m.from.c&&m.from.c[p]>=0)G.B[p].op={t:m.from.c[p]}}if(m.doc)G.B[m.cfg.tester].doc=m.doc;if(m.cmd){const c=m.cmd;G.B[c.p].doc=c.doc;G.B[c.p].focus=c.focus||undefined;G.B[c.p].locked=true;G.B[c.p].strict=c.strict||undefined}Object.assign(G,m.meta||{});G.idx=(G.idx||[]).slice();G.inc=(G.inc||[]).slice();G.hist=(G.hist||[]).slice();G.done=false;return G}
