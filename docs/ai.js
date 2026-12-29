/* Faction AI. Three layers: doctrine (what matters), planner (how to move this turn), search (try several plans, look one round ahead). */
(function(root){
const E=(typeof module!=='undefined')?require('./engine.js'):root.AA;
const{INF,TANK,FTR,BMB,SUB,DD,TP,CV,BB,NT,NP,COST,MOV,SIDE,N,NL,id,names,isSea,IPC,FAC,ORIG,adj,landAdj,seaAdj,coast,CAP,air,ix}=E;
/* strategic distance: land step 1, coast 1, sea step .6 */
const SD=new Float32Array(N*N).fill(99);
for(let s=0;s<N;s++){const d=SD.subarray(s*N,s*N+N),done=new Uint8Array(N);d[s]=0;for(;;){let b=-1;for(let i=0;i<N;i++)if(!done[i]&&d[i]<98&&(b<0||d[i]<d[b]))b=i;if(b<0)break;done[b]=1;
 for(const y of adj[b]){if(y===id.SZ18||b===id.SZ18)continue;const c=isSea(b)&&isSea(y)?.6:1;if(d[b]+c<d[y])d[y]=d[b]+c}}}
const DEC=new Float32Array(N*N);for(let i=0;i<N*N;i++)DEC[i]=Math.pow(.66,SD[i]);
const G={
 ussr:['Russia','Caucasus','Urals','Siberia','Soviet Far East','Archangel','Karelia','West Russia','Ukraine','Northwestern China'],
 east:['Siberia','Soviet Far East','Urals','Northwestern China'],
 seasia:['India','Szechwan','Southeast Asia','Middle East','Anglo-Egypt Sudan','Northwestern China','Coastal China'],
 isles:['Philippine Islands','Borneo','East Indies','Australia','New Guinea','New Zealand','Solomon Islands'],
 pac:['Hawaiian Islands','Midway','Wake Island','Alaska'],
 usa:['Western United States','Eastern United States','Alaska','Western Canada','Mexico','Central America'],
 africa:['North Africa','Anglo-Egypt Sudan','Middle East','Union of South Africa','French West Africa','French Equatorial Africa','Belgian Congo Kenya','Italian East Africa','French Madagascar'],
 britain:['United Kingdom','Eastern Canada','Iceland'],
 reich:['Germany','Western Europe','Southern Europe','Norway Finland','Eastern Europe'],
 eastf:['Ukraine','West Russia','Eastern Europe','Karelia','Caucasus'],
 jhome:['Japan','Iwo Jima','Okinawa','Manchuria','Coastal China'],
 crim:['Coastal China','Manchuria','Southeast Asia','Szechwan','Philippine Islands','Borneo','East Indies','India']};
/* doctrine: m = multipliers on target groups, base = multiplier elsewhere, buy = template preferences, tp = transports wanted, fleet = pull of enemy fleets, home = garrison strictness */
const DOC={
 3:{russia:{n:'Russia push',m:{ussr:2.6,seasia:.7,isles:.5,pac:.15,usa:.05},buy:['trans','mix','inf'],tp:3,fleet:.4},
  seasia:{n:'Southeast Asia',m:{seasia:2.4,isles:1.1,ussr:.6,pac:.15,usa:.05},buy:['trans','mix','inf'],tp:3,fleet:.5},
  shield:{n:'Island shield',m:{pac:1.6,isles:1.6,seasia:.7,ussr:.25,usa:.1},buy:['navy','air','trans'],tp:2,fleet:1.6,home:1.3},
  turtle:{n:'Coast, then turtle',m:{crim:2,ussr:.2,pac:.1,usa:.02},buy:['trans','inf','air'],tp:2,fleet:.4,home:1.8,turtle:7},
  pincer:{n:'Joint pincer on Moscow',m:{ussr:2.2,seasia:1.6,isles:.4,pac:.1,usa:.05},buy:['air','mix','trans'],tp:2,fleet:.3,aid:true},
  economy:{n:'Economy first',m:{isles:2.6,seasia:1.4,ussr:.5,pac:.5,usa:.05},buy:['trans','inf','mix'],tp:3,fleet:.5,careful:true},
  decisive:{n:'Decisive fleet battle',m:{pac:2.6,isles:1.2,usa:.7,seasia:.5,ussr:.2},buy:['navy','sub','air'],tp:2,fleet:3},
  feint:{n:'Threaten America',m:{usa:1.6,pac:2.2,isles:.8,seasia:.7,ussr:.4},buy:['trans','navy','mix'],tp:3,fleet:1.4},
  flex:{n:'Opportunist',m:{},buy:['mix','trans','air'],tp:3,fleet:.8}},
 1:{moscow:{n:'Drive on Moscow',m:{ussr:2.2,africa:.4,britain:.3},buy:['mix','inf'],tp:1,fleet:.5},
  economy:{n:'Strangle Soviet income',m:{eastf:2.2,ussr:1.1,africa:.6,britain:.2},buy:['inf','mix'],tp:1,fleet:.5,careful:true},
  africa:{n:'Suez and Middle East',m:{africa:2.4,ussr:1,britain:.3},buy:['mix','trans','inf'],tp:2,fleet:.7},
  sealion:{n:'Invade Britain',m:{britain:3,ussr:.6,africa:.4},buy:['trans','air','navy'],tp:3,fleet:1.4},
  fortress:{n:'Fortress Europe',m:{eastf:1.2,ussr:.5,africa:.3,britain:.1},buy:['inf','air'],tp:1,fleet:.4,home:1.7},
  flex:{n:'Opportunist',m:{},buy:['mix','inf','air'],tp:1,fleet:.7}},
 0:{hold:{n:'Hold and trade',m:{eastf:1.6,reich:.5,jhome:.4},buy:['inf','mix'],tp:0,fleet:.1,home:1.3},
  counter:{n:'Counter-attack west',m:{eastf:2.2,reich:1.6,jhome:.3},buy:['mix','inf'],tp:0,fleet:.1},
  redoubt:{n:'Moscow redoubt',m:{eastf:.7,reich:.2,jhome:.2},buy:['inf'],tp:0,fleet:.1,home:1.9},
  east:{n:'Pressure Japan by land',m:{jhome:2,seasia:1.6,eastf:1},buy:['inf','mix'],tp:0,fleet:.1}},
 2:{india:{n:'Hold India',m:{seasia:2,jhome:.8,reich:.7,africa:1.3},buy:['inf','air','trans'],tp:2,fleet:.7,east:true},
  europe:{n:'Second front',m:{reich:2.2,africa:1.2,seasia:.6},buy:['trans','navy','inf'],tp:3,fleet:.9},
  aid:{n:'Prop up Moscow',m:{ussr:1.6,reich:.9,africa:.8},buy:['air','inf'],tp:1,fleet:.4,aid:true},
  africa:{n:'Secure Africa and Suez',m:{africa:2.4,reich:.7,seasia:1},buy:['trans','inf','mix'],tp:2,fleet:.7}},
 4:{pacific:{n:'Pacific first',m:{jhome:2.4,isles:1.8,pac:1.4,reich:.4,seasia:1.2},buy:['navy','trans','air'],tp:3,fleet:2},
  europe:{n:'Europe first',m:{reich:2.4,africa:1.6,jhome:.4,isles:.4},buy:['trans','inf','navy'],tp:4,fleet:.8},
  split:{n:'Two-front war',m:{reich:1.3,africa:1.1,jhome:1.3,isles:1.2},buy:['trans','navy','mix'],tp:4,fleet:1.1},
  aid:{n:'Prop up Moscow',m:{ussr:1.8,reich:1,seasia:1.2},buy:['air','trans','inf'],tp:3,fleet:.7,aid:true}}};
const WT=[];for(let p=0;p<NP;p++){WT.push({});for(const k in DOC[p]){const d=DOC[p][k],w=new Float32Array(NL).fill(1),set=new Uint8Array(NL);for(const g in d.m)for(const t of G[g]){const i=id[t];w[i]=set[i]?Math.max(w[i],d.m[g]):d.m[g];set[i]=1}WT[p][k]=w}}
const PORT=new Uint8Array(NL);for(const t of ['Eastern Canada','Western Europe','Norway Finland','Anglo-Egypt Sudan','Manchuria','Southeast Asia'])PORT[id[t]]=1;
const STAGE=new Uint8Array(NL);for(const t of ['Midway','Hawaiian Islands','Gibraltar','Iceland','Philippine Islands','Borneo','East Indies','Okinawa'])STAGE[id[t]]=1;
const DEFAULT={0:'hold',1:'moscow',2:'india',3:'seasia',4:'split'};
let HOLD=+(typeof process!=='undefined'&&process.env.HOLD||.8);
const zero=()=>new Uint8Array(NT);
const tmpA=zero(),tmpD=zero();
/* worst single-power attack enemies of side sd could make on space s ; returns {win,al,dl,e} against defenders def */
/* Who can really be landed on s next turn: each transport must reach a loading zone with its own troops beside it, then an unloading zone next to s, within 2 moves, around closed canals and hostile warships. u: force over unguarded zones, zs: those zones; g: force if it must first beat the warships guarding the shore, p: its odds of doing that. */
let RX=0;
function landing(S,s,e,C){const key=e*NL+s;if(C.land[key]!==undefined)return C.land[key];const es=SIDE[e];if(!C.ship[e]){const reach=C.lk[es]||(C.lk[es]=linker(S,es));C.ship[e]=C.tp[e].map(([q,m])=>{const z=new Map(),d1=reach(q);for(const ld of [q,...seaAdj[q],...TWO[q]])if(d1[ld]<=2&&!E.hostile(S,ld,es)){const L=coast[ld].filter(l=>S.u[ix(l,e,INF)]+S.u[ix(l,e,TANK)]>0);if(!L.length)continue;const d2=reach(ld);for(const y of [ld,...seaAdj[ld],...TWO[ld]])if(d1[ld]+d2[y]<=2){let t=z.get(y);if(!t)z.set(y,t=new Set());for(const l of L)t.add(l)}}return{q,m,z}})}
 const R={u:null,g:null,p:0,zs:[],from:[]};const near=C.ship[e].filter(h=>coast[s].some(z=>h.z.has(z)));if(near.length){const guard=z=>E.hostile(S,z,es);
  const fill=ok=>{const left=new Map(),v=[0,0],from=[];for(const h of near){const L=new Set();for(const z of coast[s])if(ok(z)&&h.z.has(z))for(const l of h.z.get(z))L.add(l);for(let i=0;i<h.m;i++){let got=0,tk=0;for(const k of [TANK,INF])for(const l of L){const w=l*NT+k;let n=left.has(w)?left.get(w):S.u[ix(l,e,k)];while(n>0&&got<2&&(k===INF||!tk)){n--;got++;if(k===TANK)tk=1;v[k]++;from.push([k,l,h.q])}left.set(w,n)}}}return v[0]+v[1]?{v,from}:null};
  const U=fill(z=>!guard(z));if(U){R.u=U.v;R.from=U.from;R.zs=coast[s].filter(z=>!guard(z)&&near.some(h=>h.z.has(z)))}
  if(coast[s].some(z=>guard(z)&&near.some(h=>h.z.has(z)))){const G=fill(()=>true);if(G&&(!U||G.v[0]+G.v[1]>U.v[0]+U.v[1])){let p=0;for(const z of coast[s])if(guard(z)&&near.some(h=>h.z.has(z))){const a=zero();for(const q of [z,...seaAdj[z],...TWO[z]])for(const k of [SUB,DD,CV,BB])a[k]+=S.u[ix(q,e,k)];for(const[q,k,n]of C.air[e])if(air[q*N+z]+1<=MOV[k])a[k]+=n;let n=0;for(let k=0;k<NT;k++)n+=a[k];if(n)p=Math.max(p,E.odds(a,E.sumSide(S,z,1-es,zero()),true,false).win)}if(p>.02){R.g=G.v;R.p=p;if(!U)R.from=G.from}}}}
 return C.land[key]=R}
/* sea zones where one warship would stop every unopposed landing on t: on the way in, or off the beach. Returns [zone, risk to t that remains, since the ship can be sunk first] */
function shutters(S,t,sd,C){const ok=[],es=[];for(let e=0;e<NP;e++)if(SIDE[e]!==sd&&landing(S,t,e,C).u)es.push(e);if(!es.length)return ok;const cand=new Set();for(const z of coast[t]){cand.add(z);for(const y of seaAdj[z])cand.add(y)}let me=0;while(SIDE[me]!==sd)me++;for(const z of cand){if(E.hostile(S,z,sd)||E.hostile(S,z,1-sd))continue;const i=ix(z,me,DD);S.u[i]++;const D={...C,land:[],ship:[],lk:[]};let open=false;for(const e of es)if(landing(S,t,e,D).u){open=true;break}if(!open)ok.push([z,threatOn(S,t,sd,E.sumSide(S,t,sd,zero()),D).win]);S.u[i]--}return ok.sort((a,b)=>a[1]-b[1])}
/* the roads to t: how many turns until enemy e could strike it, by land and by sea, and what the road runs through */
function roads(S,t,e){const es=SIDE[e],R={land:null,sea:null};{const par=new Map([[t,-1]]),q=[[t,0]];for(let h=0;h<q.length&&!R.land;h++){const[a,d]=q[h];for(const n of landAdj[a])if(!par.has(n)){par.set(n,a);if(S.u[ix(n,e,INF)]+S.u[ix(n,e,TANK)]){const via=[];for(let x=a;x!==t;x=par.get(x))via.push(x);R.land={n:d+1,from:n,via};break}q.push([n,d+1])}}}
 const Q={pan:SIDE[S.own[id['Central America']]]===es,suez:SIDE[S.own[id['Anglo-Egypt Sudan']]]===es&&SIDE[S.own[id['Middle East']]]===es},bfs=src=>{const d=new Int16Array(N).fill(99),p=new Int16Array(N).fill(-1),q=[src];d[src]=0;for(let h=0;h<q.length;h++){const a=q[h];if(a!==src&&E.hostile(S,a,es))continue;for(const b of seaAdj[a])if(d[b]===99&&E.canal(Q,a,b)){d[b]=d[a]+1;p[b]=a;q.push(b)}}return{d,p}};
 const load=[];for(let z=NL;z<N;z++)if(!E.hostile(S,z,es)&&coast[z].some(l=>S.u[ix(l,e,INF)]+S.u[ix(l,e,TANK)]))load.push(z);const B=new Map(),bf=z=>B.get(z)||(B.set(z,bfs(z)),B.get(z));let best=99;
 for(let z=NL;z<N;z++)if(S.u[ix(z,e,TP)]){const a=bf(z);for(const ld of load)if(a.d[ld]<99&&a.d[ld]<=best){const b=bf(ld);for(const y of coast[t]){const k=a.d[ld]+b.d[y];if(k<best){best=k;const via=[];for(let x=y;x!==-1;x=b.p[x])via.push(x);R.sea={n:Math.max(1,Math.ceil(k/2)),from:ld,via,tp:z,troops:coast[ld].filter(l=>S.u[ix(l,e,INF)]+S.u[ix(l,e,TANK)])}}}}}
 return R}
function threatOn(S,s,sd,def,C,only){let worst=0,who=-1,best=null;
 for(let e=0;e<NP;e++)if(SIDE[e]!==sd&&(only===undefined||only===e)){const a=tmpA;a.fill(0);let land=0;
  if(!isSea(s)){for(const n of landAdj[s]){const b=ix(n,e,0);a[INF]+=S.u[b];a[TANK]+=S.u[b+TANK];
     if(SIDE[S.own[n]]!==sd||!FAC[n]&&sideAny(S,n,sd)===0)for(const n2 of landAdj[n])if(n2!==s&&!landAdj[s].includes(n2))a[TANK]+=S.u[ix(n2,e,TANK)]}
   if(C.rx){const L=landing(S,s,e,C);const base=[a[INF],a[TANK]];let bw=0,bo=null;for(const[v,f]of [[L.u,1],[L.g,L.p]]){if(!v&&(f!==1||L.u))continue;a.fill(0);a[INF]=base[0]+(v?v[0]:0);a[TANK]=base[1]+(v?v[1]:0);if(!(a[INF]+a[TANK]))continue;for(const q of C.air[e])if(air[q[0]*N+s]+1<=MOV[q[1]])a[q[1]]+=q[2];const o=E.odds(a,def,false,false);if(!bo||o.win*f>bw){bw=o.win*f;bo=o}}if(bo&&(bw>worst||(bw===worst&&!best))){worst=bw;who=e;best=bo}continue}
   let tp=0;for(const z of coast[s])for(let i=0;i<C.tp[e].length;i++){const q=C.tp[e][i];if(q[0]===z||seaAdj[z].includes(q[0])||q[2].includes(z)){tp+=q[1]}}
   tp=Math.min(tp,C.tpn[e]);if(tp&&C.cargo[e]){const c=Math.min(2*tp,C.cargo[e]);a[INF]+=Math.ceil(c/2);a[C.tanks[e]?TANK:INF]+=Math.floor(c/2)}
   land=a[INF]+a[TANK];if(!land)continue}
  else{for(const q of [s,...seaAdj[s]]){const b=ix(q,e,0);for(const t of [SUB,DD,CV,BB])a[t]+=S.u[b+t]}for(const q of C.two[s]){const b=ix(q,e,0);for(const t of [SUB,DD,CV,BB])a[t]+=S.u[b+t]}}
  for(const q of C.air[e]){const d=air[q[0]*N+s];if(d+1<=MOV[q[1]])a[q[1]]+=q[2]}
  let any=0;for(let t=0;t<NT;t++)any+=a[t];if(!any)continue;
  const o=E.odds(a,def,isSea(s),false);if(o.win>worst||(o.win===worst&&!best)){worst=o.win;who=e;best=o}}
 return{win:worst,e:who,o:best}}
function sideAny(S,s,sd){for(let p=0;p<NP;p++)if(SIDE[p]===sd){const b=ix(s,p,0);for(let t=0;t<NT;t++)if(S.u[b+t])return 1}return 0}
const TWO=[];for(let s=0;s<N;s++){const r=new Set();if(isSea(s))for(const a of seaAdj[s])for(const b of seaAdj[a])if(b!==s&&!seaAdj[s].includes(b)&&!((a===id.SZ12&&b===id.SZ19)||(a===id.SZ19&&b===id.SZ12)))r.add(b);TWO.push([...r])}
function context(S,rx){const C={rx:rx===undefined?RX:rx?1:0,land:[],ship:[],lk:[],air:[],tp:[],tpn:[],cargo:[],tanks:[],two:TWO};for(let e=0;e<NP;e++){const A=[],Tp=[];let n=0,c=0,tk=0;for(let s=0;s<N;s++){const b=ix(s,e,0);if(S.u[b+FTR])A.push([s,FTR,S.u[b+FTR]]);if(S.u[b+BMB])A.push([s,BMB,S.u[b+BMB]]);if(S.u[b+TP]){Tp.push([s,S.u[b+TP],TWO[s]]);n+=S.u[b+TP]}if(!isSea(s)&&coast[s].length){c+=S.u[b]+S.u[b+TANK];tk+=S.u[b+TANK]}}C.air.push(A);C.tp.push(Tp);C.tpn.push(n);C.cargo.push(c);C.tanks.push(tk)}return C}

/* ===== planning layer added in version 2. Every part has a switch in brain.x: seq, econ, op, fit ===== */
const vsum=v=>{let n=0;for(let k=0;k<NT;k++)n+=v[k];return n},vval=v=>{let n=0;for(let k=0;k<NT;k++)n+=v[k]*COST[k];return n};
/* several enemies striking one after another: each later attack meets what the earlier one left */
function threatSeq(S,s,sd,def,C){const r=[];for(let e=0;e<NP;e++)if(SIDE[e]!==sd){const x=threatOn(S,s,sd,def,C,e);if(x.o)r.push([e,x])}
 if(!r.length)return{win:0,e:-1,o:null,by:[]};r.sort((a,b)=>b[1].win-a[1].win);let hold=1,d=def.slice();const by=[];const tot=vval(def)||1;let left=1;
 for(const[e,x0]of r){const x=left<.999?threatOn(S,s,sd,d,C,e):x0;by.push([e,x0.win]);hold*=1-x.win;if(x.o){left=Math.max(0,left-(1-x.win?x.o.dl/tot:0)*.8);for(let k=0;k<NT;k++)d[k]=Math.round(def[k]*left)}if(!vsum(d))break}
 return{win:1-hold,e:r[0][0],o:r[0][1].o,by}}
/* a richer side can accept even trades, a poorer one cannot: scale on own losses from the two sides' incomes */
function econScale(S,sd){const i=[0,0];for(let p=0;p<NP;p++)if(E.capHeld(S,p))i[SIDE[p]]+=E.income(S,p);return Math.max(.72,Math.min(1.3,Math.pow((i[1-sd]+4)/(i[sd]+4),.5)))}
const sea2=(()=>{const m=new Uint8Array(N*N).fill(9);for(let a=NL;a<N;a++){m[a*N+a]=0;for(const b of seaAdj[a])m[a*N+b]=1;for(const b of TWO[a])if(m[a*N+b]===9)m[a*N+b]=2}return m})();
/* can troops standing in a be landed on t within one turn? canals count only while friendly; zones held by enemy warships cannot be crossed */
function linker(S,sd){const Q={pan:SIDE[S.own[id['Central America']]]===sd,suez:SIDE[S.own[id['Anglo-Egypt Sudan']]]===sd&&SIDE[S.own[id['Middle East']]]===sd},hos=new Uint8Array(N);for(let z=NL;z<N;z++)hos[z]=E.hostile(S,z,sd)?1:0;const reach=[];
 return z=>{if(reach[z])return reach[z];const d=new Uint8Array(N).fill(9);d[z]=0;if(!hos[z])for(const a of seaAdj[z])if(E.canal(Q,z,a)){d[a]=1}if(!hos[z])for(const a of seaAdj[z])if(d[a]===1&&!hos[a])for(const b of seaAdj[a])if(d[b]===9&&E.canal(Q,a,b))d[b]=2;return reach[z]=d}}
/* A campaign: gather at base a, then land on t. Looks at what the garrison will be by the time the force is ready. */
function campaigns(S,p,P,C,n){const sd=SIDE[p],out=[];if(p===0||!E.capHeld(S,p))return out;const inc=Math.max(6,E.income(S,p));const reach=linker(S,sd);let ships=0;const tpz=[];for(let z=NL;z<N;z++){if(S.u[ix(z,p,TP)])tpz.push([z,S.u[ix(z,p,TP)]]);ships+=S.u[ix(z,p,DD)]+S.u[ix(z,p,CV)]+2*S.u[ix(z,p,BB)]}
 const home=[];for(let f=0;f<NL;f++)if(FAC[f]&&S.own[f]===p)home.push(f);if(!home.length)return out;
 const bases=[];for(let a=0;a<NL;a++)if(SIDE[S.own[a]]===sd&&coast[a].length){let h=99;for(const f of home)h=Math.min(h,SD[f*N+a]);let near=0;for(let l=0;l<NL;l++){const x=SD[l*N+a];if(x<=2.2)near+=(S.u[ix(l,p,INF)]+S.u[ix(l,p,TANK)])*(x<=1?1:.5)}if(h<6)bases.push([a,h,near])}
 for(let t=0;t<NL;t++)if(SIDE[S.own[t]]!==sd&&coast[t].length){let val=P.W[t]+.3*Math.min(26,P.F[t]);if(val<2.5)continue;let b=null;for(const x of bases)if(x[0]!==t&&coast[x[0]].some(z=>{const d=reach(z);return coast[t].some(y=>d[y]<=2)})&&!landAdj[x[0]].includes(t)){const q=x[1]*1.5-Math.min(8,x[2])*.5;if(!b||q<b[1])b=[x,q]}if(!b)continue;
  const[a,h,near]=b[0],eta=Math.ceil(h/1.4),g=E.sumSide(S,t,1-sd,zero());let grow=0;for(const m of landAdj[t])if(SIDE[S.own[m]]!==sd)grow+=.25*(S.u[ix(m,S.own[m],INF)]+S.u[ix(m,S.own[m],TANK)]);if(FAC[t])grow+=Math.min(IPC[t],3)*.5*Math.min(3,eta+1);g[INF]+=Math.round(Math.min(5,grow));
  const f=zero();for(const[s,k,c]of C.air[p])if(air[s*N+t]<=6)f[k]+=c;f[FTR]=Math.min(4,f[FTR]);let need=2,win=0;for(;need<=14;need+=2){f[INF]=need/2;f[TANK]=need/2;win=E.odds(f,g,false,true).win;if(win>=.72)break}if(win<.5)continue;need=Math.min(14,need);
  let tps=0;for(const[z,c]of tpz){let d=99;for(const y of coast[a])d=Math.min(d,SD[z*N+y]);tps+=c*(d<=1.3?1:d<=2.6?.6:0)}
  const cL=zero();cL[INF]=Math.max(1,Math.round(need*.3));cL[TANK]=Math.max(1,Math.round(need*.35));const back=threatOn(S,t,sd,cL,C).win;
  const lack=Math.max(0,Math.round(need/2-tps)),short=Math.max(0,need-near),time=Math.max(near>=need?0:eta,(lack*COST[TP]+short*4)/inc);
  let av=0;for(const z of coast[t]){let v=0;for(let q=0;q<NP;q++)if(SIDE[q]!==sd)for(const k of [DD,CV,BB,SUB])v+=S.u[ix(z,q,k)];av=av?Math.min(av,v+1):v+1}
  const sc=val*win*(1-.45*back)/(1+.3*time)-.35*need*(1-win)-.6*Math.max(0,av-1-ships*.5);if(sc>1)out.push({t,a,need,lack,time:+time.toFixed(1),win,sc})}
 return out.sort((x,y)=>y.sc-x.sc).slice(0,n||1)}
/* the battles that matter next, used to choose units that fit them */
function fitBuy(S,T,P,C,op){const p=T.p,sd=SIDE[p],out=zero();if(!E.capHeld(S,p))return out;let ipc=S.ipc[p],slots=0,sea=false;for(let t=0;t<NL;t++)if(FAC[t]&&S.own[t]===p){slots+=IPC[t];if(coast[t].length)sea=true}if(p===0)sea=false;const B=[];
 const cap=CAP[p];for(let t=0;t<NL;t++)if(SIDE[S.own[t]]===sd&&(t===cap||S.own[t]===p&&IPC[t]&&(FAC[t]||landAdj[t].some(n=>SIDE[S.own[n]]!==sd)))){const d=E.sumSide(S,t,sd,zero());for(let e=0;e<NP;e++)if(SIDE[e]!==sd){const x=threatOn(S,t,sd,d,C,e);if(x.win>.05)B.push({k:'d',t,e,d,v:(t===cap?45:3*IPC[t]+6*FAC[t])})}}
 const tg=[];for(let t=0;t<NL;t++)if(P.W[t]>1.5&&SIDE[S.own[t]]!==sd&&(op&&op.t===t||landAdj[t].some(n=>SIDE[S.own[n]]===sd)))tg.push([t,P.W[t]*(op&&op.t===t?1.6:1)]);tg.sort((a,b)=>b[1]-a[1]);
 for(const[t,v]of tg.slice(0,3)){const a=zero();for(let s=0;s<NL;s++)if(SD[s*N+t]<=2.3||op&&op.t===t&&SD[s*N+op.a]<=1.1)for(const k of [INF,TANK])a[k]+=S.u[ix(s,p,k)];for(const[s,k,c]of C.air[p])if(air[s*N+t]<=4)a[k]+=c;B.push({k:'a',t,a,d:E.sumSide(S,t,1-sd,zero()),v:Math.min(30,v)})}
 if(sea){let bz=-1,bv=0;for(let z=NL;z<N;z++){let v=0;for(const k of [DD,TP,CV,BB,SUB])v+=S.u[ix(z,p,k)]*COST[k];if(v>bv){bv=v;bz=z}}if(bz>=0){const d=E.sumSide(S,bz,sd,zero());for(let e=0;e<NP;e++)if(SIDE[e]!==sd&&threatOn(S,bz,sd,d,C,e).win>.05)B.push({k:'s',t:bz,e,d,v:bv*.5})}}
 const chance=(b,add)=>{if(b.k==='a'){const a=b.a.slice();for(const k of [INF,TANK,FTR,BMB])a[k]+=add[k];return vsum(a)?E.odds(a,b.d,false,true).win:0}const d=b.d.slice();if(b.k==='d')for(const k of [INF,TANK,FTR,BMB])d[k]+=add[k];else{for(const k of [SUB,DD,CV,BB])d[k]+=add[k];d[FTR]+=Math.min(add[FTR],2*add[CV])}return 1-threatOn(S,b.t,sd,d,C,b.e).win};
 if(op&&sea&&op.lack>0){const n=Math.min(2,op.lack,Math.floor(ipc/7),slots-1);if(n>0){out[TP]+=n;ipc-=7*n;slots-=n}}
 let base=B.map(b=>chance(b,out));const opts=[INF,TANK,FTR].concat(sea?[DD,SUB]:[]);
 while(slots>0&&ipc>=3){let best=null;for(const k of opts)if(COST[k]<=ipc){out[k]++;let g=0;const c=B.map((b,i)=>{const x=chance(b,out);g+=(x-base[i])*b.v;return x});out[k]--;const perSlot=ipc/COST[k]>slots?.6:1;const r=(g+.12*(k===INF?2:k===TANK?3.4:k===FTR?5:2.5))/Math.pow(COST[k],perSlot);if(!best||r>best.r)best={k,r,c}}if(!best)break;out[best.k]++;ipc-=COST[best.k];slots--;base=best.c}
 while(ipc>=3&&out[INF]){out[INF]--;if(ipc>=7){out[FTR]++;ipc-=7}else{out[TANK]++;ipc-=3}}
 return out}
/* what the enemy can hit next turn, and how likely it is to fall */
function risks(S,p,op,rx){const sd=SIDE[p],C=context(S,rx),r=[];for(let t=0;t<NL;t++)if(SIDE[S.own[t]]===sd&&(S.own[t]===p||ORIG[t]===p)&&(t===CAP[p]||IPC[t]||FAC[t]||op&&op.a===t)){const x=threatSeq(S,t,sd,E.sumSide(S,t,sd,zero()),C);if(x.win>=.03)r.push([t,x.e,Math.round(100*x.win),+((t===CAP[p]?30:0)+3*IPC[t]+4*FAC[t]).toFixed(0)])}return r.sort((a,b)=>b[2]*b[3]-a[2]*a[3]).slice(0,6)}

function plan(S,p,docKey,aggr,focus,strict){const d=DOC[p][docKey],sd=SIDE[p];let w=WT[p][docKey];
 if(strict)w=w.map(x=>x>1?Math.pow(x,1.5):x===1&&!Object.keys(d.m).length?1:x*.3); // a strict plan mostly ignores targets outside its theater
 if(focus){w=w.slice();for(const k in focus)if(id[k]<NL)w[id[k]]=Math.max(.02,Math.min(6,focus[k]))}let turtling=false;
 if(d.turtle){let h=0;for(const t of G.crim)if(SIDE[S.own[id[t]]]===sd)h++;turtling=h>=d.turtle||S.round>=6}
 const W=new Float32Array(NL),F=new Float32Array(N),close=new Uint8Array(NL);
 // one capital from victory: the remaining capitals outrank the doctrine
 {const need=sd?[0,2,4]:[1,3];let got=0;for(const q of need)if(SIDE[S.own[CAP[q]]]===sd)got++;if(got>=1)for(const q of need)if(SIDE[S.own[CAP[q]]]!==sd)close[CAP[q]]=1}
 for(let t=0;t<NL;t++)if(SIDE[S.own[t]]!==sd){let v=2*IPC[t]+3*FAC[t]+.25;for(let q=0;q<NP;q++)if(CAP[q]===t)v+=ORIG[t]===q&&SIDE[q]!==sd?14:16;let ww=w[t];if(close[t])ww=Math.max(1.6,ww*1.6);W[t]=v*ww*(turtling&&!close[t]?.35:1)}
  else if(ORIG[t]!==p&&FAC[t]&&d.aid&&t===CAP[ORIG[t]])W[t]=12;
 for(let t=0;t<NL;t++)if(W[t]>0){const b=t*N,x=W[t];for(let s=0;s<N;s++)F[s]+=x*DEC[b+s]}
 // a landmass with no enemy on it is only a staging area: gather at factories and forward ports, not dead ends
 {const seen=new Uint8Array(NL);for(let t=0;t<NL;t++)if(!seen[t]&&SIDE[S.own[t]]===sd){const q=[t];seen[t]=1;let hot=false;for(let h=0;h<q.length;h++)for(const n of landAdj[q[h]]){if(SIDE[S.own[n]]!==sd)hot=true;else if(!seen[n]){seen[n]=1;q.push(n)}}
  if(!hot){let tp=0;for(let z=NL;z<N;z++)tp+=S.u[ix(z,p,TP)];for(const x of q){if(STAGE[x])F[x]*=tp>1?1:.3;else if(!(FAC[x]||PORT[x])||q.length===1&&!FAC[x])F[x]*=.2}}}}
 const cl=[];for(let t=0;t<NL;t++)if(close[t])cl.push(t);
 return{d,w,W,F,turtling,aggr,close:cl,strict}}

const TEMPL=['inf','mix','trans','air','navy','sub'];
function chooseBuy(S,T,P,tmpl,C,X,op){if(tmpl==='fit')return fitBuy(S,T,P,C,op);const TH=X&&X.seq?threatSeq:threatOn;const p=T.p,out=zero();if(!E.capHeld(S,p))return out;let ipc=S.ipc[p],slots=0,facs=[],seaOK=false;
 for(let t=0;t<NL;t++)if(FAC[t]&&S.own[t]===p){facs.push(t);slots+=IPC[t];if(coast[t].length)seaOK=true}
 if(p===0||(p===2&&S.own[CAP[2]]!==2))seaOK=false;
 const add=(t,n)=>{n=Math.min(n===undefined?99:n,Math.floor(ipc/COST[t]),slots);if(n<=0)return 0;out[t]+=n;ipc-=n*COST[t];slots-=n;return n};
 // capital first
 const c=CAP[p],def=E.sumSide(S,c,SIDE[p],zero());let guard=0;const lim=(P.d.home?.1:.22)/(P.d.home||1)*(1.3-.6*P.aggr);
 const capSlots=IPC[c];while(guard<capSlots&&TH(S,c,SIDE[p],def,C).win>lim&&add(INF,1)){def[INF]++;guard++}
 let tps=0;for(let s=NL;s<N;s++)tps+=S.u[ix(s,p,TP)];
 if(tmpl==='trans'&&seaOK){const cg=idle(S,p).units;const inv=P.close.some(t=>coast[t].length);const want=Math.max(P.d.tp,Math.min(inv?10:p===1?3:7,Math.ceil(cg/(inv?2:2.6))));if(tps<want)add(TP,Math.min(want-tps,inv?4:ipc>=17?2:1));if(ipc>=9&&slots>1&&cg>2)add(TANK,1);add(INF);}
 else if(tmpl==='op'&&seaOK&&op){const slow=Math.max(1,slots>4?3:2);if(op.lack>0)add(TP,Math.min(op.lack,slow));let esc=0;for(let z=NL;z<N;z++)esc+=S.u[ix(z,p,DD)]+S.u[ix(z,p,CV)]*2+S.u[ix(z,p,BB)]*3;if(esc<2&&ipc>=11)add(DD,1);const w=Math.max(0,Math.floor((ipc-3*slots)/3));if(w>0)add(TANK,Math.min(w,Math.ceil(slots/2)));add(INF)}
 else if(tmpl==='air'){add(FTR,ipc>=10?1:0);add(INF)}
 else if(tmpl==='navy'&&seaOK){let ftr=0,cv=0;for(let s=NL;s<N;s++){ftr+=S.u[ix(s,p,FTR)];cv+=S.u[ix(s,p,CV)]}
   if(ipc>=26)add(CV,1);if(ipc>=20&&cv*2>ftr)add(FTR,1);if(ipc>=16&&S.round%2)add(BB,1);add(DD,1);add(SUB,1);add(INF)}
 else if(tmpl==='sub'&&seaOK){add(SUB,2);add(INF)}
 else if(tmpl==='mix'){const n=Math.floor(ipc/9);add(TANK,Math.max(1,Math.min(n,Math.floor(slots/2)||1)));add(INF)}
 else add(INF);
 // factory slots are scarce: spend spare money on better units instead of leaving it idle
 while(slots===0||ipc>=3){let up=false;if(out[INF]&&ipc>=7){out[INF]--;out[FTR]++;ipc-=7;up=true}else if(out[INF]&&ipc>=3&&slots===0){out[INF]--;out[TANK]++;ipc-=3;up=true}if(!up)break}
 return out}

function run(S,brain,rec){ // plays the whole turn for S.turn
 const p=S.turn,T=E.beginTurn(S),sd=T.sd,aggr=brain.aggr,P=plan(S,p,brain.doc,aggr,brain.focus,brain.strict),C=context(S,brain.x&&brain.x.reach||0),H=brain.hooks||null,X=brain.x||null;let op=null;if(X&&X.op&&brain.op!==null&&(X.op!==2||brain.op)){const L=campaigns(S,p,P,C,60);if(brain.op)op=L.find(o=>o.t===brain.op.t)||null;if(!op)op=L[0]||null}if(rec&&X){rec.risk0=risks(S,p,op,X.reach||0);rec.op=op}const say=rec?rec.moves:null;
 const buyL=chooseBuy(S,T,P,brain.tmpl||(P.close.length&&P.d.buy.includes('trans')===false&&p===1?'trans':P.d.buy[0]),C,X,op);
 if(H&&H.buy)buyL.set(H.buy);
 let er=E.buy(S,T,buyL);if(er)throw Error('buy '+er);if(rec)rec.buy=Array.from(buyL);
 T.willCV={};
 // garrison lock on capital
 const cap=CAP[p],lock=new Uint8Array(N*NT);
 if(S.own[cap]===p){const def=E.sumSide(S,cap,sd,zero());for(let t=0;t<4;t++)def[t]-=S.u[ix(cap,p,t)];def[INF]+=Math.min(buyL[INF],IPC[cap]);def[TANK]+=Math.min(buyL[TANK],Math.max(0,IPC[cap]-buyL[INF]));
  const TH=X&&X.seq?threatSeq:threatOn;const lim=.1/(P.d.home||1)*(1.4-.8*aggr);const need=siege(S,cap,sd,true)*HOLD*(P.d.home||.85)*(1.25-.5*aggr);const pips=d=>2.3*d[INF]+3.3*d[TANK]+4.5*d[FTR]+d[BMB];for(const t of [INF,FTR,TANK])for(let n=S.u[ix(cap,p,t)];n>0;n--){if(pips(def)>=need&&TH(S,cap,sd,def,C).win<=lim)break;def[t]++;lock[cap*NT+t]++}}
 const free=(s,t)=>Math.max(0,T.fresh[s*NT+t]-lock[s*NT+t]);
 /* ---- combat ---- */
 const landD=new Uint8Array(N).fill(99);const cvAt=[];for(let s=NL;s<N;s++)if(S.u[ix(s,p,CV)])cvAt.push(s);
 for(let s=0;s<N;s++){for(let t=0;t<NL;t++)if(SIDE[T.start[t]]===sd&&air[s*N+t]<landD[s])landD[s]=air[s*N+t]}
 const cvD=s=>{let b=99;for(const z of cvAt)if(air[s*N+z]<b)b=air[s*N+z];return b};
 const airList=[];for(let s=0;s<N;s++)for(const t of [FTR,BMB])if(T.fresh[s*NT+t])airList.push([s,t]);
 const tpList=[];for(let s=NL;s<N;s++)if(T.fresh[s*NT+TP])tpList.push(s);
 const minWin=.78-.3*aggr,averse=(1.3-.55*aggr)*(X&&X.econ?(X.econ===2?Math.min(1,econScale(S,sd)):econScale(S,sd)):1),done=new Set(),seaWon=new Set();
 const capV=t=>{let v=3*IPC[t]+4*FAC[t]+.3;for(let q=0;q<NP;q++)if(CAP[q]===t&&ORIG[t]===q)v+=SIDE[q]!==sd?26+S.ipc[q]:26;return v*(P.strict?Math.min(2.5,Math.max(.08,P.w[t])):Math.min(1.5,Math.max(.45,.5+.5*P.w[t])))*(P.turtling?.6:1)+(P.close.length?.34:.12)*Math.min(30,P.F[t])+(op&&op.t===t?3+.25*P.W[t]:0)};
 const amphFor=(t,used)=>{const r=[];const left={};const L=(l,k)=>free(l,k)-(left[l*NT+k]||0)-(used[l*NT+k]||0);
   for(const s0 of tpList){let n=T.fresh[s0*NT+TP]-(used[s0*NT+TP]||0);while(n-->0){let best=null;for(const to of coast[t]){const hos=E.hostile(S,to,sd);if(hos&&!seaWon.has(to))continue;
     for(const ld of [s0,...seaAdj[s0]]){if(E.hostile(S,ld,sd)||!E.canal(T,s0,ld)&&ld!==s0)continue;const dd=E.seaD(S,T,s0,ld)+E.seaD(S,T,ld,to);if(dd>2)continue;
      let cg=[];for(const k of [TANK,INF,INF]){if(cg.length===2)break;if(k===TANK&&cg.length)continue;let bl=-1;for(const l of coast[ld])if(l!==t&&!landAdj[t].includes(l)&&SIDE[S.own[l]]===sd&&L(l,k)-cg.filter(c=>c[0]===k&&c[1]===l).length>0&&(bl<0||P.F[l]<P.F[bl]))bl=l;if(bl>=0)cg.push([k,bl])}
      if(!cg.length)continue;const sc=cg.length*2+(cg[0][0]===TANK?1:0)-.1*dd;if(!best||sc>best.sc)best={sc,k:'amph',from:s0,load:ld,to,drop:t,cargo:cg}}}
     if(!best)break;r.push(best);for(const[k,l]of best.cargo)left[l*NT+k]=(left[l*NT+k]||0)+1}}
   return r};
 const evalTarget=t=>{ // returns best plan for this target
  const sea=isSea(t),def=E.sumSide(S,t,1-sd,zero());let nd=0;for(let k=0;k<NT;k++)nd+=def[k];
  const pool=[]; // {k,n,cost..., mv}
  if(!sea){for(const n of landAdj[t])if(SIDE[S.own[n]]===sd)for(const k of [INF,TANK]){for(let i=0,c=free(n,k);i<c;i++)pool.push({t:k,mv:{k:'land',u:k,n:1,from:n,to:t}})}
   for(const m of landAdj[t]){const ok=SIDE[S.own[m]]===sd||(!FAC[m]&&!sideAny(S,m,1-sd));if(ok)for(const n of landAdj[m])if(n!==t&&SIDE[S.own[n]]===sd&&!landAdj[t].includes(n)&&!pool.some(q=>q.mv.from===n&&q.mv.u===TANK))for(let i=0,c=free(n,TANK);i<c;i++)pool.push({t:TANK,mv:{k:'land',u:TANK,n:1,from:n,to:t,mid:m}})}
   if(tpList.length)for(const m of amphFor(t,{}))pool.push({t:m.cargo[0][0],amph:m})}
  else for(const z of [t,...seaAdj[t],...TWO[t]])for(const k of [SUB,DD,BB,CV]){const c=free(z,k);if(c&&E.seaD(S,T,z,t,k===SUB)<=2)for(let i=0;i<c;i++)pool.push({t:k,mv:{k:'sea',u:k,n:1,from:z,to:t}})}
  if(!sea&&!pool.length)return null;
  const airP=[];if(nd)for(const[s,k]of airList){const dd=air[s*N+t],lim=MOV[k]-dd;if(lim<0)continue;if(landD[t]<=lim||(k===FTR&&cvD(t)<=lim&&(isSea(s)||cvAt.length))){for(let i=0,c=free(s,k);i<c;i++)airP.push({t:k,mv:{k:'air',u:k,n:1,from:s,to:t}})}}
  if(!pool.length&&!airP.length)return null;
  const ord={[INF]:0,[SUB]:0,[DD]:1,[TANK]:2,[FTR]:1.5,[BMB]:3,[BB]:2.5,[CV]:4};
  const all=[...pool,...airP].sort((x,y)=>ord[x.t]-ord[y.t]||(x.amph?1:0)-(y.amph?1:0));
  if(!sea){const i=all.findIndex(q=>q.t<=TANK);if(i>0)all.unshift(all.splice(i,1)[0])}
  const a=zero();let best=null;const V=sea?0:capV(t);let fleetV=0;if(sea){let v=0;for(let k=0;k<NT;k++)v+=def[k]*COST[k];fleetV=v*.25*P.d.fleet;if(tpList.length)for(const l of coast[t])if(SIDE[S.own[l]]!==sd)fleetV=Math.max(fleetV,v*.25*P.d.fleet+Math.min(P.close.length?20:9,P.W[l]*.35))}
  if(!sea&&!nd){ // empty: walk in with the cheapest unit, more if it can be held
   const q=all[0];const L=zero();for(const x of(q.amph?q.amph.cargo:[[q.t]]))L[x[0]]++;const th=threatOn(S,t,sd,L,C);const sc=V-(th.win*(L[INF]*3+L[TANK]*6))*averse*.9-(q.amph?1.5:0);
   return{t,sc,win:1,use:[q],a:L}}
  for(let i=0;i<all.length;i++){const q=all[i];if(q.amph)for(const[k]of q.amph.cargo)a[k]++;else a[q.t]++;
   if(sea&&!a[DD]&&def[SUB]&&!(a[SUB]+a[BB]+a[CV]))continue;
   const o=E.odds(a,def,sea,!sea&&(IPC[t]>1||FAC[t]>0));if(o.win<.2)continue;
   let sc=o.dl-o.al*averse+o.win*(V+fleetV);
   if(!sea&&o.win>=.5){const L=zero();const lt=o.land;let li=Math.round(Math.min(a[INF],lt/3)),tk=Math.round(Math.max(0,lt-li*3)/6);L[INF]=li;L[TANK]=Math.min(a[TANK],tk);const th=threatOn(S,t,sd,L,C);sc-=th.win*o.win*(L[INF]*3+L[TANK]*6)*.9*averse+th.win*V*.35}
   if(sea&&o.win>=.5&&(a[CV]+a[BB]+a[DD]+a[SUB])){const L=a.slice();L[FTR]=Math.min(L[FTR],2*L[CV]);L[BMB]=0;let v=0;for(let k=0;k<NT;k++)v+=L[k]*COST[k];const th=threatOn(S,t,sd,L,C);sc-=Math.max(0,th.win*v*averse-(th.o?th.o.al*.7:0))}
   if(o.win<minWin)sc-=(minWin-o.win)*30;
   if(!best||sc>best.sc+.15)best={t,sc,win:o.win,use:all.slice(0,i+1),a:a.slice()}}
  return best};
 const targets=[];for(let t=0;t<NL;t++)if(SIDE[S.own[t]]!==sd)targets.push(t);for(let s=NL;s<N;s++)if(sideAny(S,s,1-sd))targets.push(s);
 let cache=new Map();
 if(H&&H.combat)H.combat(S,T,say);
 for(let it=0;it<(H&&!H.more?0:14);it++){let best=null;for(const t of targets)if(!done.has(t)){let r=cache.get(t);if(r===undefined){r=evalTarget(t);cache.set(t,r)}if(r&&r.sc>.4&&(!best||r.sc>best.sc))best=r}
  if(!best)break;done.add(best.t);
  for(const q of best.use){const m=q.amph||q.mv;if(!isSea(best.t)&&SIDE[S.own[best.t]]===sd)break;const e=E.combat(S,T,m);if(e){if(rec&&rec.err)rec.err.push(e+' '+JSON.stringify(m));continue}if(say)say.push(m)}
  if(isSea(best.t)&&best.win>.8){seaWon.add(best.t)}
  cache=new Map()}
 E.resolve(S,T);
 if(H&&H.after)H.after(S,T,say);const still=!!(H&&H.rest==='hold');
 /* ---- noncombat ---- */
 const P2=plan(S,p,brain.doc,aggr,brain.focus,brain.strict),F=P2.F,C2=context(S,X&&X.reach||0);const stage=new Uint8Array(N);
 if(op){let o2=op;if(SIDE[S.own[op.t]]===sd)o2=campaigns(S,p,P2,C2,1)[0]||null;if(o2){for(let s=0;s<N;s++)F[s]+=9*DEC[o2.a*N+s];for(const z of coast[o2.a])for(const y of coast[o2.t])if(sea2[z*N+y]<=2)stage[z]=1;for(let s=NL;s<N;s++)if(!stage[s])for(const y of seaAdj[s])if(stage[y])stage[s]=stage[s]||2}}
 // planned factory output helps judge which fronts hold
 const holdLim=.32+.25*aggr;
 const defAt=t=>E.sumSide(S,t,sd,zero());
 const lands=[];for(let t=0;t<NL;t++)if(SIDE[S.own[t]]===sd)lands.push(t);
 const hv0=t=>3*IPC[t]+4*FAC[t]+(t===cap?60:(ORIG[t]>=0&&CAP[ORIG[t]]===t)?25:0);
 // a gateway inherits part of the worth of the place behind it, as long as that place is not already within reach another way
 const gw=X&&X.gate?(()=>{const m=new Float64Array(NL);for(const t of lands){let v=0;for(const n of landAdj[t])if(SIDE[S.own[n]]===sd&&hv0(n)>=7&&!landAdj[n].some(x=>x!==t&&(S.own[x]>=0&&SIDE[S.own[x]]!==sd)))v=Math.max(v,Math.min(12,.35*hv0(n)));m[t]=v}return m})():null;
 const hv=gw?t=>hv0(t)+gw[t]:hv0;
 const enemyNear=t=>landAdj[t].some(n=>SIDE[S.own[n]]!==sd||sideAny(S,n,1-sd));
 const reachT=t=>{const r=[];for(const n of landAdj[t])if(SIDE[S.own[n]]===sd){for(const k of [INF,TANK]){const c=free(n,k);if(c)r.push([n,k,c])}for(const n2 of landAdj[n])if(n2!==t&&!landAdj[t].includes(n2)&&SIDE[S.own[n2]]===sd&&free(n2,TANK)&&!r.some(x=>x[0]===n2))r.push([n2,TANK,free(n2,TANK)])}return r};
 const skip=H&&H.leave&&H.leave.length?new Set(H.leave):null;const nc=m=>{if(skip&&(m.k==='amph'?skip.has(m.drop):m.k==='land'&&skip.has(m.to)))return false;const e=E.noncombat(S,T,m);if(e){if(rec&&rec.err)rec.err.push('nc '+e+' '+JSON.stringify(m));return false}if(say)say.push(m);return true};
 const prio=lands.map(t=>[t,F[t]+.12*hv(t)*(enemyNear(t)?1:.1)]).sort((x,y)=>y[1]-x[1]);const safe=new Uint8Array(N);
 // the capital calls troops home first, one at a time, until an attack on it is a bad bet
 if(!still){if(S.own[cap]===p){const lim=.1/(P.d.home||1)*(1.5-aggr);const need=siege(S,cap,sd,true)*HOLD*(P.d.home||.85)*(1.25-.5*aggr),pips=d=>2.3*d[INF]+3.3*d[TANK]+4.5*d[FTR]+d[BMB];let pool=reachT(cap).sort((x,y)=>F[x[0]]-F[y[0]]);const tot=defAt(cap);tot[INF]+=Math.min(T.buy[INF],IPC[cap]);
  for(const[n,k,c]of pool){let mv=0;while(mv<c&&(pips(tot)<need||threatOn(S,cap,sd,tot,C2).win>lim)){tot[k]++;mv++}if(mv)nc({k:'land',u:k,n:mv,from:n,to:cap})}
  for(let k=0;k<2;k++)lock[cap*NT+k]=0;if(threatOn(S,cap,sd,tot,C2).win>.02||true)for(const k of [INF,TANK]){let have=T.fresh[cap*NT+k];while(have>0){tot[k]--;if(pips(tot)<need||threatOn(S,cap,sd,tot,C2).win>lim){tot[k]++;break}have--}lock[cap*NT+k]=have}}
 // aircraft that fought land after the ground picture is known, but count toward it
 for(const[t]of prio){const def=defAt(t);if(!enemyNear(t)&&t!==cap){safe[t]=1}
  const pool=reachT(t);const add=def.slice();for(const[,k,c]of pool)add[k]+=c;let th=threatOn(S,t,sd,add,C2);
  const vuln=th.win;const swing=th.o?th.o.dl-th.o.al:0;
  if(vuln<=holdLim||swing<-2*(1-aggr)){safe[t]=1;
   for(const[n,k,c]of pool){let mv=0;if(F[t]>F[n]*1.02)mv=c;else{ // rescue a weak but valuable neighbour
      const now=threatOn(S,t,sd,defAt(t),C2).win;if(now>holdLim&&hv(t)>hv(n))mv=c}
    if(!mv)continue;
    if(n!==cap&&enemyNear(n)&&k===INF&&IPC[n]&&mv>=S.u[ix(n,p,INF)]&&!(defAt(n)[TANK]))mv=S.u[ix(n,p,INF)]-1;
    if(FAC[n]&&n!==cap&&threatOn(S,n,sd,defAt(n),C2).win<=holdLim){while(mv>0){const q=defAt(n);q[k]-=mv;if(threatOn(S,n,sd,q,C2).win<=holdLim)break;mv--}}
    if(mv>0)nc({k:'land',u:k,n:mv,from:n,to:t})}}
  else{ // cannot hold: fall back, leaving one blocker where the land pays
   if(t!==cap&&!(FAC[t]&&vuln<.6)){let bt=-1;for(const n of landAdj[t])if(SIDE[S.own[n]]===sd){const q=defAt(n);q[INF]+=free(t,INF);q[TANK]+=free(t,TANK);const v=threatOn(S,n,sd,q,C2).win;if(v<=holdLim&&(bt<0||F[n]>F[bt]))bt=n}
    if(bt>=0){let i=free(t,INF),k=free(t,TANK);if(IPC[t]&&i&&S.u[ix(t,p,INF)]===i)i--;if(i)nc({k:'land',u:INF,n:i,from:t,to:bt});if(k)nc({k:'land',u:TANK,n:k,from:t,to:bt})}}}}
 const shut=X&&X.reach?(()=>{const m=new Map();for(const t of lands){const w=1.2*IPC[t]+3*FAC[t]+(t===cap?8:0);if(!w)continue;const r0=threatOn(S,t,sd,E.sumSide(S,t,sd,zero()),C2).win;if(r0<.2)continue;for(const[z,r1]of shutters(S,t,sd,C2))m.set(z,(m.get(z)||0)+w*Math.max(0,r0-r1))}return m})():null;
 const opPull=to=>{let b=99;for(const z of coast[op.a]){const x=SD[z*N+to];if(x<b)b=x}return -1.2*b};
 // transports: ferry toward the front or come home
 for(let z=NL;z<N;z++)while(T.fresh[z*NT+TP]>0){let best=null;
  for(const ld of [z,...seaAdj[z]]){if(E.hostile(S,ld,sd)||(ld!==z&&!E.canal(T,z,ld)))continue;for(const to of [ld,...seaAdj[ld],...(ld===z?TWO[z]:[])]){if(E.hostile(S,to,sd)||E.seaD(S,T,z,ld)+E.seaD(S,T,ld,to)>2)continue;
   let risk=null;for(const dr of coast[to])if(SIDE[S.own[dr]]===sd){const cg=[];for(const k of [TANK,INF,INF]){if(cg.length===2)break;if(k===TANK&&cg.length)continue;let bl=-1,g=.35;for(const l of coast[ld])if(l!==dr&&SIDE[S.own[l]]===sd&&F[dr]-F[l]>g&&free(l,k)-cg.filter(c=>c[0]===k&&c[1]===l).length>0){g=F[dr]-F[l];bl=l}if(bl>=0)cg.push([k,bl])}
     if(!cg.length)continue;let g=0;for(const[k,l]of cg)g+=(F[dr]-F[l])*COST[k]*.35;if(risk===null){const q=defAt(to);q[TP]++;risk=threatOn(S,to,sd,q,C2).win*7}
     const L=defAt(dr);for(const[k]of cg)L[k]++;const tl=threatOn(S,dr,sd,L,C2).win;g-=risk+(tl>holdLim?tl*cg.length*3:0);if(g>0&&(!best||g>best.g))best={g,m:{k:'amph',from:z,load:ld,to,drop:dr,cargo:cg}}}}}
  if(best&&nc(best.m))continue;
  let bz=z,bs=-1e9;for(const to of [z,...seaAdj[z],...TWO[z]]){if(to!==z&&(E.hostile(S,to,sd)||E.seaD(S,T,z,to)>2))continue;let hd=99,sup=0;for(let f=0;f<NL;f++)if(FAC[f]&&S.own[f]===p&&coast[f].length){const x=SD[f*N+to];if(x<hd)hd=x}for(const l of coast[to])if(S.own[l]===p&&F[l]<2)sup+=Math.min(3,S.u[ix(l,p,INF)]+S.u[ix(l,p,TANK)]);const q=defAt(to);if(to!==z)q[TP]++;const sc=-hd*1.2+sup*.5-threatOn(S,to,sd,q,C2).win*7+(op?(stage[to]===1?5:stage[to]===2?1.5:0)+opPull(to):0)+(shut&&shut.get(to)||0);if(sc>bs){bs=sc;bz=to}}
  if(bz!==z)nc({k:'sea',u:TP,n:1,from:z,to:bz});else T.fresh[z*NT+TP]--;}
 // warships: move each group to the best defensible zone near its objective
 for(let z=NL;z<N;z++){const g=[SUB,DD,CV,BB].map(k=>[k,T.fresh[z*NT+k]]).filter(x=>x[1]);if(!g.length)continue;let val=0;const add=zero();for(const[k,c]of g){val+=c*COST[k];add[k]+=c}const f0=Math.min(T.fresh[z*NT+FTR],2*add[CV]);let bz=z,bs=-1e9;
  for(const to of [z,...seaAdj[z],...TWO[z]]){if(E.hostile(S,to,sd))continue;if(to!==z&&E.seaD(S,T,z,to)>2)continue;const q=defAt(to);if(to!==z){for(let k=0;k<NT;k++)q[k]+=add[k];q[FTR]+=f0}let tpv=0;tpv=S.u[ix(to,p,TP)]*7;const th=threatOn(S,to,sd,q,C2);const loss=th.o?Math.max(0,th.o.dl-.8*th.o.al):0;
   let pull=0;for(let s=NL;s<N;s++)if(sideAny(S,s,1-sd))pull+=DEC[s*N+to];let home=DEC[cap*N+to]*(P.d.home||1);const sc=F[to]*.35+pull*P.d.fleet*.8+tpv*.35*(th.win<.5?1:0)+home*2+(op?(stage[to]===1?2.5:0)+.6*opPull(to):0)-loss*(1.25-.5*aggr)*.6;if(sc>bs+.05){bs=sc;bz=to}}
  if(bz!==z){let ok=true;for(const[k,c]of g)ok=nc({k:'sea',u:k,n:c,from:z,to:bz})&&ok;if(f0&&add[CV])nc({k:'air',u:FTR,n:f0,from:z,to:bz})}}
 }
 // aircraft that fought, then aircraft that did not
 const spot=(from,t,left)=>{let b=-1,bs=-1e9;for(let s=0;s<N;s++){if(air[from*N+s]>left||!E.landable(S,T,s,t,1))continue;const q=defAt(s);q[t]++;const th=threatOn(S,s,sd,q,C2).win;let v=isSea(s)?(S.u[ix(s,p,CV)]?3+P.d.fleet:0):Math.min(6,F[s])*.8+(s===cap?1.5*(P.d.home||1):0);if(!isSea(s)&&s!==cap)for(const c of CAP)if(c===s){const nw=threatOn(S,s,sd,defAt(s),C2).win;v+=(P.d.aid?5:0)*(enemyNear(s)?1:0)+(nw-th)*(P.d.aid?26:13)}v+=!isSea(s)&&enemyNear(s)&&hv(s)?Math.min(3,hv(s)*.12):0;v-=th*COST[t]*(1.2-.4*aggr);if(v>bs){bs=v;b=s}}return b};
 // carriers still in port may sail to catch planes with nowhere else to go
 for(let i=0;i<T.airOut.length;i++){const x=T.airOut[i];if(x.done)continue;const to=spot(x.at,x.t,x.left);if(to>=0){E.landAir(S,T,i,to);if(say)say.push({k:'ret',u:x.t,from:x.at,to})}}
 for(let s=0;s<N;s++)for(const t of [FTR,BMB])while(free(s,t)>0){const over=isSea(s)&&S.u[ix(s,p,FTR)]>2*S.u[ix(s,p,CV)];if(still&&!over)break;S.u[ix(s,p,t)]--;const to=spot(s,t,MOV[t]);S.u[ix(s,p,t)]++;if(to>=0&&to!==s){if(!nc({k:'air',u:t,n:1,from:s,to}))break}else T.fresh[s*NT+t]--}
 /* ---- place ---- */
 const facs=[];for(let t=0;t<NL;t++)if(FAC[t]&&T.start[t]===p&&S.own[t]===p)facs.push(t);
 if(rec)rec.place=[];const pl=(u,f,at)=>{const e=E.place(S,T,u,1,f,at);if(!e&&rec)rec.place.push([u,at]);return !e};
 if(H&&H.place)H.place(S,T,rec?rec.place:null);
 if(skip){const k=facs.filter(f=>!skip.has(f));let r=0;for(const f of k)r+=IPC[f]-(T.placed[f]||0);let w=0;for(const u of [INF,TANK,FTR,BMB])w+=T.buy[u];if(r>=w)for(const f of [...skip])if(facs.includes(f)&&T.buy[TP]+T.buy[SUB]+T.buy[DD]+T.buy[CV]+T.buy[BB]===0)facs.splice(facs.indexOf(f),1)}
 for(const u of [CV,BB,DD,SUB,TP]){while(T.buy[u]>0){let b=null;for(const f of facs)if((T.placed[f]||0)<IPC[f])for(const z of coast[f]){const q=defAt(z);q[u]++;const th=threatOn(S,z,sd,q,C2).win;let sup=0;if(u===TP)sup=S.u[ix(f,p,INF)]*.4;const sc=F[z]*.25-th*COST[u]+(sideAny(S,z,sd)?1.5:0)+sup+(E.hostile(S,z,sd)?-6:0);if(!b||sc>b[2])b=[f,z,sc]}if(!b||!pl(u,b[0],b[1]))break}}
 while(T.buy[FTR]>0){let ok=false;for(const f of facs)if((T.placed[f]||0)<IPC[f]){for(const z of coast[f])if(E.landable(S,T,z,FTR,1)&&2*S.u[ix(z,p,CV)]>S.u[ix(z,p,FTR)]&&P.d.fleet>.7){ok=pl(FTR,f,z);break}if(ok)break}
  if(!ok){let b=-1;for(const f of facs)if((T.placed[f]||0)<IPC[f]&&(b<0||F[f]+(f===cap?1:0)>F[b]+(b===cap?1:0)))b=f;if(b<0||!pl(FTR,b,b))break}}
 for(const u of [BMB,INF,TANK])while(T.buy[u]>0){let b=null;for(const f of facs)if((T.placed[f]||0)<IPC[f]){const q=defAt(f),th=threatOn(S,f,sd,q,C2).win;q[u]++;const th2=threatOn(S,f,sd,q,C2).win;const sc=(th-th2)*(hv(f)+4)+F[f]*.5+(f===cap&&th>.1?6*th:0)-(th2>.6&&f!==cap?3:0);if(!b||sc>b[1])b=[f,sc]}if(!b||!pl(u,b[0],b[0]))break}
 E.endTurn(S,T);if(rec){rec.ev=T.ev;rec.income=T.income;rec.turtling=P.turtling;if(X)rec.risk1=risks(S,p,op,X.reach||0)}
 return T}
/* land units on a landmass with no enemy, beyond what that power can ship, are not doing anything */
function idle(S,p){const sd=SIDE[p],dist=new Uint8Array(NL).fill(99),q=[];let u=0,tp=0;for(let z=NL;z<N;z++)tp+=S.u[ix(z,p,TP)];
 for(let t=0;t<NL;t++)if(SIDE[S.own[t]]!==sd&&(IPC[t]||sideAny(S,t,1-sd))){dist[t]=0;q.push(t)}
 for(let h=0;h<q.length;h++)for(const x of landAdj[q[h]])if(dist[x]===99){dist[x]=dist[q[h]]+1;q.push(x)}
 for(let t=0;t<NL;t++)if(dist[t]>3)u+=S.u[ix(t,p,INF)]+S.u[ix(t,p,TANK)];
 return{units:u,tp,over:Math.max(0,u-4-3*tp)}}
/* land pressure building toward capital c, two to three moves out: attackers' weight against what could stand there in time */
const LD=new Uint8Array(NL*NL).fill(99);for(let s=0;s<NL;s++){LD[s*NL+s]=0;const q=[s];for(let h=0;h<q.length;h++)for(const y of landAdj[q[h]])if(LD[s*NL+y]===99){LD[s*NL+y]=LD[s*NL+q[h]]+1;q.push(y)}}
function siege(S,c,sd,raw){let best=0,df=3;for(let s=0;s<NL;s++){const x=LD[s*NL+c];if(x>3)continue;const w=x===0?1:x===1?.9:x===2?.45:.15;for(let q=0;q<NP;q++)if(SIDE[q]===sd){const b=ix(s,q,0);df+=(2.3*S.u[b]+3.3*S.u[b+TANK]+(x?1.5:4.5)*S.u[b+FTR])*w}}
 let tot=0;for(let p=0;p<NP;p++)if(SIDE[p]!==sd){let a=0,land=0;for(let s=0;s<N;s++){const b=ix(s,p,0);if(!isSea(s)){const x=LD[s*NL+c];if(x<=4){const w=x<=1?1:x===2?.8:x===3?.5:.25;land+=(1.7*S.u[b]+3.2*S.u[b+TANK])*w}}const y=air[s*N+c];if(y<=6)a+=(3.2*S.u[b+FTR]+3.6*S.u[b+BMB])*(y<=3?1:.6)}a=land?a+land:0;best=Math.max(best,a);tot+=a}
 if(raw)return best+.3*(tot-best);return Math.min(2,(best+.3*(tot-best))/df)}
/* how close is side sd to landing on capital c? lift x troops + aircraft against the garrison, scaled by control of the crossing */
function invasion(S,c,sd){let best=0;const d=E.sumSide(S,c,1-sd,zero()),D=2*d[INF]+3*d[TANK]+4*d[FTR]+d[BMB]+4;
 let ep=2,zs=coast[c];for(let z=NL;z<N;z++){const x=SD[z*N+c];if(x<3.2)for(let q=0;q<NP;q++)if(SIDE[q]!==sd){const b=ix(z,q,0);ep+=(2*S.u[b+DD]+2*S.u[b+CV]+4*S.u[b+BB]+S.u[b+SUB])*(x<1.7?1:.5)}}
 for(let p=0;p<NP;p++)if(SIDE[p]===sd){let tp=0,un=0,ap=0,fp=2;for(let s=0;s<N;s++){const x=SD[s*N+c],b=ix(s,p,0),w=x<3.3?1:x<5?.6:x<7?.3:.1;tp+=S.u[b+TP]*w;ap+=(3*S.u[b+FTR]+4*S.u[b+BMB])*(air[s*N+c]<=3?1:air[s*N+c]<=6?.6:.2);if(!isSea(s))un+=(S.u[b]+S.u[b+TANK])*w;else fp+=(2*S.u[b+DD]+S.u[b+CV]+4*S.u[b+BB]+2*S.u[b+SUB])*w}
  const lift=Math.min(2*tp,un);if(lift<1)continue;const r=(lift*2+ap*Math.min(1,lift/4))/D*Math.min(1,.35+.65*(fp+ap*.5)/(ep+1)/1.3);best=Math.max(best,r)}
 return Math.min(1.5,best)}
/* position value, Axis minus Allies, in IPC-like points */
let EV={tuv:1,inc:3.2,cap:45,danger:40,siege:45,idle:2,invade:26};
function evaluate(S){if(S.win===1)return 400;if(S.win===0)return -400;let v=0;for(let p=0;p<NP;p++){const g=SIDE[p]?1:-1;v+=g*(E.tuv(S,p)*EV.tuv+(E.capHeld(S,p)?E.income(S,p)*EV.inc:0)+S.ipc[p]*.9-idle(S,p).over*EV.idle+(E.capHeld(S,p)?EV.cap:0))}
 const C=context(S);for(let p=0;p<NP;p++)if(E.capHeld(S,p)){const th=threatOn(S,CAP[p],SIDE[p],E.sumSide(S,CAP[p],SIDE[p],zero()),C).win;v-=(SIDE[p]?1:-1)*(th*EV.danger+EV.siege*Math.max(0,siege(S,CAP[p],SIDE[p])-.55));if(p)v-=(SIDE[p]?1:-1)*EV.invade*Math.max(0,invasion(S,CAP[p],1-SIDE[p])-.2)}return v}
/* candidate plans this turn, each tried with a one-round look-ahead */
function decide(S,B,o){const p=S.turn,b=B[p],base={doc:b.doc,aggr:b.aggr,tmpl:b.tmpl||DOC[p][b.doc].buy[0],focus:b.focus,strict:b.strict};if(!o.search)return base;
 const cs=[base],docs=b.locked?[b.doc]:Object.keys(DOC[p]);const seen=new Set([base.doc+base.tmpl+base.aggr]);const add=(doc,tmpl,aggr)=>{aggr=Math.max(0,Math.min(1,aggr));const k=doc+tmpl+aggr;if(!seen.has(k)){seen.add(k);cs.push({doc,tmpl,aggr,focus:b.focus,strict:b.strict})}};
 for(const t of DOC[p][b.doc].buy)add(b.doc,t,b.aggr);if(p)add(b.doc,'trans',b.aggr);add(b.doc,'inf',b.aggr-.3);add(b.doc,base.tmpl,b.aggr+.3);
 if(p&&!cs.some(c=>c.tmpl==='trans')&&p===1)add(b.doc,'trans',b.aggr);if(!b.locked)for(const d of docs)if(d!==b.doc)add(d,DOC[p][d].buy[0],b.aggr);
 const XX=b.x||null;RX=XX&&XX.reach||0;if(XX){for(const c of cs)c.x=XX;if(XX.op){const P0=plan(S,p,b.doc,b.aggr,b.focus,b.strict),L=campaigns(S,p,P0,context(S),4);const old=b.op&&L.find(o=>o.t===b.op.t);const freeT=XX.op!==2||idle(S,p).units>=4;for(const c of cs)c.op=old?{t:old.t}:L[0]&&freeT?{t:L[0].t}:null;for(const o of L.slice(0,XX.nop||3))for(const t of (o===L[0]||o===old?['op','inf','fit']:['op']))cs.push({doc:b.doc,tmpl:t,aggr:b.aggr,focus:b.focus,strict:b.strict,x:XX,op:{t:o.t}});if(L.length&&cs[0].op)cs.push({doc:b.doc,tmpl:base.tmpl,aggr:b.aggr,focus:b.focus,strict:b.strict,x:XX,op:null})}if(XX.fit)cs.push({doc:b.doc,tmpl:'fit',aggr:b.aggr,focus:b.focus,strict:b.strict,x:XX,op:cs[0].op})}
 const depth=XX&&XX.depth||1;const sg=SIDE[p]?1:-1;const nS=o.samples||2;const g={rng:(S.rng^0x5bd1e995)|0};const seeds=[];for(let i=0;i<nS;i++)seeds.push((E.rnd(g)*4294967296)|0);
 const tryOne=(c,sdd)=>{const X=E.clone(S);X.rng=sdd;run(X,c);for(let k=0;k<4+5*(depth-1)&&X.win===null;k++){const q=X.turn;run(X,{doc:q===p?c.doc:B[q].doc,aggr:B[q].aggr,focus:B[q].focus,strict:B[q].strict,x:B[q].x,op:q===p?c.op:B[q].op,tmpl:q===p&&c.tmpl==='op'?'op':undefined})}c.s=(c.s||0)+evaluate(X)*sg;c.k=(c.k||0)+1;c.v=c.s/c.k+(c.doc===b.doc?(o.stick===undefined?2:o.stick):0)};
 for(const c of cs)tryOne(c,seeds[0]);cs.sort((x,y)=>y.v-x.v);const rest=cs.splice(Math.max(3,Math.ceil(cs.length*.45)));for(let i=1;i<nS;i++)for(const c of cs)tryOne(c,seeds[i]);
 cs.sort((x,y)=>y.v-x.v);
 const tau=o.temp===undefined?2.5:o.temp;let pick=cs[0];if(tau>0){const ws=cs.map(c=>Math.exp((c.v-cs[0].v)/tau));let t=ws.reduce((x,y)=>x+y,0)*E.rnd(S);for(let i=0;i<cs.length;i++){t-=ws[i];if(t<=0){pick=cs[i];break}}}
 pick.alts=cs.concat(rest).map(c=>({doc:c.doc,tmpl:c.tmpl,aggr:+c.aggr.toFixed(2),op:c.op?c.op.t:undefined,v:+c.v.toFixed(1)}));return pick}
const api={roads,landing,shutters,campaigns,threatSeq,risks,econScale,fitBuy,siege,invasion,idleInfo:idle,PORT,DOC,DEFAULT,G,TEMPL,SD,plan,context,threatOn,run,evaluate,decide,EV,zero,sideAny};
if(typeof module!=='undefined')module.exports=api;else root.AI=api;
})(typeof self!=='undefined'?self:this);
