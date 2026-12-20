import sys,json,random,copy
sys.path.insert(0,'/home/claude/silo-platform/services/solver')
import numpy as np
from silo_app.model import build_instance, Model
from silo_app.export_app_data import fkey
random.seed(11)
cases=[]
for n in range(30):
    over={}
    if n%2: over['supply_factor']=random.uniform(.6,1.3)
    if n%3==0: over['capex_factor']=random.uniform(.7,1.6)
    if n%4==0: over['transport_per_tkm']=random.uniform(.002,.01)
    if n%5==0: over['interest']=random.uniform(.08,.3)
    if n%6==0: over['unstored_penalty']=random.uniform(3,20)
    if n%7==0: over['price_per_t']=random.uniform(30,70)
    if n%8==0: over['max_link_km']=random.choice([80,120,200])
    if n%9==0: over['open_loss_frac']=random.uniform(.01,.08)
    if n%10==0: over['pipeline_available']=False
    I=build_instance(7,**over);M=Model(I)
    opt=[f for f in I.facs if fkey(f)]
    k=random.randint(0,12)
    ch=random.sample(opt,k)
    # keep at most one class per site
    seen=set();keys=[]
    for f in ch:
        if f.kind=='new':
            if f.site in seen: continue
            seen.add(f.site)
        keys.append(fkey(f))
    kmap={fkey(f):f.fid for f in I.facs if fkey(f)}
    r=M.solve(open_set={kmap[x] for x in keys},integer=False)
    cases.append({'over':over,'keys':keys,'py':{**r['metrics'],'stored_t':r['stored_t'],'unstored_t':r['unstored_t']},'tkm':r['tkm']})
json.dump(cases,open('cases.json','w'))
print(len(cases),sum(any(k.startswith('v|') for k in c['keys']) for c in cases),'with conv')
