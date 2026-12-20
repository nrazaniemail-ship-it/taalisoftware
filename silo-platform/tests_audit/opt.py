import sys,json
sys.path.insert(0,'/home/claude/silo-platform/services/solver')
from silo_app.model import build_instance,Model
from silo_app.export_app_data import fkey
from silo_app import quality_tables as Q, synth
import numpy as np
A=json.load(open('/home/claude/silo-platform/apps/chain/app_data.json'))
I=build_instance(7);M=Model(I);kmap={fkey(f):f.fid for f in I.facs if fkey(f)}
best=min(A['refs'],key=lambda r:r['py']['cost']);keys=set(best['keys'])
def cost(ks):
    r=M.solve(open_set={kmap[k] for k in ks},integer=False);return r['metrics']['cost']
c0=cost(keys);print('MILP plan cost',c0,'sites',len(keys))
# بهبود با یک حرکت (افزودن/حذف/جابه‌جایی رده) ممکن است؟
sites={}
for k in kmap:
    sites.setdefault(k.rsplit('|',1)[0] if k.startswith('n|') else k,[]).append(k)
imp=0;tested=0;bestgain=0
for s,L in sites.items():
    cur=[k for k in L if k in keys]
    for opt in [None]+L:
        new=set(keys)-set(cur)
        if opt:new.add(opt)
        if new==keys:continue
        tested+=1;c=cost(new)
        if c<c0-1e-3*1: imp+=1;bestgain=max(bestgain,c0-c)
print('moves tested',tested,'improving',imp,'best gain',bestgain)
# تجزیه و آستانهٔ جریمه
base=M.solve(open_set=set(),integer=False);print('base unstored',base['unstored_t'],'cost',base['metrics']['cost'])
print('quality table sample:')
for z in Q.CLIMATE:
    for t in Q.TYPE_ASSUMP:
        r=Q.loss_and_energy(z,t,[1,.85,.7,.5,.3,.15],3);print(z,t,round(r['loss_frac']*100,3),'% ',round(r['kwh_per_t'],2),'kWh/t')
# NPV=0 در چه جریمه‌ای؟
def npv(pen):
    over={'unstored_penalty':pen};Ib=build_instance(7,**over);Mb=Model(Ib);km={fkey(f):f.fid for f in Ib.facs if fkey(f)}
    b=Mb.solve(open_set=set(),integer=False)['metrics']['cost'];r=Mb.solve(open_set={km[k] for k in keys},integer=False)['metrics']['cost']
    cap=sum(Ib.facs[km[k]].capex for k in keys);fx=sum(Ib.facs[km[k]].fixed for k in keys);B=b-(r-fx);n=25;rr=.18
    return -cap+B*(1-(1+rr)**-n)/rr,B
for pen in (0,2,4,6,8,11):print('penalty',pen,'NPV(billion)',round(npv(pen)[0]/1000),'B',round(npv(pen)[1]/1000))
