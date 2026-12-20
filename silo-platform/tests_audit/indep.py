# پیاده‌سازی مستقل از صفر؛ فقط از app_data.json و فرمول‌های مستند (بدون import از silo_app)
import json,math,numpy as np
from scipy.optimize import linprog
from scipy.sparse import lil_matrix
A=json.load(open('/home/claude/silo-platform/apps/chain/app_data.json'));D=A['data'];cases=json.load(open('cases.json'))
def hav(a,b,c,d):
    R=6371.0;p1,p2=math.radians(a),math.radians(c);dp=p2-p1;dl=math.radians(d-b)
    return 2*R*math.asin(math.sqrt(math.sin(dp/2)**2+math.cos(p1)*math.cos(p2)*math.sin(dl/2)**2))
q=D['q']
def tsafe(T,M):
    T=min(max(T,5),45);return q['T0']*math.exp(-q['KT']*(T-20)-q['KM']*(M-12))
def card(x,a,o,b):
    if x<=a or x>=b: return 0.
    return (x-b)*(x-a)**2/((o-a)*((o-a)*(x-o)-(o-b)*(o+a-2*x)))
def tables(p):
    out={}
    for z,(Tm,Am) in D['climate'].items():
        for t,a in D['types'].items():
            loss=0
            for k,w in enumerate(p['residence_weights']):
                m=(p['residence_start_month']+k)%12
                Ta=Tm+Am*math.cos(2*math.pi*(m-6.5)/12)
                s=max(0,math.cos(2*math.pi*(m-6.5)/12))
                T=Tm+a['damp']*(Ta-Tm)+a['solar']*s
                Dm=30/tsafe(T,a['M'])                       # شدت آسیب با دمای ثابت در ۳۰ روز
                loss+=w*(q['DML']*Dm+q['INS']*a['ins']*card(T,15,32,40))
            area=1/(q['rho']*a['depth']);Q=q['Q']
            dP=q['a']*Q*Q/math.log(1+q['b']*Q)*a['depth']
            W=Q*area*dP/q['eff'] if a['fan_h'] else 0
            out[(z,t)]=(loss,W*a['fan_h']/1000+a['handling'])
    return out
