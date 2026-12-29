/* After-action writer: reads a finished (or partial) game record and tells how it went. Every claim is computed from the record. */
(function(root){
const nod=typeof module!=='undefined',E=nod?require('./engine.js'):root.AA,A=nod?require('./ai.js'):root.AI,P=nod?require('./pack.js'):root.PACK,O=nod?require('./orders.js'):root.ORD;
const NM=['the Soviets','Germany','Britain','Japan','the United States'],ADJ=['Soviet','German','British','Japanese','American'];
const set=a=>new Set(a.map(n=>E.id[n]));
const R=[['the eastern front',set(['Russia','Caucasus','Urals','Archangel','Karelia','West Russia','Ukraine','Eastern Europe'])],['the Soviet Far East',set(['Siberia','Soviet Far East'])],['western Europe',set(['Western Europe','Germany','Southern Europe','Norway Finland','United Kingdom','Iceland','Gibraltar'])],
 ['Africa and the Middle East',set(['North Africa','Anglo-Egypt Sudan','Middle East','Union of South Africa','French West Africa','French Equatorial Africa','Belgian Congo Kenya','Italian East Africa','French Madagascar'])],['China',set(['Coastal China','Manchuria','Szechwan','Northwestern China'])],['Southeast Asia and India',set(['Southeast Asia','India'])],
 ['the Pacific islands',set(['Philippine Islands','Borneo','East Indies','New Guinea','Solomon Islands','Australia','New Zealand','Caroline Islands','Wake Island','Midway','Hawaiian Islands','Okinawa','Iwo Jima','Japan'])]];
const region=s=>{if(E.isSea(s)){const z=+E.names[s].slice(2);return z<=17||(z>=21&&z<=26)?'the Atlantic and Mediterranean':z>=27&&z<=34?'the Indian Ocean':'the Pacific'}for(const[n,x]of R)if(x.has(s))return n;return'the Americas'};
const list=a=>a.length<2?a.join(''):a.slice(0,-1).join(', ')+' and '+a[a.length-1],cap=s=>s[0].toUpperCase()+s.slice(1),CN={'Russia':'Moscow','Germany':'Berlin','Japan':'Tokyo','United Kingdom':'London','Eastern United States':'Washington'},nm=s=>E.isSea(s)?'sea zone '+E.names[s].slice(2):CN[E.names[s]]||E.names[s];
const val=(a,b)=>{let v=0;for(let k=0;k<9;k++)v+=(a[k]-b[k])*E.COST[k];return v};
const phase=(r,n)=>r<=Math.max(3,n*.34)?'early on':r<=Math.max(6,n*.7)?'in the middle of the game':'late on';
function digest(turns,first){const n=turns.length?turns[turns.length-1].r:0,F=[0,1,2,3,4].map(p=>({p,buy:new Array(9).fill(0),reg:{},rounds:{},caps:[],lost:[],docs:[],net:0}));
 const big=[],share=[];let own=P.unpackState(first).own;const capital=[];
 for(const t of turns){const f=F[t.p];(t.buy||[]).forEach((x,k)=>f.buy[k]+=x*E.COST[k]);if(!f.docs.length||f.docs[f.docs.length-1][0]!==t.doc)f.docs.push([t.doc,t.r]);const rr=f.rounds[t.r]=f.rounds[t.r]||{};
  for(const e of t.ev){if(e.e==='b'&&e.D.some(x=>x)){const g=region(e.s),w=val(e.A,[0,0,0,0,0,0,0,0,0]),lost=val(e.A,e.a),kill=val(e.D,e.d);const q=f.reg[g]=f.reg[g]||{w:0,net:0,n:0,won:0,caps:0};q.w+=w;q.net+=kill-lost;q.n++;q.won+=e.w?1:0;f.net+=kill-lost;rr[g]=(rr[g]||0)+Math.min(w,1.5*val(e.D,[0,0,0,0,0,0,0,0,0]));big.push({r:t.r,p:t.p,s:e.s,w:e.w,od:e.od,lost,kill,size:lost+kill})}
   if(e.e==='c'){const old=e.o,g=region(e.t);if(!f.reg[g])f.reg[g]={w:0,net:0,n:0,won:0,caps:0};f.reg[g].caps++;rr[g]=(rr[g]||0)+4+3*E.IPC[e.t];f.caps.push([e.t,t.r]);if(old>=0)F[old].lost.push([e.t,t.r]);if(E.CAP.includes(e.t))capital.push({s:e.t,r:t.r,p:t.p,to:e.n})}}
  if(t.p===4&&t.x!=null)share.push([t.r,t.x])}
 return{n,F,big,share,capital}}
/* main theater per faction in consecutive stretches of play; a pivot needs a clear, lasting change */
function theaters(f,n){const w=Math.max(3,Math.round(n/4)),o=[];for(let a=1;a<=n;a+=w){const s={};for(let r=a;r<a+w&&r<=n;r++)for(const g in f.rounds[r]||{})s[g]=(s[g]||0)+f.rounds[r][g];const T=Object.entries(s).sort((x,y)=>y[1]-x[1]),tot=T.reduce((x,y)=>x+y[1],0);if(!T.length||tot<(o.length?26:12))continue;const l=o[o.length-1];if(l&&l.g===T[0][0])l.b=Math.min(n,a+w-1);else o.push({g:T[0][0],a,b:Math.min(n,a+w-1),sh:T[0][1]/tot,second:T[1]&&T[1][1]/tot>.3?T[1][0]:null})}return o}
const VERD={axis_win:'The Axis won outright by holding two Allied capitals',allies_win:'The Allies won outright by taking Berlin and Tokyo',axis_concession:'The Axis won when the Allies conceded',allies_concession:'The Allies won when the Axis conceded',axis_ahead:'The Axis was ahead at the round limit',allies_ahead:'The Allies were ahead at the round limit',even:'Neither side had a clear lead at the round limit'};
const what=b=>{const T=b.reduce((a,x)=>a+x,0)||1,s=(b[4]+b[5]+b[6]+b[7]+b[8])/T,l=(b[0]+b[1])/T,air=(b[2]+b[3])/T;return[s,l,air]};
function write(turns,first,cfg,out){if(!turns.length)return{lead:'Nothing has happened yet.',blocks:[]};const D=digest(turns,first),{n,F,big,share,capital}=D,B=[];const S=P.unpackState(turns[turns.length-1].st);
 const x=share.length?share[share.length-1][1]:43;const mos=capital.filter(c=>c.s===E.CAP[0]&&E.SIDE[c.p]===1);
 let lead=out?`${VERD[out.v]}, ${out.r} rounds in. The Axis finished with ${x.toFixed(0)}% of the world's income and forces.`:`So far, through round ${n}, the Axis holds ${x.toFixed(0)}% of the world's income and forces.`;
 if(mos.length){const back=capital.find(c=>c.s===E.CAP[0]&&E.SIDE[c.p]===0&&c.r>=mos[0].r);lead+=` Moscow fell to ${NM[mos[0].p]} in round ${mos[0].r}, ${phase(mos[0].r,n)}${back?`, and was retaken in round ${back.r}`:''}.`}else lead+=' Moscow never fell.';
 // how each faction's war went
 const lines=[];for(const p of [1,3,0,2,4]){const f=F[p],th=theaters(f,n);let s='';if(!th.length){s=`${cap(NM[p])} did little attacking and mostly held ground.`}else{
   s=`${cap(NM[p])} ${p===0||p===4||p===2?'fought':'pushed'} first in ${th[0].g}${th[0].second?`, with a second effort in ${th[0].second}`:''}`;
   const took=th[0]?f.caps.filter(c=>region(c[0])===th[0].g&&c[1]<=th[0].b&&E.IPC[c[0]]).map(c=>nm(c[0])):[];const u=[...new Set(took)].slice(0,3);if(u.length)s+=`, taking ${list(u)}`;s+='.';
   for(let i=1;i<th.length&&i<4;i++){const c=th[i],pr=th[i-1];// the most notable event for this faction shortly before the shift
    const ev=[];for(const q of capital)if(q.r>=c.a-2&&q.r<=c.a)ev.push([9,`${nm(q.s)} fell in round ${q.r}`]);
    for(const q of f.caps)if(q[1]>=c.a-2&&q[1]<=c.a&&E.FAC[q[0]]&&!E.CAP.includes(q[0])&&region(q[0])===pr.g)ev.push([5,`taking ${nm(q[0])} in round ${q[1]}`]);for(const q of f.lost)if(q[1]>=c.a-2&&q[1]<=c.a&&region(q[0])===c.g&&(E.FAC[q[0]]||E.IPC[q[0]]>0))ev.push([7,`losing ${nm(q[0])} in round ${q[1]}`]);
    const bb=big.filter(q=>q.p===p&&!q.w&&q.r>=c.a-2&&q.r<=c.a&&region(q.s)===pr.g&&q.lost>=15).sort((a,b)=>b.lost-a.lost)[0];if(bb)ev.push([6,`a failed attack on ${nm(bb.s)} in round ${bb.r}`]);ev.sort((a,b)=>b[0]-a[0]);
    s+=` From round ${c.a} the weight shifted to ${c.g}${ev.length?`, after ${ev[0][1]}`:''}.`}
   const dc=f.docs;if(p===cfg.tester&&dc.length>1)s+=` Its plan changed from ${A.DOC[p][dc[0][0]].n} to ${A.DOC[p][dc[dc.length-1][0]].n} in round ${dc[dc.length-1][1]}.`}
  const[sh,,ai]=what(f.buy);if(sh>.4)s+=` Ships took ${Math.round(sh*100)}% of its money.`;else if(ai>.4)s+=` Aircraft took ${Math.round(ai*100)}% of its money.`;
  const i0=[7,12,12,9,17][p],i1=E.capHeld(S,p)?E.income(S,p):0;s+=E.capHeld(S,p)?` Income went from ${i0} to ${i1}.`:` It ended with its capital in enemy hands.`;lines.push(s)}
 B.push(['How each side fought',lines]);
 // turning moments
 const M=[];for(const c of capital)M.push([c.r,30,`Round ${c.r}: ${ADJ[c.p]} forces took ${nm(c.s)}.`]);
 let sw=null;for(let i=1;i<share.length;i++){const d=share[i][1]-share[i-1][1];if(!sw||Math.abs(d)>Math.abs(sw[1]))sw=[share[i][0],d]}if(sw&&Math.abs(sw[1])>=4)M.push([sw[0],20,`Round ${sw[0]}: the biggest swing of the game, ${Math.abs(sw[1]).toFixed(0)} points toward the ${sw[1]>0?'Axis':'Allies'}.`]);
 for(const b of [...big].sort((a,b)=>b.size-a.size).slice(0,3))if(b.size>=30&&!capital.some(c=>c.s===b.s&&c.r===b.r))M.push([b.r,b.size/3,`Round ${b.r}: ${NM[b.p]} ${b.w?'won':'failed'} at ${nm(b.s)}, losing ${b.lost} IPCs of units and destroying ${b.kill}.`]);
 for(const b of big.filter(b=>b.size>=24&&(b.w&&b.od<=.35||!b.w&&b.od>=.75)).sort((a,b)=>b.size-a.size).slice(0,2))if(!M.some(m=>m[2].includes(nm(b.s))&&m[0]===b.r))M.push([b.r,12,`Round ${b.r}: ${NM[b.p]} ${b.w?'won':'lost'} at ${nm(b.s)} against the odds (${Math.round(b.od*100)}% to win).`]);
 for(const f of F)for(const[t,r]of f.lost)if(E.FAC[t]&&!E.CAP.includes(t)&&!M.some(m=>m[2].includes(nm(t))))M.push([r,9,`Round ${r}: ${NM[f.p]} lost the factory in ${nm(t)}.`]);
 M.sort((a,b)=>b[1]-a[1]);if(M.length)B.push(['Major moments',M.slice(0,7).sort((a,b)=>a[0]-b[0]).map(m=>m[2])]);
 // what paid and what did not: trades by faction and region
 const G=[];for(const f of F)for(const g in f.reg){const q=f.reg[g];if(q.w>=30)G.push({p:f.p,g,...q})}
 const good=G.filter(q=>q.net>=8||(q.caps>=3&&q.net>-6)).sort((a,b)=>(b.net+3*b.caps)-(a.net+3*a.caps)).slice(0,3),bad=G.filter(q=>q.net<=-10).sort((a,b)=>a.net-b.net).slice(0,3);
 const say=q=>`${cap(ADJ[q.p])} attacks in ${q.g}: won ${q.n===1?(q.won?'the only battle':'none of 1 battle'):q.won+' of '+q.n+' battles'}, ${q.net===0?'traded evenly':q.net>0?'destroyed '+q.net+' IPCs more than they cost':'cost '+-q.net+' IPCs more than they destroyed'}${q.caps?`, ${q.caps} ${q.caps===1?'capture':'captures'}`:''}.`;
 if(good.length)B.push(['What worked',good.map(say)]);if(bad.length)B.push(['What did not',bad.map(say)]);
 let lu=0;for(const t of turns)for(const e of t.ev)if(e.e==='b')lu+=O.luck(e.A,e.D,e.a,e.d,e.s)*(E.SIDE[t.p]?1:-1);
 B.push(['Luck',[Math.abs(lu)<12?'The dice were about even over the game.':`The dice favored the ${lu>0?'Axis':'Allies'} by about ${Math.abs(lu).toFixed(0)} IPCs of units over the whole game. ${out&&/win|conc|ahead/.test(out.v)?((lu>0)===/^axis/.test(out.v)?'That helped the side that came out ahead.':'The side that came out ahead did so despite that.'):''}`]]);
 return{lead,blocks:B}}
const text=w=>w.lead+'\n'+w.blocks.map(([h,l])=>h+'\n'+l.map(x=>'- '+x).join('\n')).join('\n');
const api={write,text,region,digest};if(nod)module.exports=api;else root.STORY=api;
})(typeof self!=='undefined'?self:this);
