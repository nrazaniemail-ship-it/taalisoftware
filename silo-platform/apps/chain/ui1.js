/* ===== ابزارها، وضعیت، سربرگ، نمودارها ===== */
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const nfc={};const nf=(v,d=0)=>{if(!isFinite(v))return v>0?'∞':'—';const k=d;return(nfc[k]=nfc[k]||new Intl.NumberFormat('fa-IR',{maximumFractionDigits:k,minimumFractionDigits:k})).format(v)};
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const sum=a=>a.reduce((s,v)=>s+v,0);
const OBJN=[{k:'cost',n:'هزینهٔ سالانهٔ سامانه',u:'میلیارد تومان',f:v=>nf(v/1000,0),s:'Z₁'},{k:'energy',n:'انرژی ذخیره‌سازی',u:'GWh',f:v=>nf(v/1e6,2),s:'Z₂'},{k:'loss',n:'ضایعات گندم',u:'تن',f:v=>nf(v,0),s:'Z₃'},{k:'co2',n:'انتشار CO₂e',u:'تن',f:v=>nf(v,0),s:'Z₄'}];
const TYPEFA={concrete:'بتنی',metal:'فلزی',semi:'نیمه‌مکانیزه',conv:'تبدیل‌شده'};
const S={D:ENG.clone(APP.data),I:null,base:null,plans:[],sel:0,tab:0,fin:{disc:APP.data.p.interest,years:25},w:null,sens:{},scen:null,layers:{img:1,cty:1,exi:1,uc:1,cand:1,sel:1,fx:1,fw:1,fu:1,dst:1,lab:1},node:null,busy:false,cancel:false,seedGA:false,mcStats:null};
let theme=null;try{theme=localStorage.getItem('silo.theme')}catch(e){}
if(theme)document.documentElement.dataset.theme=theme;
const toast=m=>{const t=document.createElement('div');t.className='toast';t.textContent=m;document.body.appendChild(t);setTimeout(()=>t.remove(),2600)};
const prog=x=>{const i=$('#prog i');if(i)i.style.width=Math.round(x*100)+'%'};
const yld=()=>new Promise(r=>setTimeout(r,0));
function T(head,rows,cls){return`<div class="tw"><table class="dt ${cls||''}"><tr>${head.map(h=>`<th>${h}</th>`).join('')}</tr>${rows.map(r=>`<tr${r._cls?` class="${r._cls}"`:''}${r._attr?' '+r._attr:''}>${r.map((c,i)=>`<td${typeof c==='number'||/^[\d٠-٩.,٫٬\-−+%]+$/.test(String(c).replace(/<[^>]*>/g,'').trim())?' class="n"':''}>${c}</td>`).join('')}</tr>`).join('')}</table></div>`}
/* --- وضعیت: ساخت نمونه و ارزیابی طرح‌ها --- */
const sig=()=>JSON.stringify([S.D.counties,S.D.sites,S.D.dests,S.D.classes,S.D.p,S.D.climate,S.D.types,S.D.q]);
let frontSig=null;
function evalPlan(keys,over,I0,B0){const I=I0||S.I,b=B0||S.base;const ks=keys.filter(k=>I.byKey[k]!==undefined),e=ENG.evaluate(I,new Set(ks));return{keys:ks,e,fin:ENG.finance(I,e,b,S.fin)}}
function rank(){const pl=S.plans;if(!pl.length)return;const F=pl.map(p=>ENG.OBJ.map(k=>p.e.m[k])),nd=ENG.nondominated(F);pl.forEach((p,i)=>p.nd=nd[i]);
  const ix=pl.map((_,i)=>i).filter(i=>nd[i]),X=ix.map(i=>F[i]);S.wEnt=ENG.entropyW(X);const w=S.w||S.wEnt,sc=ENG.topsis(X,w);pl.forEach(p=>p.top=-1);ix.forEach((i,a)=>pl[i].top=sc[a]);
  const cur=S.plans[S.sel]&&S.plans[S.sel].id;S.plans.sort((a,b)=>b.top-a.top);S.sel=Math.max(0,S.plans.findIndex(p=>p.id===cur))}
