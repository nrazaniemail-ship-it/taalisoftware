const ENG=require('/home/claude/silo-platform/apps/chain/engine.js');const A=require('/home/claude/silo-platform/apps/chain/app_data.json');
const cs=require('/tmp/aud/cases.json');let w=0,wt=0,wc=0;const rows=[];
cs.forEach((c,n)=>{const I=ENG.build(A.data,c.over),r=ENG.evaluate(I,new Set(c.keys));
 const js={cost:r.m.cost,energy:r.m.energy,loss:r.m.loss,co2:r.m.co2,stored_t:r.stored,unstored_t:r.unst};
 const rel=Object.keys(js).map(k=>Math.abs(js[k]-c.py[k])/(Math.abs(c.py[k])+1e-9));
 const cs_=r.comp,sumc=cs_.capex+cs_.opex+cs_.energy+cs_.lossv+cs_.trans+cs_.unst;
 w=Math.max(w,...rel);wt=Math.max(wt,Math.abs(r.tkm-c.tkm)/(c.tkm+1e-9));wc=Math.max(wc,Math.abs(sumc-r.m.cost)/r.m.cost);
 if(Math.max(...rel)>1e-9)rows.push([n,JSON.stringify(c.over),c.keys.length,rel.map(x=>x.toExponential(1)).join(' ')])});
console.log('cases',cs.length,'worst rel metrics',w.toExponential(2),'tkm',wt.toExponential(2),'comp-sum',wc.toExponential(2));console.log(rows.slice(0,8));
