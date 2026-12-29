const E=require('../docs/engine.js'),A=require('../docs/ai.js'),SIM=require('../docs/sim.js');let ok=0,bad=0;const T=(n,c,x)=>{c?ok++:bad++;console.log((c?'pass ':'FAIL ')+n+(x!==undefined?'  ['+x+']':''))};
const z=o=>{const a=new Uint8Array(9);for(const k in o)a[k]=o[k];return a};
// exact fight-to-the-death probability for mixed land forces (infantry and tanks), same casualty order
function exact(ai,at,di,dt){const M=new Map();const bin=(n,p)=>{const r=[];for(let k=0;k<=n;k++){let c=1;for(let i=0;i<k;i++)c=c*(n-i)/(i+1);r.push(c*p**k*(1-p)**(n-k))}return r},conv=(a,b)=>{const r=Array(a.length+b.length-1).fill(0);a.forEach((x,i)=>b.forEach((y,j)=>r[i+j]+=x*y));return r};
 const f=(a,b,c,d)=>{if(!(a+b))return 0;if(!(c+d))return 1;const k=[a,b,c,d]+'';if(M.has(k))return M.get(k);const A1=conv(bin(a,1/6),bin(b,.5)),D1=conv(bin(c,1/3),bin(d,.5));let s=0,p0=A1[0]*D1[0];A1.forEach((p,i)=>D1.forEach((q,j)=>{if(i+j){const x=Math.max(0,c-i),y=d-Math.max(0,i-c),u=Math.max(0,a-j),v=b-Math.max(0,j-a);s+=p*q*f(u,Math.max(0,v),x,Math.max(0,y))}}));s/=1-p0;M.set(k,s);return s};return f(ai,at,di,dt)}