let pid=1;
function addPlans(list,origin){const have=new Set(S.plans.map(p=>ENG.keyStr(new Set(p.keys))));let n=0;
  for(const l of list){const ks=ENG.keyStr(new Set(l.keys));if(have.has(ks))continue;have.add(ks);const r=evalPlan(l.keys);S.plans.push({id:pid++,label:l.label,origin,...r});n++}return n}
function refresh(keepPlans=true){S.I=ENG.build(S.D);S.base=ENG.evaluate(S.I,new Set());
  S.plans=S.plans.map(p=>({...p,...evalPlan(p.keys)}));rank();renderHeader();renderTab()}
const cur=()=>S.plans[S.sel];
/* --- سربرگ --- */
function renderHeader(){const b=S.base.m,p=cur(),m=p?p.e.m:b;
  $('#kpis').innerHTML=OBJN.map((o,i)=>{const d=p?(m[o.k]/b[o.k]-1)*100:0;return`<div class="kpi k${i+1}"><b>${o.s} · ${o.n} (${o.u})</b><div class="v">${o.f(m[o.k])}</div><div class="d ${d>0.05?'up':d<-0.05?'dn':'eq'}">${nf(d,1)}٪ نسبت به «بدون پروژه»</div></div>`}).join('')+
  `<div class="kpi sel"><b>طرح انتخاب‌شده</b><select id="selPlan" aria-label="طرح انتخاب‌شده">${S.plans.map((q,i)=>`<option value="${i}" ${i===S.sel?'selected':''}>${q.nd?'':'(مغلوب) '}${esc(q.label)} · TOPSIS ${q.top>=0?nf(q.top,2):'—'}</option>`).join('')}</select>${p?`<div class="d eq" style="direction:rtl;text-align:right">${nf(p.e.capex/1000,0)} میلیارد سرمایه · NPV ${nf(p.fin.npv/1000,0)} · IRR ${isFinite(p.fin.irr)?nf(p.fin.irr*100,1)+'٪':'—'}${S.stale?' · <span class="up">جبهه کهنه است</span>':''}</div>`:''}</div>`;
  $('#selPlan').onchange=e=>{S.sel=+e.target.value;renderHeader();renderTab()}}
/* --- نمودارها --- */
function niceTicks(lo,hi,n=5){if(hi<=lo){hi=lo+1}const st0=(hi-lo)/n,mg=10**Math.floor(Math.log10(st0)),st=[1,2,2.5,5,10].map(k=>k*mg).find(s=>s>=st0)||10*mg,a=Math.floor(lo/st)*st,t=[];for(let v=a;;v+=st){t.push(+v.toFixed(10));if(v>=hi-1e-9*st)break}return t}
const XL=o=>`data-xl="${esc(JSON.stringify(o))}"`;
const svgW=(w,h,inner,extra='')=>`<svg class="chart" viewBox="0 0 ${w} ${h}" ${extra}>${inner}</svg>`;
function axes(w,h,pad,xt,yt,xf,yf,xl,yl,X,Y){let s=`<line class="ax" x1="${pad.l}" x2="${w-pad.r}" y1="${h-pad.b}" y2="${h-pad.b}"/><line class="ax" x1="${pad.l}" x2="${pad.l}" y1="${pad.t}" y2="${h-pad.b}"/>`;
  xt.forEach(v=>s+=`<line class="ax" x1="${X(v)}" x2="${X(v)}" y1="${pad.t}" y2="${h-pad.b}" opacity=".35"/><text class="mu" x="${X(v)}" y="${h-pad.b+14}" text-anchor="middle">${xf(v)}</text>`);
  yt.forEach(v=>s+=`<line class="ax" y1="${Y(v)}" y2="${Y(v)}" x1="${pad.l}" x2="${w-pad.r}" opacity=".35"/><text class="mu" x="${pad.l-5}" y="${Y(v)+3}" text-anchor="end">${yf(v)}</text>`);
  s+=`<text x="${(pad.l+w-pad.r)/2}" y="${h-6}" text-anchor="middle">${xl||''}</text><text transform="translate(12 ${(pad.t+h-pad.b)/2}) rotate(-90)" text-anchor="middle">${yl||''}</text>`;return s}