def run(over,keys):
    p=json.loads(json.dumps(D['p']));p.update(over)
    cn=D['counties'];tb=tables(p);crf=p['interest']/(1-(1+p['interest'])**-p['life_years'])
    sup=[c['supply']*p['supply_factor'] for c in cn];dem=[d['share']*sum(sup) for d in D['dests']]
    F=[]  # dict
    for c in cn:
        for t,k in (('concrete','conc'),('metal','metal'),('semi','semi')):
            if c[k]>0:F.append(dict(c=c['n'],typ=t,cap=c[k],zone=c['zone'],fx=0,capex=0,lat=c['lat'],lon=c['lon'],kind='ex',sem=(t=='semi')))
        if p['pipeline_available'] and c['uc']>0:F.append(dict(c=c['n'],typ='concrete',cap=c['uc'],zone=c['zone'],fx=0,capex=0,lat=c['lat'],lon=c['lon'],kind='uc'))
    convred={}
    for c in cn:
        cv=min(c['cv'],c['semi'])
        if cv>0 and ('v|'+c['n']) in keys:
            cx=cv*p['capex_per_t']['conv']*p['capex_factor']
            F.append(dict(c=c['n'],typ='conv',cap=cv,zone=c['zone'],fx=cx*crf,capex=cx,lat=c['lat'],lon=c['lon'],kind='cv'));convred[c['n']]=cv*p['turnover']['semi']
    for s_ in D['sites']:
        for ci,cl in enumerate(D['classes']):
            if f"n|{s_['c']}|{s_['k']}|{ci}" in keys:
                cx=cl['cap']*p['capex_per_t'][cl['typ']]*cl['sf']*p['capex_factor']
                z=[c['zone'] for c in cn if c['n']==s_['c']][0]
                F.append(dict(c=s_['c'],typ=cl['typ'],cap=cl['cap'],zone=z,fx=cx*crf,capex=cx,lat=s_['lat'],lon=s_['lon'],kind='nw'))
    nC,nK,nF=len(cn),len(D['dests']),len(F);rf=p['road_factor']
    tr=p['transport_per_tkm'];ef=p['ef_transport_kg_per_tkm']/1000;ol=p['open_loss_frac'];P=p['price_per_t'];lm=p['loss_value_mult']
    X=[];W=[];U=[]
    for i,c in enumerate(cn):
        for f in range(nF):
            d=hav(c['lat'],c['lon'],F[f]['lat'],F[f]['lon'])*rf
            if d<=p['max_link_km']:X.append((i,f,d))
    for f in range(nF):
        for k,dd in enumerate(D['dests']):W.append((f,k,hav(F[f]['lat'],F[f]['lon'],dd['lat'],dd['lon'])*rf))
    for i,c in enumerate(cn):
        for k,dd in enumerate(D['dests']):U.append((i,k,hav(c['lat'],c['lon'],dd['lat'],dd['lon'])*rf))
    def opx(t):return p['opex_per_t']['semi' if t=='semi' else ('metal' if t=='metal' else 'concrete')]
    def coef(f):
        l,e=tb[(F[f]['zone'],F[f]['typ'])];return l,e,opx(F[f]['typ'])+l*P*lm+e*p['energy_tariff'],e*p['ef_grid_kg_per_kwh']/1000
    nx,nw,nu=len(X),len(W),len(U);N=nx+nw+nu
    c1=np.zeros(N);c2=np.zeros(N);c3=np.zeros(N);c4=np.zeros(N)
    for a,(i,f,d) in enumerate(X):
        l,e,cost,co=coef(f);c1[a]=d*tr+cost;c2[a]=e;c3[a]=l;c4[a]=d*ef+co
    for a,(f,k,d) in enumerate(W):c1[nx+a]=d*tr;c4[nx+a]=d*ef
    for a,(i,k,d) in enumerate(U):
        c1[nx+nw+a]=d*tr+p['unstored_penalty']+ol*P*lm;c3[nx+nw+a]=ol;c4[nx+nw+a]=d*ef
    Aeq=lil_matrix((nC+nK+nF,N));beq=[];Aub=lil_matrix((nF,N));bub=[]
    for a,(i,f,d) in enumerate(X):Aeq[i,a]=1;Aeq[nC+nK+f,a]=1;Aub[f,a]=1
    for a,(f,k,d) in enumerate(W):Aeq[nC+k,nx+a]=1;Aeq[nC+nK+f,nx+a]=-1
    for a,(i,k,d) in enumerate(U):Aeq[i,nx+nw+a]=1;Aeq[nC+k,nx+nw+a]=1
    beq=sup+dem+[0]*nF
    for f in range(nF):
        t=F[f]['typ'];thr=F[f]['cap']*p['turnover']['semi' if t=='semi' else ('metal' if t=='metal' else 'concrete')]
        if t=='semi':thr-=convred.get(F[f]['c'],0)
        bub.append(max(thr,0))
    r=linprog(c1,A_ub=Aub.tocsr(),b_ub=bub,A_eq=Aeq.tocsr(),b_eq=beq,bounds=(0,None),method='highs')
    z=r.x;fx=sum(F[f]['fx'] for f in range(nF))
    return dict(cost=float(c1@z)+fx,energy=float(c2@z),loss=float(c3@z),co2=float(c4@z),stored_t=float(z[:nx].sum()),unstored_t=float(z[nx+nw:].sum()))
w=0;worst=None
for n,c in enumerate(cases):
    r=run(c['over'],set(c['keys']))
    rel=max(abs(r[k]-c['py'][k])/(abs(c['py'][k])+1e-9) for k in r)
    if rel>w:w=rel;worst=(n,c['over'],r,c['py'])
print('مستقل vs Python/JS: بدترین خطای نسبی',w)
# اگر چند بهینه‌ی هم‌ارز (loss متفاوت)، بررسی هزینه به‌تنهایی
print(worst if w>1e-6 else 'ok')
