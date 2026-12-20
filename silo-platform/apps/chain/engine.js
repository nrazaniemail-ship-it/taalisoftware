/* ===== هستهٔ محاسباتی «زنجیره سیلو» — برگردان جاوااسکریپت مدل Python (silo_app/model.py) ===== */
const ENG=(function(){
const sum=a=>a.reduce((s,v)=>s+v,0), clone=o=>JSON.parse(JSON.stringify(o));
const hav=(a,b,c,d)=>{const r=6371,p1=a*Math.PI/180,p2=c*Math.PI/180,dp=p2-p1,dl=(d-b)*Math.PI/180,h=Math.sin(dp/2)**2+Math.cos(p1)*Math.cos(p2)*Math.sin(dl/2)**2;return 2*r*Math.asin(Math.sqrt(h))};
const cardinal=(x,mn,op,mx)=>{if(x<=mn||x>=mx)return 0;return (x-mx)*(x-mn)**2/((op-mn)*((op-mn)*(x-op)-(op-mx)*(op+mn-2*x)))};
const crf=(r,n)=>r/(1-(1+r)**(-n));
const TKEY={semi:'semi',concrete:'concrete',conv:'concrete',metal:'metal'};
function rng(seed){let s=seed>>>0||1;return()=>{s^=s<<13;s>>>=0;s^=s>>>17;s^=s<<5;s>>>=0;return s/4294967296}}
/* --- جدول کیفیت (ضایعات و انرژی هر تن) --- */
function qualityTables(D,p){const q=D.q,out={};
  for(const z in D.climate){out[z]={};const [Tm,A]=D.climate[z];
    for(const ty in D.types){const a=D.types[ty];let loss=0;const mon=[];
      for(let k=0;k<p.residence_weights.length;k++){const m=(p.residence_start_month+k)%12,c=Math.cos(2*Math.PI*(m-6.5)/12);
        const Ta=Tm+A*c,T=Tm+a.damp*(Ta-Tm)+a.solar*Math.max(0,c);
        const Tc=Math.min(Math.max(T,5),45),ts=q.T0*Math.exp(-q.KT*(Tc-20)-q.KM*(a.M-12));
        const Dd=30/ts,dml=q.DML*Dd,ins=q.INS*a.ins*cardinal(T,15,32,40);
        mon.push({month:m+1,T,dml,ins,w:p.residence_weights[k]});loss+=p.residence_weights[k]*(dml+ins)}
      const area=1/(q.rho*a.depth);let fan=0;
      if(a.fan_h){const dpl=q.a*q.Q*q.Q/Math.log(1+q.b*q.Q),P=q.Q*area*dpl*a.depth/q.eff;fan=P*a.fan_h/1000}
      out[z][ty]={loss,kwh:fan+a.handling,fan,monthly:mon}}}
  return out}
/* --- ساخت نمونه --- */
function build(D,over){const p=Object.assign({},D.p,over||{}),C=D.counties,nC=C.length,sf=p.supply_factor;
  const supply=C.map(c=>c.supply*sf/(D.p.supply_factor||1)),tot=sum(supply),tab=qualityTables(D,p),cr=crf(p.interest,p.life_years);
  const dests=D.dests,nK=dests.length,demand=dests.map(d=>d.share*tot),facs=[];
  const add=o=>{o.id=facs.length;facs.push(o);return o};
  const convOf={},semiOf={};
  C.forEach((c,i)=>{
    [['concrete',c.conc],['metal',c.metal],['semi',c.semi]].forEach(([ty,cap])=>{if(cap>0){const f=add({key:null,name:`موجود-${ty}-${c.n}`,ci:i,typ:ty,kind:'existing',cap,lat:c.lat,lon:c.lon,zone:c.zone,fixed:0,capex:0});if(ty==='semi')semiOf[i]=f.id}});
    if(p.pipeline_available&&c.uc>0)add({key:null,name:`درحال‌ساخت-${c.n}`,ci:i,typ:'concrete',kind:'uc',cap:c.uc,lat:c.lat,lon:c.lon,zone:c.zone,fixed:0,capex:0});
    const cv=Math.min(c.cv,c.semi);
    if(cv>0){const cx=cv*p.capex_per_t.conv*p.capex_factor;const f=add({key:'v|'+c.n,name:`تبدیل-${c.n}`,ci:i,typ:'conv',kind:'conv',cap:cv,lat:c.lat,lon:c.lon,zone:c.zone,fixed:cx*cr,capex:cx});convOf[i]=f.id}});
  const cidx={};C.forEach((c,i)=>cidx[c.n]=i);
  D.sites.forEach((s,si)=>{if(s.on===false)return;const i=cidx[s.c];D.classes.forEach((cl,ci)=>{const cx=cl.cap*p.capex_per_t[cl.typ]*cl.sf*p.capex_factor;
    add({key:`n|${s.c}|${s.k}|${ci}`,name:`جدید-${s.c}-${s.k+1}-${cl.typ==='metal'?'فلزی':'بتنی'}-${cl.cap/1000}هزار`,ci:i,typ:cl.typ,kind:'new',cap:cl.cap,lat:s.lat,lon:s.lon,zone:C[i].zone,fixed:cx*cr,capex:cx,site:s.c+'-'+(s.k+1),siteKey:s.c+'|'+s.k,sidx:si})})});
  const nF=facs.length,rf=p.road_factor,Dcf=[],Dfk=[],Dck=[];
  for(let i=0;i<nC;i++){Dcf.push(facs.map(f=>hav(C[i].lat,C[i].lon,f.lat,f.lon)*rf));Dck.push(dests.map(d=>hav(C[i].lat,C[i].lon,d.lat,d.lon)*rf))}
  for(let f=0;f<nF;f++)Dfk.push(dests.map(d=>hav(facs[f].lat,facs[f].lon,d.lat,d.lon)*rf));
  const lm=p.loss_value_mult,price=p.price_per_t;
  const perT=facs.map(f=>{const t=tab[f.zone][f.typ],ox=p.opex_per_t[f.typ==='semi'?'semi':(f.typ==='metal'?'metal':'concrete')];
    return{cost:ox+t.loss*price*lm+t.kwh*p.energy_tariff,energy:t.kwh,loss:t.loss,co2:t.kwh*p.ef_grid_kg_per_kwh/1000}});
  return{D,p,nC,nK,nF,C,supply,demand,dests,facs,tab,Dcf,Dfk,Dck,perT,convOf,semiOf,sites:[...new Set(facs.filter(f=>f.kind==='new').map(f=>f.siteKey))],
    byKey:Object.fromEntries(facs.filter(f=>f.key).map(f=>[f.key,f.id]))}}
/* --- شار با کمینه هزینه (SSP + SPFA) --- */
function mcf(N,edges){const head=new Int32Array(N).fill(-1),to=[],cap=[],cost=[],nxt=[];
  const ae=(u,v,c,w)=>{to.push(v);cap.push(c);cost.push(w);nxt.push(head[u]);head[u]=to.length-1;to.push(u);cap.push(0);cost.push(-w);nxt.push(head[v]);head[v]=to.length-1;return to.length-2};
  const ids=edges.map(e=>ae(e[0],e[1],e[2],e[3]));return{ids,run(S,T){let flow=0;const dist=new Float64Array(N),inq=new Uint8Array(N),pe=new Int32Array(N);
    for(;;){dist.fill(Infinity);pe.fill(-1);dist[S]=0;const q=[S];inq[S]=1;let qi=0;
      while(qi<q.length){const u=q[qi++];inq[u]=0;for(let e=head[u];e>=0;e=nxt[e]){if(cap[e]>1e-9&&dist[u]+cost[e]<dist[to[e]]-1e-12){dist[to[e]]=dist[u]+cost[e];pe[to[e]]=e;if(!inq[to[e]]){inq[to[e]]=1;q.push(to[e])}}}
        if(qi>200000){q.splice(0,qi);qi=0}}
      if(dist[T]===Infinity)break;let b=Infinity;for(let v=T;v!==S;v=to[pe[v]^1])b=Math.min(b,cap[pe[v]]);
      for(let v=T;v!==S;v=to[pe[v]^1]){cap[pe[v]]-=b;cap[pe[v]^1]+=b}flow+=b}return flow},flowOf:id=>cap[id^1]}}
function evaluate(I,openSet,opts){const p=I.p,{nC,nK}=I,open=openSet||new Set();
  const act=[];I.facs.forEach(f=>{if(f.kind==='existing'||f.kind==='uc'||(f.key&&open.has(f.key)))act.push(f.id)});
  const tr=p.transport_per_tkm,ef=p.ef_transport_kg_per_tkm/1000,ol=p.open_loss_frac,lm=p.loss_value_mult,price=p.price_per_t;
  const nA=act.length,S=0,T=1,cN=2,fin=a=>2+nC+2*a,fout=a=>3+nC+2*a,dN=2+nC+2*nA,N=dN+nK;
  const edges=[],meta=[];let fixed=0,capex=0;
  for(let i=0;i<nC;i++)edges.push([S,cN+i,I.supply[i],0]),meta.push(null);
  const uPen=p.unstored_penalty+ol*price*lm;
  act.forEach((fid,a)=>{const f=I.facs[fid];let thr=f.cap*p.turnover[TKEY[f.typ]];
    if(f.typ==='semi'&&I.convOf[f.ci]!==undefined&&open.has(I.facs[I.convOf[f.ci]].key))thr-=I.facs[I.convOf[f.ci]].cap*p.turnover.semi;
    if(f.key){fixed+=f.fixed;capex+=f.capex}
    edges.push([fin(a),fout(a),Math.max(thr,0),0]);meta.push({t:'t',f:fid});
    for(let i=0;i<nC;i++)if(I.Dcf[i][fid]<=p.max_link_km){edges.push([cN+i,fin(a),Infinity,I.Dcf[i][fid]*tr+I.perT[fid].cost]);meta.push({t:'x',i,f:fid})}
    for(let k=0;k<nK;k++){edges.push([fout(a),dN+k,Infinity,I.Dfk[fid][k]*tr]);meta.push({t:'w',f:fid,k})}});
  for(let i=0;i<nC;i++)for(let k=0;k<nK;k++){edges.push([cN+i,dN+k,Infinity,I.Dck[i][k]*tr+uPen]);meta.push({t:'u',i,k})}
  for(let k=0;k<nK;k++)edges.push([dN+k,T,I.demand[k],0]),meta.push(null);
  const g=mcf(N,edges),fl=g.run(S,T);
  const m={cost:fixed,energy:0,loss:0,co2:0},comp={capex:fixed,opex:0,energy:0,lossv:0,trans:0,unst:0};let stored=0,unst=0,tkm=0;
  const X=[],W=[],U=[],use={};
  meta.forEach((e,idx)=>{if(!e)return;const v=g.flowOf(g.ids[idx]);if(v<1e-6)return;
    if(e.t==='x'){const d=I.Dcf[e.i][e.f],pt=I.perT[e.f],f=I.facs[e.f],tb=I.tab[f.zone][f.typ];
      m.cost+=v*(d*tr+pt.cost);m.energy+=v*pt.energy;m.loss+=v*pt.loss;m.co2+=v*(d*ef+pt.co2);stored+=v;tkm+=v*d;
      comp.trans+=v*d*tr;comp.opex+=v*p.opex_per_t[f.typ==='semi'?'semi':(f.typ==='metal'?'metal':'concrete')];comp.energy+=v*pt.energy*p.energy_tariff;comp.lossv+=v*tb.loss*price*lm;
      X.push({i:e.i,f:e.f,v});use[e.f]=(use[e.f]||0)+v}
    else if(e.t==='w'){const d=I.Dfk[e.f][e.k];m.cost+=v*d*tr;m.co2+=v*d*ef;tkm+=v*d;comp.trans+=v*d*tr;W.push({f:e.f,k:e.k,v})}
    else if(e.t==='u'){const d=I.Dck[e.i][e.k];m.cost+=v*(d*tr+uPen);m.loss+=v*ol;m.co2+=v*d*ef;unst+=v;tkm+=v*d;comp.trans+=v*d*tr;comp.unst+=v*uPen;U.push({i:e.i,k:e.k,v})}});
  return{m,comp,stored,unst,tkm,capex,fixed,X,W,U,use,act,flow:fl}}
function finance(I,plan,base,fin){const disc=fin.disc,n=fin.years;const ben=base.m.cost-(plan.m.cost-plan.fixed);
  const ann=disc>0?(1-(1+disc)**(-n))/disc:n,npv=-plan.capex+ben*ann;
  const f=r=>-plan.capex+ben*(r>0?(1-(1+r)**(-n))/r:n);let lo=-0.5,hi=5,irr=NaN;if(f(lo)*f(hi)<0){for(let k=0;k<80;k++){const mid=(lo+hi)/2;(f(lo)*f(mid)<=0)?hi=mid:lo=mid}irr=(lo+hi)/2}
  return{benefit:ben,capex:plan.capex,npv,irr,payback:ben>0?plan.capex/ben:Infinity,ann}}
/* --- NSGA-II (کلید تصادفی) --- */
const OBJ=['cost','energy','loss','co2'];
const dom=(a,b)=>{let s=false;for(let k=0;k<a.length;k++){if(a[k]>b[k])return false;if(a[k]<b[k])s=true}return s};
function fronts(F){const n=F.length,S=Array.from({length:n},()=>[]),c=new Int32Array(n),fr=[[]];for(let i=0;i<n;i++)for(let j=0;j<n;j++){if(i===j)continue;if(dom(F[i],F[j]))S[i].push(j);else if(dom(F[j],F[i]))c[i]++}
  for(let i=0;i<n;i++)if(!c[i])fr[0].push(i);let k=0;while(fr[k].length){const nx=[];for(const i of fr[k])for(const j of S[i])if(--c[j]===0)nx.push(j);k++;fr.push(nx)}fr.pop();return fr}
function crowd(F,idx){const d=new Float64Array(idx.length);if(idx.length<=2)return d.fill(Infinity);for(let m=0;m<F[0].length;m++){const o=idx.map((_,a)=>a).sort((a,b)=>F[idx[a]][m]-F[idx[b]][m]);d[o[0]]=d[o[o.length-1]]=Infinity;const r=F[idx[o[o.length-1]]][m]-F[idx[o[0]]][m]||1;for(let a=1;a<o.length-1;a++)d[o[a]]+=(F[idx[o[a+1]]][m]-F[idx[o[a-1]]][m])/r}return d}
function Gene(I,pNone){const sites=I.sites,bySite={};I.facs.forEach(f=>{if(f.kind==='new')(bySite[f.siteKey]=bySite[f.siteKey]||[]).push(f.key)});
  const convs=Object.values(I.convOf).map(id=>I.facs[id].key),n=sites.length+convs.length;
  return{n,decode(g){const s=new Set();sites.forEach((k,a)=>{if(g[a]>=pNone){const L=bySite[k];s.add(L[Math.min(Math.floor((g[a]-pNone)/(1-pNone)*L.length),L.length-1)])}});convs.forEach((k,b)=>{if(g[sites.length+b]>0.5)s.add(k)});return s},
    encode(keys,r){const g=new Array(n);sites.forEach((k,a)=>{const L=bySite[k],j=L.findIndex(x=>keys.has(x));g[a]=j<0?r()*pNone*0.95:pNone+(j+0.5)/L.length*(1-pNone)});convs.forEach((k,b)=>g[sites.length+b]=keys.has(k)?0.75:0.25);return g}}}
const keyStr=s=>[...s].sort().join(',');
async function nsga2(I,o,onp){const r=rng(o.seed||1),G=Gene(I,o.pNone||.45),cache=new Map(),pop=o.pop,ev=g=>{const s=G.decode(g),k=keyStr(s);let c=cache.get(k);if(!c){const e=evaluate(I,s);c={s,e,f:OBJ.map(x=>e.m[x])};cache.set(k,c)}return c};
  let P=Array.from({length:pop},()=>Array.from({length:G.n},r));if(o.seeds)o.seeds.slice(0,pop>>1).forEach((s,i)=>P[i]=G.encode(new Set(s),r));
  let C=P.map(ev);const yld=()=>new Promise(x=>setTimeout(x,0));
  for(let gen=0;gen<o.gens;gen++){if(onp&&(await onp(gen,o.gens))===false)return null;
    const F=C.map(c=>c.f),fr=fronts(F),rank=new Int32Array(F.length),cd=new Float64Array(F.length);fr.forEach((idx,k)=>{const d=crowd(F,idx);idx.forEach((i,a)=>{rank[i]=k;cd[i]=d[a]})});
    const tour=()=>{const a=Math.floor(r()*pop),b=Math.floor(r()*pop);return(rank[a]<rank[b]||(rank[a]===rank[b]&&cd[a]>cd[b]))?a:b};
    const Q=[];while(Q.length<pop){const p1=P[tour()],p2=P[tour()],ch=p1.map((x,j)=>{const u=r(),be=u<=.5?(2*u)**(1/16):(1/(2*(1-u)))**(1/16);let c=.5*((1+be)*x+(1-be)*p2[j]);if(r()<2/G.n){const z=Math.sqrt(-2*Math.log(r()+1e-12))*Math.cos(2*Math.PI*r());c+=0.25*z}return Math.min(1,Math.max(0,c))});Q.push(ch)}
    const CQ=Q.map(ev),R=P.concat(Q),CR=C.concat(CQ),FR=CR.map(c=>c.f),sel=[];
    for(const idx of fronts(FR)){if(sel.length+idx.length<=pop)sel.push(...idx);else{const d=crowd(FR,idx),ord=idx.map((_,a)=>a).sort((a,b)=>d[b]-d[a]);for(const a of ord){if(sel.length<pop)sel.push(idx[a])}break}}
    P=sel.map(i=>R[i]);C=sel.map(i=>CR[i]);await yld()}
  return[...cache.values()]}
function nondominated(F){return F.map((f,i)=>!F.some((g,j)=>j!==i&&dom(g,f)))}
function entropyW(X){const n=X.length,m=X[0].length,mn=Array.from({length:m},(_,j)=>Math.min(...X.map(r=>r[j]))),sm=Array.from({length:m},(_,j)=>sum(X.map(r=>r[j]-mn[j]))+1e-12*m);
  const d=Array.from({length:m},(_,j)=>{let e=0;for(let i=0;i<n;i++){const p=Math.max((X[i][j]-mn[j]+1e-12)/sm[j],1e-12);e-=p*Math.log(p)}return 1-e/Math.log(Math.max(n,2))}),s=sum(d);return s>0?d.map(x=>x/s):d.map(()=>1/m)}
function topsis(X,w){const m=X[0].length,nr=Array.from({length:m},(_,j)=>Math.sqrt(sum(X.map(r=>r[j]**2)))+1e-12),Z=X.map(r=>r.map((v,j)=>v/nr[j]*w[j])),b=Array.from({length:m},(_,j)=>Math.min(...Z.map(r=>r[j]))),wo=Array.from({length:m},(_,j)=>Math.max(...Z.map(r=>r[j])));
  return Z.map(r=>{const dp=Math.sqrt(sum(r.map((v,j)=>(v-b[j])**2))),dm=Math.sqrt(sum(r.map((v,j)=>(v-wo[j])**2)));return dm/(dp+dm+1e-12)})}
function spearman(x,y){const rk=a=>{const o=a.map((v,i)=>[v,i]).sort((p,q)=>p[0]-q[0]),r=new Array(a.length);o.forEach((p,k)=>r[p[1]]=k);return r},a=rk(x),b=rk(y),n=x.length,ma=(n-1)/2;let s=0,sa=0,sb=0;for(let i=0;i<n;i++){s+=(a[i]-ma)*(b[i]-ma);sa+=(a[i]-ma)**2;sb+=(b[i]-ma)**2}return s/Math.sqrt(sa*sb+1e-30)}
return{build,evaluate,finance,nsga2,nondominated,entropyW,topsis,spearman,clone,hav,OBJ,rng,qualityTables,keyStr,Gene}})();
if(typeof module!=='undefined')module.exports=ENG;
