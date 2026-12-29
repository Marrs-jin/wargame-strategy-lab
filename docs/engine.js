/* Axis & Allies 1941 rules engine. Runs unchanged in Node (bulk simulation) and in the browser. */
(function(root){
const D=(typeof module!=='undefined')?require('./data.js'):root.AA_DATA;
const INF=0,TANK=1,FTR=2,BMB=3,SUB=4,DD=5,TP=6,CV=7,BB=8,NT=9,NP=5;
const COST=[3,6,10,12,6,8,7,12,16],ATT=[1,3,3,4,2,2,0,1,4],DEF=[2,3,4,1,1,2,0,2,4],MOV=[1,2,4,6,2,2,2,2,2];
const UN=['infantry','tank','fighter','bomber','submarine','destroyer','transport','carrier','battleship'];
const PN=['Soviet Union','Germany','United Kingdom','Japan','United States'];
const SIDE=[0,1,0,1,0]; // 1 = Axis
const names=D.lands.slice();for(let i=1;i<=49;i++)names.push('SZ'+i);
const N=names.length,NL=D.lands.length,id={};names.forEach((n,i)=>id[n]=i);
const isSea=i=>i>=NL, IPC=new Uint8Array(N),FAC=new Uint8Array(N),ORIG=new Int8Array(N).fill(-1);
D.lands.forEach((n,i)=>{IPC[i]=D.ipc[i];ORIG[i]=D.owner[i]});D.fac.forEach(n=>FAC[id[n]]=1);
const adj=names.map(()=>[]);D.con.forEach(([a,b])=>{adj[id[a]].push(id[b]);adj[id[b]].push(id[a])});
const landAdj=adj.map((v,i)=>isSea(i)?[]:v.filter(x=>!isSea(x)));
const Z18=id.SZ18;
const seaAdj=adj.map((v,i)=>isSea(i)&&i!==Z18?v.filter(x=>isSea(x)&&x!==Z18):[]);
const coast=adj.map((v,i)=>i===Z18?[]:isSea(i)?v.filter(x=>!isSea(x)):v.filter(x=>isSea(x)&&x!==Z18)); // land<->sea, excluding closed SZ18
const CAP=[id['Russia'],id['Germany'],id['United Kingdom'],id['Japan'],id['Eastern United States']];
const S12=id.SZ12,S19=id.SZ19,S17=id.SZ17,S28=id.SZ28,PAN=id['Central America'],EGY=id['Anglo-Egypt Sudan'],MID=id['Middle East'];
const air=new Uint8Array(N*N).fill(99);
for(let s=0;s<N;s++){air[s*N+s]=0;const q=[s];for(let h=0;h<q.length;h++)for(const y of adj[q[h]])if(air[s*N+y]===99){air[s*N+y]=air[s*N+q[h]]+1;q.push(y)}}
/* rng: xorshift-multiply (mulberry32), state kept in game state so every game can be replayed */
function rnd(S){let t=S.rng=(S.rng+0x6D2B79F5)|0;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296}
function newGame(seed,opt){opt=opt||{};const S={u:new Uint8Array(N*NP*NT),own:Int8Array.from(ORIG),ipc:D.start.slice(),round:1,turn:0,rng:seed|0,win:null};
 for(const [t,p,k,q] of D.setup)S.u[(id[t]*NP+p)*NT+k]=q;
 if(opt.original2012){S.u[(id['Russia']*NP+0)*NT]=3;S.u[(id['Northwestern China']*NP+4)*NT]=0;S.u[(id.SZ11*NP+4)*NT+DD]=0;S.ipc[4]=15}
 return S}
function clone(S){return{u:S.u.slice(),own:S.own.slice(),ipc:S.ipc.slice(),round:S.round,turn:S.turn,rng:S.rng,win:S.win}}
const ix=(s,p,t)=>(s*NP+p)*NT+t;
const cnt=(S,s,p,t)=>S.u[(s*NP+p)*NT+t];
function income(S,p){let n=0;for(let i=0;i<NL;i++)if(S.own[i]===p)n+=IPC[i];return n}
function sideTotal(S,s,sd,types){let n=0;for(let p=0;p<NP;p++)if(SIDE[p]===sd)for(const t of types)n+=S.u[(s*NP+p)*NT+t];return n}
const ALLT=[0,1,2,3,4,5,6,7,8],WAR=[DD,CV,BB],LANDT=[INF,TANK],ANYL=[INF,TANK,FTR,BMB];
function sumSide(S,s,sd,out){out.fill(0);for(let p=0;p<NP;p++)if(SIDE[p]===sd){const b=(s*NP+p)*NT;for(let t=0;t<NT;t++)out[t]+=S.u[b+t]}return out}
const hostile=(S,s,sd)=>isSea(s)?(sideTotal(S,s,1-sd,WAR)>0):(SIDE[S.own[s]]!==sd);
function tuv(S,p){let v=0;for(let s=0;s<N;s++){const b=(s*NP+p)*NT;for(let t=0;t<NT;t++)v+=S.u[b+t]*COST[t]}return v}
function capHeld(S,p){return SIDE[S.own[CAP[p]]]===SIDE[p]}

/* ---------- battle ---------- */
function roll(r,n,k){let h=0;for(let i=0;i<n;i++)if(r()*6<k)h++;return h}
const AL=[INF,TANK,FTR,BMB],DL=[INF,TANK,BMB,FTR],AS=[SUB,DD,FTR,CV,BMB,BB],DS=[SUB,DD,FTR,CV,BB];
function take(c,h,order){for(const t of order){if(!h)break;const k=Math.min(h,c[t]);c[t]-=k;h-=k}return h}
function takeAL(a,h,keep){ // attacker land casualties, optionally saving one land unit to occupy the territory
 let L=a[INF]+a[TANK];if(keep&&L>0&&h>=L&&(a[FTR]+a[BMB])>0){const s=a[TANK]>0?TANK:INF;a[s]--;h=take(a,h,AL);a[s]++;if(h>0)take(a,h,AL)}else take(a,h,AL)}
/* fight(a,d,sea,opts,r) mutates a,d ; opts.keep, opts.noRetreat ; returns 1 attacker cleared, 0 fight ended without, 2 retreat */
function fight(a,d,sea,o,r){
 let rounds=0;const log=o.log;let abb=sea?a[BB]:0,dbb=sea?d[BB]:0; // spare battleship hits
 while(rounds<30){
  rounds++;
  if(!sea){
   const ah=roll(r,a[INF],1)+roll(r,a[TANK]+a[FTR],3)+roll(r,a[BMB],4),dh=roll(r,d[INF],2)+roll(r,d[TANK],3)+roll(r,d[FTR],4)+roll(r,d[BMB],1);
   take(d,ah,DL);takeAL(a,dh,o.keep);if(log)log.push([ah,dh]);
   if(!(d[INF]+d[TANK]+d[FTR]+d[BMB]))return a[INF]+a[TANK]+a[FTR]+a[BMB]?1:0;
   const al=a[INF]+a[TANK];if(!(al+a[FTR]+a[BMB]))return 0;
   const ap=a[INF]+3*(a[TANK]+a[FTR])+4*a[BMB],dp=2*d[INF]+3*d[TANK]+4*d[FTR]+d[BMB],an=al+a[FTR]+a[BMB],dn=d[INF]+d[TANK]+d[FTR]+d[BMB];
   if(!o.noRetreat&&ap*an<o.rk*dp*dn)return 2;
   if(o.noRetreat&&al===0)return 2; // only planes left: break off
  }else{
   const aDD=a[DD]>0,dDD=d[DD]>0;
   // submarines may submerge when no enemy destroyer is present
   if(!aDD&&d[SUB]){const ap=2*a[SUB]+a[CV]+4*a[BB]+3*a[FTR]+4*a[BMB];if(ap>4*d[SUB]||!(a[SUB]+a[CV]+a[BB])){o.dsub=(o.dsub||0)+d[SUB];d[SUB]=0}}
   if(!(d[SUB]+d[DD]+d[TP]+d[CV]+d[BB]+d[FTR]))return 1;
   let ash=0,dsh=0;const order_d=DS,order_a=AS;
   const hitShips=(c,h,spare,ord)=>{const k=Math.min(h,spare);h-=k;for(const t of ord){if(!h)break;if(t===FTR||t===BMB)continue;const m=Math.min(h,c[t]);c[t]-=m;h-=m}return[spare-k,h]};
   let x;
   // surprise strikes
   if(a[SUB]&&!dDD){ash=roll(r,a[SUB],2);x=hitShips(d,ash,dbb,order_d);dbb=Math.min(x[0],d[BB]);if(x[1])d[TP]=Math.max(0,d[TP]-x[1])}
   if(d[SUB]&&!aDD){dsh=roll(r,d[SUB],1);x=hitShips(a,dsh,abb,order_a);abb=Math.min(x[0],a[BB])}
   // general fire
   const as2=(a[SUB]&&dDD)?roll(r,a[SUB],2):0,aa=roll(r,a[FTR],3)+roll(r,a[BMB],4),ao=roll(r,a[DD],2)+roll(r,a[CV],1)+roll(r,a[BB],4);
   const ds2=(d[SUB]&&aDD)?roll(r,d[SUB],1):0,da=roll(r,d[FTR],4),dOth=roll(r,d[DD],2)+roll(r,d[CV],2)+roll(r,d[BB],4);
   x=hitShips(d,as2,dbb,order_d);dbb=Math.min(x[0],d[BB]);if(x[1])d[TP]=Math.max(0,d[TP]-x[1]);
   {let h=aa+ao;let k=Math.min(h,dbb);dbb-=k;h-=k;
    if(!aDD){let hs=Math.min(h,ao);const can=Math.min(hs,d[SUB]);d[SUB]-=can;h-=can;for(const t of [DD,FTR,CV,BB]){const m=Math.min(h,d[t]);d[t]-=m;h-=m}}
    else h=take(d,h,order_d);
    if(h>0){const m=Math.min(h,d[TP]);d[TP]-=m} dbb=Math.min(dbb,d[BB])}
   x=hitShips(a,ds2,abb,order_a);abb=Math.min(x[0],a[BB]);
   {let h=da+dOth;let k=Math.min(h,abb);abb-=k;h-=k;
    if(!dDD){let hs=Math.min(h,dOth);const can=Math.min(hs,a[SUB]);a[SUB]-=can;h-=can;for(const t of [DD,FTR,CV,BMB,BB]){const m=Math.min(h,a[t]);a[t]-=m;h-=m}}
    else take(a,h,order_a);abb=Math.min(abb,a[BB])}
   if(log)log.push([ash+as2+aa+ao,dsh+ds2+da+dOth]);
   const an=a[SUB]+a[DD]+a[CV]+a[BB]+a[FTR]+a[BMB],dn=d[SUB]+d[DD]+d[CV]+d[BB]+d[FTR];
   if(!an){if(!dn&&d[TP]===0)return 0;return 0}
   if(!dn){d[TP]=0;return 1}
   const ap=2*a[SUB]+2*a[DD]+a[CV]+4*a[BB]+3*a[FTR]+4*a[BMB],dp=d[SUB]+2*d[DD]+2*d[CV]+4*d[BB]+4*d[FTR];
   if(!o.noRetreat&&ap*(an+abb)<o.rk*dp*(dn+dbb))return 2;
  }
 }
 return 2}
/* Odds by repeated trial, seeded from the matchup so the answer never depends on call order */
const oddsCache=new Map();const TR=100;
function odds(a,d,sea,keep){
 let k=0,k2=0;if(sea){for(const t of [FTR,BMB,SUB,DD,CV,BB])k=k*16+Math.min(15,a[t]);for(const t of [FTR,SUB,DD,TP,CV,BB])k2=k2*16+Math.min(15,d[t])}
 else{for(const t of AL)k=k*64+Math.min(63,a[t]);for(const t of AL)k2=k2*64+Math.min(63,d[t])}
 const key=(k*16777216+k2)*4+(sea?2:0)+(keep?1:0);let v=oddsCache.get(key);if(v)return v;
 const g={rng:(k*31+k2*17+7)|0},r=()=>rnd(g);let w=0,al=0,dl=0,va=0,vd=0;
 for(let t=0;t<NT;t++){va+=a[t]*COST[t];vd+=d[t]*COST[t]}
 const x=new Uint8Array(NT),y=new Uint8Array(NT),o={keep,rk:.6};let landLeft=0;
 for(let i=0;i<TR;i++){x.set(a);y.set(d);o.dsub=0;const q=fight(x,y,sea,o,r);if(o.dsub)y[SUB]+=o.dsub;let p=0,s=0;for(let t=0;t<NT;t++){p+=x[t]*COST[t];s+=y[t]*COST[t]}al+=va-p;dl+=vd-s;if(q===1&&(sea||x[INF]+x[TANK]>0)){w++;landLeft+=x[INF]*COST[INF]+x[TANK]*COST[TANK]}}
 v={win:w/TR,al:al/TR,dl:dl/TR,land:w?landLeft/w:0};if(oddsCache.size>400000)oddsCache.clear();oddsCache.set(key,v);return v}

/* ---------- turn ---------- */
function beginTurn(S){const p=S.turn,T={p,sd:SIDE[p],fresh:new Uint8Array(N*NT),start:S.own.slice(),buy:new Uint8Array(NT),inc:{},airOut:[],amph:{},ev:[],from:{},blitz:[],
  pan:SIDE[S.own[PAN]]===SIDE[p],suez:SIDE[S.own[EGY]]===SIDE[p]&&SIDE[S.own[MID]]===SIDE[p],placed:{},used:{}};
 for(let s=0;s<N;s++)for(let t=0;t<NT;t++)T.fresh[s*NT+t]=S.u[(s*NP+p)*NT+t];return T}
function canal(T,a,b){if((a===S12&&b===S19)||(a===S19&&b===S12))return T.pan;if((a===S17&&b===S28)||(a===S28&&b===S17))return T.suez;return true}
/* sea distance 0..2 obeying hostile warships and canals ; 9 if unreachable */
const sea2=new Uint8Array(N*N).fill(9);for(let a=0;a<N;a++)for(const m of seaAdj[a]){sea2[a*N+m]=1;for(const b of seaAdj[m])if(b!==a&&sea2[a*N+b]===9)sea2[a*N+b]=2}
function seaD(S,T,a,b,sub){if(a===b)return 0;if(sea2[a*N+b]>2)return 9;for(const m of seaAdj[a])if(m===b&&canal(T,a,b))return 1;
 for(const m of seaAdj[a])if(canal(T,a,m)&&(sub?sideTotal(S,m,1-T.sd,[DD])===0:!hostile(S,m,T.sd))&&seaAdj[m].includes(b)&&canal(T,m,b))return 2;return 9}
const friendStart=(S,T,s)=>!isSea(s)&&SIDE[T.start[s]]===T.sd&&SIDE[S.own[s]]===T.sd;
function buy(S,T,list){let c=0;for(let t=0;t<NT;t++)c+=(list[t]||0)*COST[t];if(!capHeld(S,T.p))return c?'capital lost: cannot buy':null;if(c>S.ipc[T.p])return'not enough IPCs';for(let t=0;t<NT;t++)T.buy[t]+=(list[t]||0);S.ipc[T.p]-=c;return null}
function takeFresh(S,T,s,t,n){if(T.fresh[s*NT+t]<n||cnt(S,s,T.p,t)<n)return false;T.fresh[s*NT+t]-=n;S.u[ix(s,T.p,t)]-=n;return true}
const incAt=(T,s)=>T.inc[s]||(T.inc[s]={a:new Uint8Array(NT),src:[]});
const enemyAt=(S,s,sd)=>sideTotal(S,s,1-sd,ALLT);
/* one combat move. kinds: land, air, sea, amph */
function combat(S,T,m){const p=T.p,{k,u,n,from,to}=m;
 if(k==='land'){if(isSea(from)||isSea(to)||u>TANK)return'bad land move';if(SIDE[S.own[to]]===T.sd)return'combat moves must enter hostile territory';
  if(landAdj[from].includes(to)&&m.mid==null){}
  else{const q=m.mid;if(u!==TANK||q==null||!landAdj[from].includes(q)||!landAdj[q].includes(to))return'out of range';
   if(SIDE[S.own[q]]!==T.sd&&(enemyAt(S,q,T.sd)||FAC[q]))return'cannot blitz through '+names[q]}
  if(!takeFresh(S,T,from,u,n))return'units not available';
  if(m.mid!=null&&SIDE[S.own[m.mid]]!==T.sd)capture(S,T,m.mid,true);
  const I=incAt(T,to);I.a[u]+=n;I.src.push([m.mid!=null?m.mid:from,u,n]);return null}
 if(k==='air'){if(u!==FTR&&u!==BMB)return'not an aircraft';const d=air[from*N+to];if(d>MOV[u])return'out of range';if(!enemyAt(S,to,T.sd))return'nothing to attack';
  let ok=false;for(let s=0;s<N&&!ok;s++)if(d+air[to*N+s]<=MOV[u])ok=friendStart(S,T,s)||(u===FTR&&isSea(s)&&(cnt(S,s,p,CV)>0||(T.inc[s]&&T.inc[s].a[CV]>0)||T.buy[CV]>0));
  if(!ok)return'no landing place';if(!takeFresh(S,T,from,u,n))return'units not available';
  const I=incAt(T,to);I.a[u]+=n;I.src.push([from,u,n,d]);return null}
 if(k==='sea'){if(!isSea(from)||!isSea(to)||u<SUB||u===TP)return'bad sea move';if(from!==to&&seaD(S,T,from,to,u===SUB)>2)return'out of range';if(!enemyAt(S,to,T.sd))return'nothing to attack';
  if(!takeFresh(S,T,from,u,n))return'units not available';const I=incAt(T,to);I.a[u]+=n;I.src.push([from,u,n]);return null}
 if(k==='amph'){const{load,drop,cargo}=m;if(SIDE[S.own[drop]]===T.sd)return'target must be hostile';const e=transportOk(S,T,from,load,to,drop,cargo);if(e)return e;
  takeFresh(S,T,from,TP,1);for(const[t,l]of cargo)if(!takeFresh(S,T,l,t,1))throw Error('cargo');
  (T.amph[drop]||(T.amph[drop]=[])).push({to,from,load,cargo});S.u[ix(to,p,TP)]++;return null}
 return'unknown move'}
function transportOk(S,T,from,load,to,drop,cargo){if(T.fresh[from*NT+TP]<1||S.u[ix(from,T.p,TP)]<1)return'no transport';if(!cargo.length||cargo.length>2||cargo.filter(c=>c[0]===TANK).length>1||cargo.some(c=>c[0]>TANK))return'cargo: one land unit plus one infantry';
 if(hostile(S,load,T.sd))return'cannot load in a hostile sea zone';const d1=seaD(S,T,from,load),d2=seaD(S,T,load,to);if(d1+d2>2)return'out of range';if(!coast[to].includes(drop))return'cannot offload there';
 const need={};for(const[t,l]of cargo){if(!coast[load].includes(l))return'cargo not next to loading zone';const q=l*NT+t;need[q]=(need[q]||0)+1;if(T.fresh[q]<need[q])return'cargo not available'}return null}
function capture(S,T,t,quiet){const p=T.p,old=S.own[t];let np=p;const o=ORIG[t];
 // liberation: an ally's original land goes back to it unless its capital is enemy-held
 if(o>=0&&o!==p&&SIDE[o]===T.sd&&(capHeld(S,o)||t===CAP[o]))np=o;
 S.own[t]=np;let loot=0;
 if(o>=0&&CAP[o]===t&&SIDE[o]!==T.sd){loot=S.ipc[o];S.ipc[p]+=loot;S.ipc[o]=0}
 if(np!==p&&CAP[np]===t)for(let i=0;i<NL;i++)if(ORIG[i]===np&&SIDE[S.own[i]]===T.sd)S.own[i]=np;
 T.ev.push({e:'cap',t,old,np,blitz:!!quiet,loot})}
function loseSide(S,s,sd,before,after){for(let t=0;t<NT;t++){let l=before[t]-after[t];while(l-->0){let b=-1,m=0;for(let p=0;p<NP;p++)if(SIDE[p]===sd&&S.u[ix(s,p,t)]>m){m=S.u[ix(s,p,t)];b=p}if(b>=0)S.u[ix(s,b,t)]--}}}
function strand(S,s,sd){for(let p=0;p<NP;p++)if(SIDE[p]===sd){let x=S.u[ix(s,p,FTR)]-2*S.u[ix(s,p,CV)];while(x-->0){S.u[ix(s,p,FTR)]--;
  for(const y of adj[s]){if(!isSea(y)?SIDE[S.own[y]]===sd:S.u[ix(y,p,CV)]*2>S.u[ix(y,p,FTR)]){S.u[ix(y,p,FTR)]++;break}}}}}
function battle(S,T,s,extra){ // extra: amphibious cargo counts
 const I=T.inc[s]||{a:new Uint8Array(NT),src:[]},a=I.a.slice(),d=sumSide(S,s,1-T.sd,new Uint8Array(NT)),sea=isSea(s);
 if(extra)for(let t=0;t<NT;t++)a[t]+=extra[t];
 const a0=a.slice(),d0=d.slice();const o={keep:!sea&&(IPC[s]>1||FAC[s]>0),noRetreat:!!extra,rk:.6,log:[]};
 const od=odds(a,d,sea,o.keep).win;let q=1;const dn=d.reduce((x,y)=>x+y,0);
 if(dn)q=fight(a,d,sea,o,()=>rnd(S));if(o.dsub)d[SUB]+=o.dsub;
 if(sea){loseSide(S,s,1-T.sd,d0,d);strand(S,s,1-T.sd)}else loseSide(S,s,1-T.sd,d0,d);
 return{a,a0,d,d0,q,od,rounds:o.log,sea}}
function putBack(S,T,s,a,q,I){ // land and naval survivors ; aircraft go to airOut
 const p=T.p;let retreat=-1;if(q!==1){ // most common friendly origin
  const c={};for(const x of I.src)if(x[1]!==FTR&&x[1]!==BMB&&x[0]!==s){const ok=isSea(s)?!hostile(S,x[0],T.sd):SIDE[S.own[x[0]]]===T.sd;if(ok)c[x[0]]=(c[x[0]]||0)+x[2]}
  let b=0;for(const k in c)if(c[k]>b){b=c[k];retreat=+k}}
 for(let t=0;t<NT;t++)if(t!==FTR&&t!==BMB&&a[t]){const dst=q===1?s:retreat>=0?retreat:s;if(!isSea(dst)&&SIDE[S.own[dst]]!==T.sd)continue;S.u[ix(dst,p,t)]+=a[t]}
 // aircraft: those that flew least survive first (best for the owner)
 for(const t of [FTR,BMB]){const L=I.src.filter(x=>x[1]===t).flatMap(x=>Array(x[2]).fill(x[3])).sort((x,y)=>x-y).slice(0,a[t]);for(const d of L)T.airOut.push({t,at:s,left:MOV[t]-d})}
 return retreat}
function resolve(S,T){const p=T.p,zones=new Set();
 for(const k in T.inc)if(isSea(+k))zones.add(+k);
 for(const k in T.amph)for(const m of T.amph[k])if(hostile(S,m.to,T.sd))zones.add(m.to);
 for(let s=NL;s<N;s++)if(!zones.has(s)&&hostile(S,s,T.sd)){let n=0;for(const t of [SUB,DD,CV,BB])n+=S.u[ix(s,p,t)];if(n)zones.add(s)}
 for(const s of zones){const I=incAt(T,s);for(const t of [SUB,DD,CV,BB]){const n=S.u[ix(s,p,t)];if(n){S.u[ix(s,p,t)]=0;I.a[t]+=n;I.src.push([s,t,n]);T.fresh[s*NT+t]=0}}
  const f=S.u[ix(s,p,FTR)];if(f&&hostile(S,s,T.sd)){S.u[ix(s,p,FTR)]=0;T.fresh[s*NT+FTR]=0;I.a[FTR]+=f;I.src.push([s,FTR,f,0])}
  if(!I.a.some(x=>x)){S.u[ix(s,p,TP)]=0;for(const k in T.amph)T.amph[k]=T.amph[k].filter(m=>m.to!==s);T.ev.push({e:'tplost',s});continue}
  const r=battle(S,T,s);const rt=putBack(S,T,s,r.a,r.q,I);T.ev.push({e:'battle',s,...r,rt});
  if(hostile(S,s,T.sd)){ // not cleared: landings from this zone are called off; transports and cargo withdraw or are lost
   for(const k in T.amph){T.amph[k]=T.amph[k].filter(m=>{if(m.to!==s)return true;S.u[ix(s,p,TP)]--;if(!hostile(S,m.load,T.sd)){S.u[ix(m.load,p,TP)]++;for(const[t,l]of m.cargo)S.u[ix(l,p,t)]++}else T.ev.push({e:'tplost',s});return false})}
  }}
 const lands=new Set();for(const k in T.inc)if(!isSea(+k))lands.add(+k);for(const k in T.amph)if(T.amph[k].length)lands.add(+k);
 for(const s of lands){const am=T.amph[s]||[];let ex=null;if(am.length){ex=new Uint8Array(NT);for(const m of am)for(const[t]of m.cargo)ex[t]++}
  const I=incAt(T,s);const r=battle(S,T,s,ex);const won=r.q===1&&r.a[INF]+r.a[TANK]>0;
  if(won){capture(S,T,s);const rt=putBack(S,T,s,r.a,1,I);const c=T.ev.pop();T.ev.push({e:'battle',s,...r,amph:!!ex,won:true});T.ev.push(c)}
  else{const rt=putBack(S,T,s,r.a,2,I);T.ev.push({e:'battle',s,...r,amph:!!ex,won:false,rt})}}
}
function landable(S,T,s,t,n){if(!isSea(s))return friendStart(S,T,s);if(t!==FTR)return false;return 2*S.u[ix(s,T.p,CV)]+2*(T.willCV&&T.willCV[s]||0)-S.u[ix(s,T.p,FTR)]>=n}
function landAir(S,T,i,to){const x=T.airOut[i];if(!x||x.done)return'already landed';if(air[x.at*N+to]>x.left)return'out of range';if(!landable(S,T,to,x.t,1))return'cannot land there';x.done=true;x.to=to;S.u[ix(to,T.p,x.t)]++;return null}
function noncombat(S,T,m){const{k,u,n,from,to}=m,p=T.p;
 if(k==='land'){if(u>TANK||isSea(to)||SIDE[S.own[to]]!==T.sd)return'must stay in friendly territory';let ok=landAdj[from].includes(to);if(!ok&&u===TANK)ok=landAdj[from].some(q=>SIDE[S.own[q]]===T.sd&&landAdj[q].includes(to));if(!ok)return'out of range';if(!takeFresh(S,T,from,u,n))return'units not available';S.u[ix(to,p,u)]+=n;return null}
 if(k==='air'){if(u!==FTR&&u!==BMB)return'not an aircraft';if(air[from*N+to]>MOV[u])return'out of range';if(!landable(S,T,to,u,n))return'cannot land there';if(!takeFresh(S,T,from,u,n))return'units not available';S.u[ix(to,p,u)]+=n;return null}
 if(k==='sea'){if(!isSea(from)||!isSea(to)||u<SUB)return'bad sea move';if(hostile(S,to,T.sd))return'hostile sea zone';if(seaD(S,T,from,to,u===SUB)>2)return'out of range';if(!takeFresh(S,T,from,u,n))return'units not available';S.u[ix(to,p,u)]+=n;return null}
 if(k==='amph'){if(SIDE[S.own[m.drop]]!==T.sd)return'must offload in friendly territory';if(hostile(S,to,T.sd))return'hostile sea zone';const e=transportOk(S,T,from,m.load,to,m.drop,m.cargo);if(e)return e;takeFresh(S,T,from,TP,1);for(const[t,l]of m.cargo){takeFresh(S,T,l,t,1);S.u[ix(m.drop,p,t)]++}S.u[ix(to,p,TP)]++;return null}
 return'unknown move'}
function place(S,T,u,n,fac,at){const p=T.p;if(T.buy[u]<n)return'not purchased';if(!FAC[fac]||T.start[fac]!==p||S.own[fac]!==p)return'no usable factory';const used=T.placed[fac]||0;if(used+n>IPC[fac])return'factory limit '+IPC[fac];
 if(u<=TANK||u===BMB){if(at!==fac)return'must be placed at the factory'}else if(u===FTR){if(at!==fac&&!(coast[fac].includes(at)&&2*S.u[ix(at,p,CV)]-S.u[ix(at,p,FTR)]>=n))return'needs factory or carrier'}else if(!coast[fac].includes(at))return'ships go in an adjacent sea zone';
 T.buy[u]-=n;T.placed[fac]=used+n;S.u[ix(at,p,u)]+=n;return null}
function endTurn(S,T){const p=T.p;
 for(const x of T.airOut)if(!x.done){T.ev.push({e:'ditch',t:x.t,s:x.at})}
 for(let s=NL;s<N;s++){const x=S.u[ix(s,p,FTR)]-2*S.u[ix(s,p,CV)];if(x>0){S.u[ix(s,p,FTR)]-=x;for(let i=0;i<x;i++)T.ev.push({e:'ditch',t:FTR,s})}}
 let ref=0;for(let t=0;t<NT;t++){ref+=T.buy[t]*COST[t];T.buy[t]=0}S.ipc[p]+=ref;
 let inc=0;if(capHeld(S,p)){inc=income(S,p);S.ipc[p]+=inc}T.income=inc;
 if(p===3&&SIDE[S.own[CAP[1]]]===0&&SIDE[S.own[CAP[3]]]===0)S.win=0;
 if(p===4){let c=0;for(const q of [0,2,4])if(SIDE[S.own[CAP[q]]]===1)c++;if(c>=2)S.win=1}
 S.turn=(p+1)%5;if(S.turn===0)S.round++}
const api={D,INF,TANK,FTR,BMB,SUB,DD,TP,CV,BB,NT,NP,COST,ATT,DEF,MOV,UN,PN,SIDE,names,N,NL,id,isSea,IPC,FAC,ORIG,adj,landAdj,seaAdj,coast,CAP,air,rnd,newGame,clone,ix,cnt,income,sideTotal,sumSide,hostile,tuv,capHeld,fight,odds,beginTurn,canal,seaD,friendStart,buy,combat,resolve,landAir,landable,noncombat,place,endTurn,enemyAt,transportOk,ALLT,WAR};
if(typeof module!=='undefined')module.exports=api;else root.AA=api;
})(typeof self!=='undefined'?self:this);