function scatter(o){const w=o.w||620,h=o.h||380,pad={l:60,r:16,t:14,b:42},xs=o.pts.map(p=>p.x),ys=o.pts.map(p=>p.y),xt=niceTicks(Math.min(...xs),Math.max(...xs)),yt=niceTicks(Math.min(...ys),Math.max(...ys)),
  X=v=>pad.l+(v-xt[0])/(xt[xt.length-1]-xt[0]||1)*(w-pad.l-pad.r),Y=v=>h-pad.b-(v-yt[0])/(yt[yt.length-1]-yt[0]||1)*(h-pad.t-pad.b);
  let s=axes(w,h,pad,xt,yt,o.xf,o.yf,o.xl,o.yl,X,Y);o.pts.forEach(p=>{s+=`<circle class="${p.cls||''}" data-i="${p.i}" cx="${X(p.x)}" cy="${Y(p.y)}" r="${p.r||4}" fill="${p.fill||'var(--accent)'}" opacity="${p.op||1}" stroke="${p.stroke||'none'}" stroke-width="2"><title>${esc(p.t||'')}</title></circle>`});return svgW(w,h,s,XL({head:[o.xl||'x',o.yl||'y','توضیح'],rows:o.pts.map(p=>[p.x,p.y,p.t||''])}))}
function lines(o){const w=o.w||520,h=o.h||260,pad={l:56,r:14,t:12,b:38},all=o.series.flatMap(s=>s.y),xt=niceTicks(Math.min(...o.x),Math.max(...o.x),6),yt=niceTicks(Math.min(...all),Math.max(...all),4),
  X=v=>pad.l+(v-xt[0])/(xt[xt.length-1]-xt[0]||1)*(w-pad.l-pad.r),Y=v=>h-pad.b-(v-yt[0])/(yt[yt.length-1]-yt[0]||1)*(h-pad.t-pad.b);let s=axes(w,h,pad,xt,yt,o.xf||(v=>nf(v,1)),o.yf||(v=>nf(v,0)),o.xl,o.yl,X,Y);
  o.series.forEach(se=>{s+=`<polyline fill="none" stroke="${se.c}" stroke-width="2.2" points="${o.x.map((x,i)=>X(x)+','+Y(se.y[i])).join(' ')}"/>`+(se.dots?o.x.map((x,i)=>`<circle cx="${X(x)}" cy="${Y(se.y[i])}" r="3" fill="${se.c}"><title>${esc(se.n)}: ${(o.yf||nf)(se.y[i])}</title></circle>`).join(''):'')});return svgW(w,h,s,XL({head:[o.xl||'x',...o.series.map(se=>se.n)],rows:o.x.map((x,i)=>[x,...o.series.map(se=>se.y[i])])}))+(o.series.length>1?`<div class="legend">${o.series.map(se=>`<span><i style="background:${se.c}"></i>${se.n}</span>`).join('')}</div>`:'')}
function tornado(rows,base,fmtv,unit){const w=720,rh=34,h=rows.length*rh+30,cx=w/2,mx=Math.max(...rows.map(r=>Math.max(Math.abs(r.lo-base),Math.abs(r.hi-base))))||1,sc=v=>(v-base)/mx*(cx-70);let s=`<line class="ax" x1="${cx}" x2="${cx}" y1="4" y2="${h-18}"/>`;
  rows.forEach((r,i)=>{const y=6+i*rh;s+=`<text x="${cx}" y="${y+10}" text-anchor="middle">${esc(r.n)} <tspan class="mu">(${esc(r.lab)}) ${fmtv(r.lo)} … ${fmtv(r.hi)}</tspan></text>`;
    [[r.lo,'var(--bad)'],[r.hi,'var(--ok)']].forEach(([v,c])=>{const x=sc(v);s+=`<rect x="${cx+Math.min(0,x)}" y="${y+14}" width="${Math.abs(x)}" height="15" fill="${c}" opacity=".85"/>`})});
  return svgW(w,h,s+`<text class="mu" x="${cx}" y="${h-4}" text-anchor="middle">مبنا: ${fmtv(base)} ${unit}</text>`,XL({head:['پارامتر','تغییر','مقدار کمینه','مقدار بیشینه','مبنا'],rows:rows.map(r=>[r.n,r.lab,r.lo,r.hi,base])}))}