const S0={rng:42},r=()=>E.rnd(S0);
for(const[a,b,c,d]of[[3,1,2,0],[5,2,4,1],[9,3,8,2],[1,0,1,0],[2,4,6,0]]){let w=0,n=40000;for(let i=0;i<n;i++){const q=E.fight(z({0:a,1:b}),z({0:c,1:d}),false,{noRetreat:false,rk:0},r);if(q===1)w++}const x=exact(a,b,c,d);T(`battle ${a}i${b}t v ${c}i${d}t vs exact`,Math.abs(w/n-x)<.012,(w/n).toFixed(3)+' vs '+x.toFixed(3))}
{let w=0,n=40000;for(let i=0;i<n;i++)if(E.fight(z({8:1}),z({8:1}),true,{rk:0},r)===1)w++;// two-hit battleships, 4s v 4s: symmetric; ties kill both
 let P=(a,b)=>a<=0?0:b<=0?1:(4*P(a-1,b-1)+2*P(a,b-1)+2*P(a-1,b))/8;T('battleship duel vs exact',Math.abs(w/n-P(2,2))<.012,(w/n).toFixed(3)+' vs '+P(2,2).toFixed(3))}
{const d=z({4:1});T('planes cannot hit a submarine without a destroyer',E.fight(z({2:3}),d,true,{rk:.6,dsub:0},r)===1&&d[4]===0)}
{const a=z({4:1}),d=z({2:2,7:1});let hit=false;for(let i=0;i<2000;i++){const x=z({4:3}),y=z({2:2});E.fight(x,y,true,{rk:0},r);if(y[2]<2)hit=true}T('submarines cannot hit aircraft',!hit)}
// movement and economy rules
{const S=E.newGame(1);S.turn=3;const t=E.beginTurn(S);const I=n=>E.id[n];
 T('Japan cannot spend more than it has',!!E.buy(S,t,[4,0,0,0,0,0,0,0,0]));T('Japan can buy 3 infantry',E.buy(S,t,[3])===null&&S.ipc[3]===0);
 T('infantry cannot move two spaces',!!E.combat(S,t,{k:'land',u:0,n:1,from:I('Manchuria'),to:I('Urals')}));
 T('landing in Szechwan by transport',E.combat(S,t,{k:'amph',from:I('SZ45'),load:I('SZ45'),to:I('SZ46'),drop:I('Szechwan'),cargo:[[1,I('Japan')],[0,I('Japan')]]})===null);
 T('two tanks do not fit one transport',!!E.combat(S,t,{k:'amph',from:I('SZ46'),load:I('SZ45'),to:I('SZ46'),drop:I('Szechwan'),cargo:[[1,I('Japan')],[1,I('Japan')]]}));
 T('used transport cannot sail again',!!E.combat(S,t,{k:'amph',from:I('SZ45'),load:I('SZ45'),to:I('SZ45'),drop:I('Siberia'),cargo:[[0,I('Japan')]]}));
 T('fighter with no return trip refused',!!E.combat(S,t,{k:'air',u:2,n:1,from:I('Japan'),to:I('Western United States')}));
 T('factory limit in Japan is 4',!!E.place(S,t,0,5,I('Japan'),I('Japan')))}
{const S=E.newGame(1);S.turn=1;const t=E.beginTurn(S);T('Suez closed to Germany',E.seaD(S,t,E.id.SZ17,E.id.SZ28)>2);S.own[E.id['Anglo-Egypt Sudan']]=1;T('Suez still closed with one half',E.seaD(S,E.beginTurn(S),E.id.SZ17,E.id.SZ28)>2);S.own[E.id['Middle East']]=1;T('Suez open with both halves',E.seaD(S,E.beginTurn(S),E.id.SZ17,E.id.SZ28)===1);T('no ship reaches the Black Sea',E.seaD(S,t,E.id.SZ17,E.id.SZ18)>2)}
{const S=E.newGame(1);for(const c of[0,2])S.own[E.CAP[c]]=1;S.turn=4;E.endTurn(S,E.beginTurn(S));T('Axis wins with two Allied capitals',S.win===1);const Q=E.newGame(1);Q.own[E.CAP[1]]=2;Q.own[E.CAP[3]]=4;Q.turn=3;E.endTurn(Q,E.beginTurn(Q));T('Allies win with Berlin and Tokyo',Q.win===0)}
// whole-game bookkeeping
{let turns=0,neg=0,own=0,air=0,money=0,spend=0,illegal=0;for(let g=0;g<150;g++){const S=E.newGame(g*17+3);while(S.round<=12&&S.win===null){const p=S.turn,i0=S.ipc.slice(),rec={moves:[],err:[]};A.run(S,{doc:Object.keys(A.DOC[p])[g%Object.keys(A.DOC[p]).length],aggr:(g%3)*.35+.15},rec);turns++;illegal+=rec.err.length;
   let sp=0;rec.place.forEach(([u])=>sp+=E.COST[u]);let loot=0;rec.ev.forEach(e=>{if(e.loot)loot+=e.loot});if(S.ipc[p]!==i0[p]-sp+rec.income+loot)money++;
   for(let s=0;s<E.N;s++){for(let q=0;q<5;q++){for(let k=0;k<9;k++){const n=S.u[E.ix(s,q,k)];if(n>150)neg++;if(n&&E.isSea(s)!==(k>3)&&k!==2)own++;if(n&&k===2&&E.isSea(s)&&n>2*S.u[E.ix(s,q,7)])air++}if(!E.isSea(s)&&E.SIDE[q]!==E.SIDE[S.own[s]])for(let k=0;k<4;k++)if(S.u[E.ix(s,q,k)])own++}}}}
 T('no negative stacks',!neg);T('units only where they may stand',!own,own);T('no fighters at sea without a carrier',!air,air);T('money adds up every turn',!money,money+' of '+turns);T('rejected AI moves are rare (engine refuses them)',illegal/turns<.02,illegal+' in '+turns+' turns')}
{const c={seed:5,tester:3,doc:'seasia',aggr:[.5,.5,.5,.5,.5],rounds:6};const a=SIM.tree(SIM.start(c),{forks:0}),b=SIM.tree(SIM.start(c),{forks:0});T('same seed replays identically',JSON.stringify(a)===JSON.stringify(b))}
console.log(ok+' passed, '+bad+' failed');process.exitCode=bad?1:0;