function heat(o){const w=620,h=340,pad={l:70,r:20,t:14,b:46},nx=o.xs.length,ny=o.ys.length,cw=(w-pad.l-pad.r)/nx,ch=(h-pad.t-pad.b)/ny,mx=Math.max(...o.z.flat().map(Math.abs))||1;let s='';
  o.ys.forEach((y,j)=>o.xs.forEach((x,i)=>{const v=o.z[j][i],t=Math.min(1,Math.abs(v)/mx),c=v>=0?'var(--ok)':'var(--bad)';s+=`<rect x="${pad.l+i*cw}" y="${pad.t+(ny-1-j)*ch}" width="${cw-1}" height="${ch-1}" fill="${c}" opacity="${.12+.75*t}"/><text x="${pad.l+(i+.5)*cw}" y="${pad.t+(ny-1-j+.5)*ch+4}" text-anchor="middle">${o.vf(v)}</text>`}));
  o.xs.forEach((x,i)=>s+=`<text class="mu" x="${pad.l+(i+.5)*cw}" y="${h-pad.b+14}" text-anchor="middle">${o.xf(x)}</text>`);o.ys.forEach((y,j)=>s+=`<text class="mu" x="${pad.l-5}" y="${pad.t+(ny-1-j+.5)*ch+4}" text-anchor="end">${o.yf(y)}</text>`);
  s+=`<text x="${(pad.l+w-pad.r)/2}" y="${h-6}" text-anchor="middle">${o.xl}</text><text transform="translate(12 ${(pad.t+h-pad.b)/2}) rotate(-90)" text-anchor="middle">${o.yl}</text>`;return svgW(w,h,s,XL({head:[`${o.yl} \\ ${o.xl}`,...o.xs],rows:o.ys.map((y,j)=>[y,...o.z[j]])}))}
function hbars(rows,fmtv,w=620){const rh=22,h=rows.length*rh+10,mx=Math.max(...rows.map(r=>Math.abs(r.v)))||1,cx=w/2;let s=`<line class="ax" x1="${cx}" x2="${cx}" y1="2" y2="${h-4}"/>`;
  rows.forEach((r,i)=>{const y=4+i*rh,bw=Math.abs(r.v)/mx*(cx-150);s+=`<rect x="${r.v>=0?cx:cx-bw}" y="${y+3}" width="${bw}" height="${rh-8}" fill="${r.v>=0?'var(--accent)':'var(--bad)'}" opacity=".85"/><text x="${r.v>=0?cx+bw+4:cx-bw-4}" y="${y+14}" text-anchor="${r.v>=0?'start':'end'}" class="mu">${fmtv(r.v)}</text><text x="${r.v>=0?cx-4:cx+4}" y="${y+14}" text-anchor="${r.v>=0?'end':'start'}">${esc(r.n)}</text>`});return svgW(w,h,s,XL({head:['مورد','مقدار'],rows:rows.map(r=>[r.n,r.v])}))}
function histo(vals,xf,w=620,h=240){const mn=Math.min(...vals),mx=Math.max(...vals),nb=22,bw=(mx-mn)/nb||1,c=new Array(nb).fill(0);vals.forEach(v=>c[Math.min(nb-1,Math.floor((v-mn)/bw))]++);const pad={l:40,r:10,t:10,b:38},m=Math.max(...c),X=v=>pad.l+(v-mn)/(mx-mn||1)*(w-pad.l-pad.r);let s='';
  c.forEach((n,i)=>{const x0=mn+i*bw,hh=n/m*(h-pad.t-pad.b);s+=`<rect x="${X(x0)}" y="${h-pad.b-hh}" width="${X(x0+bw)-X(x0)-1}" height="${hh}" fill="${x0+bw<0?'var(--bad)':'var(--accent)'}" opacity=".85"><title>${xf(x0)} تا ${xf(x0+bw)}: ${nf(n)}</title></rect>`});
  if(mn<0&&mx>0)s+=`<line x1="${X(0)}" x2="${X(0)}" y1="${pad.t}" y2="${h-pad.b}" stroke="var(--ink)" stroke-dasharray="4"/>`;niceTicks(mn,mx,5).filter(v=>v>=mn&&v<=mx).forEach(v=>s+=`<text class="mu" x="${X(v)}" y="${h-pad.b+14}" text-anchor="middle">${xf(v)}</text>`);return svgW(w,h,s,XL({head:['از','تا','تعداد'],rows:c.map((n,i)=>[mn+i*bw,mn+(i+1)*bw,n])}))}
