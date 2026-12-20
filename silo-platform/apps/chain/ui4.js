/* ===== فلو دیاگرام محاسبات (الگوی زنجیره سپید: گره‌های رنگی Z، حلقه، پخش گام‌به‌گام) ===== */
S.flow={id:'ov',step:0,play:false,timer:null,_L:null,_spec:null};S.optCfg={pop:40,gens:40,popS:24,gensS:14};
const FW=548,FNW=400,FCX=274,FZC=['var(--c1)','var(--c2)','var(--c3)','var(--c4)'],FZN=['هزینه','انرژی','ضایعات','انتشار CO₂'];
const fN=(t,title,txt,o={})=>({t,title,txt:txt||'',...o}),fT=(id,a,b,o)=>fN('term',a,b,{id,...o}),fI=(id,a,b,o)=>fN('io',a,b,{id,...o}),fP=(id,a,b,o)=>fN('proc',a,b,{id,...o}),fD=(id,a,b,o)=>fN('dec',a,b,{id,...o}),ALL4=[1,2,3,4];
function flowSpecs(){const P=S.D.p,c=S.optCfg,nS=S.I.sites.length,nV=Object.keys(S.I.convOf).length,sp={};
 sp.ov={name:'کل فرآیند',badge:'همهٔ روش‌ها',sum:'مسیر مشترک از داده تا توصیه؛ دو الگوی جست‌وجو (NSGA-II در مرورگر و ε-قید MILP مرجع در Python) از یک مدل ارزیابی مشترک استفاده می‌کنند.',rows:[
  [fI('o1','ورودی‌ها (لایهٔ ۴)','خرید و ظرفیت شهرستان‌ها، مقاصد، سایت‌های نامزد، پارامترهای اقتصادی و کیفیت',{cap:'همهٔ روش‌ها از یک ورودی و یک مدل استفاده می‌کنند؛ هر ویرایش در لایهٔ ۴ نتیجهٔ همهٔ گام‌های بعدی را عوض می‌کند.',ref:'S.D'})],
  [fP('o2','ساخت نمونه و فاصله‌ها','گزینه‌های سیلو (موجود، در دست ساخت، تبدیل، جدید) و فاصلهٔ جاده‌ای = haversine × '+P.road_factor,{cap:'برای هر سایت نامزد به‌تعداد ردهٔ سیلو یک گزینه ساخته می‌شود؛ فاصله‌ها با ضریب جاده بزرگ می‌شوند.',ref:'ENG.build'})],
  [fP('o3','مدل کیفیت','ضایعات l_f و انرژی e_f هر تن برای هر نوع سیلو و اقلیم (t_safe، حشره، بادزن Shedd)',{z:[2,3],cap:'ضریب‌های هر گزینه از جدول کیفیت می‌آید؛ همین ضریب‌ها در هزینهٔ ضایعه، انرژی و ضایعات وارد می‌شوند.',ref:'ENG.qualityTables'})],
  [fP('o4','ارزیابی طرح (جریان کمینه‌هزینه)','برای مجموعهٔ سیلوهای باز O: حمل خرید←سیلو←مقصد و Z₁…Z₄',{z:ALL4,link:'eval',cap:'برای هر طرح، تخصیص جریان با جریان کمینه‌هزینهٔ دقیق حل می‌شود؛ این تابعی است که همهٔ الگوها صدا می‌زنند.',ref:'ENG.evaluate'})],
  [fP('o5a','NSGA-II','Z₁…Z₄ هم‌زمان\nرتبه + ازدحام',{z:ALL4,link:'nsga',cap:'جمعیت‌محور؛ جبههٔ پارتو در یک اجرا ساخته می‌شود. ۱۰ تا ۴۰ ثانیه در مرورگر.',ref:'ENG.nsga2'}),fP('o5b','ε-قید (MILP)','Z₁ هدف\nZ₂…Z₄ قید ε',{z:ALL4,zr:{2:'c',3:'c',4:'c'},link:'eps',cap:'بهینهٔ دقیق با HiGHS در Python؛ جبههٔ مرجع در برنامه تعبیه است و می‌تواند بذر NSGA-II باشد.',ref:'silo_app/optimize.py'})],
  [fP('o6','آرشیو نامغلوب','جواب‌های یکتا و نامغلوب روی چهار هدف؛ بریدن تا ۶۰ طرح برتر',{z:ALL4,cap:'خروجی هر الگو آرشیو طرح‌های نامغلوب است که در لایه‌های ۶ و ۷ دیده می‌شود.',ref:'ENG.nondominated'})],
  [fP('o7','آنتروپی–TOPSIS','انتخاب یک طرح سازشی با وزن‌های آنتروپی یا دلخواه',{z:ALL4,link:'topsis',cap:'از میان طرح‌های نامغلوب، طرحی که به ایده‌آل نزدیک‌تر و از ضدایده‌آل دورتر است برگزیده می‌شود.',ref:'ENG.topsis'})],
  [fT('o8','طرح سازشی','سیلوهای انتخابی، جریان‌ها و Z₁…Z₄ (لایه‌های ۹ و ۶)',{cap:'طرحی که در KPIهای بالا، نقشه و جدول‌ها دیده می‌شود.'})],
  [fP('o9a','سناریوها (لایهٔ ۱۰)','NSGA-II یا MILP برای هر سناریو و فراوانی بازشدن سایت',{z:ALL4,link:'scen',cap:'همان بهینه‌سازی برای ۸ سناریو تکرار می‌شود تا سایت‌های پایدار شناخته شوند.',ref:'tab6 · runScen'}),fP('o9b','حساسیت (لایهٔ ۸)','فقط ارزیابی؛ طرح ثابت؛ تورنادو، پیمایش، حرارتی، مونت‌کارلو',{link:'sens',cap:'بهینه‌سازی تکرار نمی‌شود؛ مجموعهٔ سیلوها ثابت و فقط یک یا چند ورودی تغییر می‌کند.',ref:'tab5 · evalWith'}),fP('o9c','امکان‌سنجی مالی','منفعت سالانه B، NPV، IRR و دورهٔ بازگشت',{link:'fin',cap:'B از مقایسهٔ هزینهٔ سامانه با و بدون پروژه می‌آید.',ref:'ENG.finance'})],
  [fT('o10','توصیهٔ سرمایه‌گذاری','سایت‌های پایدار + شاخص‌های مالی؛ داده‌ها فرضی‌اند و پیش از اجرا باید با داده واقعی سنجیده شوند',{cap:'نتیجهٔ نهایی برای تصمیم؛ این نسخه فقط برای آزمون سازوکار است.'})]],loops:[],backs:[]};
 sp.eval={name:'ارزیابی یک طرح',badge:'جریان کمینه‌هزینه (SSP)',sum:'برای مجموعهٔ سیلوهای باز، گراف جریان ساخته و با «کوتاه‌ترین مسیر افزایشی» حل می‌شود؛ نتیجه با HiGHS تا ۱۰⁻¹۵ یکسان است.',rows:[
  [fT('e1','شروع','مجموعهٔ باز O ⊂ {گزینه‌های اختیاری}، پارامترها p',{ref:'ENG.evaluate'})],
  [fP('e2','فعال‌سازی گزینه‌ها','موجود + در دست ساخت + O؛ اگر تبدیل باز باشد ظرفیت نیمه‌مکانیزه به‌اندازهٔ cap·τ کم می‌شود',{cap:'ظرفیت گردشی هر سیلو = ظرفیت × τ؛ تبدیل بخشی از ظرفیت نیمه‌مکانیزهٔ همان شهرستان را برمی‌دارد.'})],
  [fP('e3','ساخت گراف','S→شهرستان (عرضه) · شهرستان→ورودی سیلو (d ≤ '+P.max_link_km+' km) · سیلو (ظرفیت) · خروجی→مقصد · شهرستان→مقصد (ذخیره‌نشده) · مقصد→T (تقاضا)',{z:[1],cap:'هزینهٔ هر یال: حمل + هزینهٔ ثابت‌نشده‌ٔ هر تن (بهره‌برداری، انرژی، ارزش ضایعه) یا جریمهٔ ذخیره‌نشده.'})],
  [fD('e4','مسیر افزایشی S→T؟','SPFA روی گراف باقی‌مانده',{cap:'کوتاه‌ترین مسیر از نظر هزینه (یال‌های برگشتی هزینهٔ منفی دارند).',ref:'mcf.run'})],
  [fP('e5','ارسال بیشینهٔ شار','گلوگاه b = min ظرفیت باقی‌ماندهٔ مسیر؛ به‌روزرسانی یال‌ها',{elab:'بله',cap:'هر تکرار دست‌کم یک یال را اشباع می‌کند؛ پس الگوریتم پایان‌پذیر است.'})],
  [fP('e6','استخراج جریان‌ها','x(شهرستان→سیلو)، w(سیلو→مقصد)، u(مستقیم)',{elab:'خیر',cap:'جریان هر یال برابر ظرفیت معکوس آن است.'})],
  [fP('e7','محاسبهٔ اهداف','Z₁ هزینه + سرمایهٔ سالانه‌شده · Z₂ انرژی · Z₃ ضایعات · Z₄ CO₂ · تجزیهٔ هزینه',{z:ALL4,cap:'اهداف و اجزای هزینه از ضرایب هر یال و جریان آن جمع زده می‌شوند.'})],
  [fT('e8','پایان','خروجی: m, comp, stored, unst, X, W, U',{})]],loops:[],backs:[{from:'e5',to:'e4',label:'تکرار'}]};
 sp.nsga={name:'NSGA-II',badge:'Z₁…Z₄ هم‌زمان (غلبهٔ پارتو)',sum:'هر چهار هدف هم‌زمان کمینه می‌شوند؛ شایستگی هر طرح رتبهٔ نامغلوب و فاصلهٔ ازدحام است. ژن‌ها = '+(nS+nV)+' (سایت‌ها و تبدیل‌ها).',rows:[
  [fT('n1','شروع','N = '+c.pop+' ، نسل‌ها = '+c.gens+' ، p_none = 0.45 ، بذر تصادفی',{ref:'ENG.nsga2'})],
  [fP('n2','جمعیت اولیه','N بردار x ∈ [0,1]^'+(nS+nV)+'\nاختیاری: نیمی از جمعیت از جبههٔ مرجع MILP',{cap:'ژن هر سایت: کمتر از 0.45 یعنی بدون سیلو، وگرنه رده با بازمقیاس‌کردن کلید.'})],
  [fP('n3','رمزگشایی و ارزیابی','ژن → مجموعهٔ باز O → جریان کمینه‌هزینه → Z₁…Z₄ (با حافظهٔ نهان)',{z:ALL4,cap:'طرح‌های تکراری از حافظهٔ نهان خوانده می‌شوند.',ref:'Gene.decode · evaluate'})],
  [fP('n4','رتبه‌بندی نامغلوب + ازدحام','غلبهٔ پارتو روی چهار هدف؛ ازدحام = مجموع فاصلهٔ همسایه‌ها',{z:ALL4,cap:'رتبه ۱ یعنی هیچ طرحی بر آن غلبه نکرده؛ دو سر هر هدف ازدحام نامتناهی می‌گیرند.',ref:'fronts · crowd'})],
  [fP('n5','انتخاب تورنمنتی دودویی','دو فرد تصادفی؛ رتبهٔ کمتر، در تساوی ازدحام بیشتر',{})],
  [fP('n6','تقاطع SBX و جهش','تقاطع SBX (η=15)\nجهش گاوسی (σ=0.25، احتمال ۲ بر n)\nبرش به بازهٔ صفر تا یک',{cap:'فرزندان نزدیک والدین می‌مانند؛ جهش اجازهٔ باز/بسته‌شدن سایت‌ها را می‌دهد.'})],
  [fP('n7','ارزیابی فرزندان','Z₁…Z₄ برای N فرزند',{z:ALL4})],
  [fP('n8','ادغام و گزینش','والدین + فرزندان (2N) ← رتبه و ازدحام ← N فرد برتر',{z:ALL4,cap:'نخبه‌گرایی: برترین‌ها از دست نمی‌روند.'})],
  [fD('n9','نسل < '+c.gens+' ؟','',{})],
  [fP('n10','استخراج جبهه','همهٔ طرح‌های ارزیابی‌شده ← نامغلوب‌ها ← افزودن به آرشیو',{elab:'خیر',z:ALL4,ref:'nondominated'})],
  [fT('n11','پایان','آرشیو به‌روز؛ رتبه‌بندی TOPSIS',{})]],loops:[{from:'n5',to:'n9',label:'حلقهٔ نسل‌ها'}],backs:[{from:'n9',to:'n5',label:'بله'}]};
 sp.eps={name:'ε-قید (MILP مرجع)',badge:'Z₁ هدف · بقیه قید',sum:'در Python با HiGHS: فقط Z₁ کمینه و Z₃ (یا Z₂) با قید ε محدود می‌شود؛ ε روی شبکه‌ای بین دو حد جابه‌جا می‌شود.',rows:[
  [fT('p1','شروع','مدل MILP: متغیرهای x, w, u پیوسته و y دودویی',{ref:'silo_app/model.py · Model.solve'})],
  [fP('p2','کمینهٔ Z₁','L₀ = ضایعات طرح ارزان‌ترین',{z:ALL4,zr:{},cap:'اولین نقطهٔ جبهه؛ بهینهٔ دقیق با شکاف نسبی ۰٫۱٪.'})],
  [fP('p3','کمینهٔ Z₃ (ثانویه Z₁)','L₁ = کمترین ضایعات ممکن',{z:[3],cap:'نقطهٔ انتهایی جبهه برای ساخت شبکهٔ ε.'})],
  [fP('p4','تنظیم ε','ε = L₀ + α(L₁−L₀) ، α روی شبکهٔ هم‌فاصله',{z:[3],zr:{3:'c'}})],
  [fP('p5','حل MILP','min Z₁  s.t.  Z₃ ≤ ε  (شاخه و برش HiGHS)',{z:[1,3],zr:{3:'c'},cap:'در Python حل شده و کلید سیلوها و معیارها در برنامه تعبیه است.'})],
  [fD('p6','α دیگری مانده؟','',{})],
  [fP('p7','ادغام و حذف مغلوب‌ها','همهٔ نقاط ε-قید Z₃ و Z₂ → آرشیو مرجع',{elab:'خیر',z:ALL4})],
  [fT('p8','پایان','جبههٔ مرجع (۴۶ طرح) در APP.refs',{})]],loops:[{from:'p4',to:'p6',label:'شبکهٔ α'}],backs:[{from:'p6',to:'p4',label:'بله'}]};
 sp.topsis={name:'آنتروپی–TOPSIS',badge:'انتخاب طرح سازشی',sum:'همهٔ معیارها هزینه‌ای‌اند (کمتر بهتر).',rows:[
  [fI('t1','ماتریس تصمیم X','طرح‌های نامغلوب × (Z₁…Z₄)',{z:ALL4})],
  [fP('t2','وزن‌ها','آنتروپی: d_j = 1 − E_j ، w_j = d_j / Σd ؛ یا وزن دلخواه',{cap:'معیاری که پراکندگی بیشتری میان طرح‌ها دارد وزن بیشتری می‌گیرد؛ این وزن ترجیح تصمیم‌گیر نیست.',ref:'ENG.entropyW'})],
  [fP('t3','نرمال‌سازی برداری و وزن‌دهی','z_ij = w_j x_ij / ‖x_·j‖',{z:ALL4})],
  [fP('t4','ایده‌آل و ضدایده‌آل','a⁺ = min هر ستون ؛ a⁻ = max هر ستون',{})],
  [fP('t5','فاصله‌ها و نزدیکی نسبی','C_i = d⁻ / (d⁺ + d⁻)',{ref:'ENG.topsis'})],
  [fT('t6','طرح با بیشترین C','انتخاب پیش‌فرض KPIها',{})]],loops:[],backs:[]};
 sp.sens={name:'حساسیت',badge:'طرح ثابت',sum:'مجموعهٔ سیلوها ثابت است؛ ورودی‌ها تغییر می‌کنند و جریان دوباره بهینه می‌شود.',rows:[
  [fT('s1','طرح انتخابی O','سنجه: NPV / B / Z₁…Z₄',{})],
  [fP('s2a','تورنادو','هر پارامتر ×0.8 و ×1.2',{link:'eval',cap:'۲×۱۱ ارزیابی؛ مرتب بر اساس دامنه.'}),fP('s2b','پیمایش','۹ نقطهٔ ۰٫۶ تا ۱٫۴ برابر',{}),fP('s2c','نقشهٔ حرارتی','شبکهٔ ۷×۷ عرضه × هزینهٔ احداث',{}),fP('s2d','مونت‌کارلو','نمونه‌گیری مثلثی ۹ پارامتر',{})],
  [fP('s3','ساخت نمونهٔ جدید','ENG.build(D, over) و اجرای «بدون پروژه»',{cap:'مبنای مقایسه با همان پارامترها بازمحاسبه می‌شود.',ref:'evalWith'})],
  [fP('s4','ارزیابی طرح و امور مالی','جریان کمینه‌هزینه ← Z₁…Z₄ ← B ← NPV',{z:ALL4})],
  [fP('s5','اسپیرمن','ρ بین هر پارامتر و NPV (مونت‌کارلو)',{ref:'ENG.spearman'})],
  [fT('s6','نمودارها','تورنادو، خطوط، حرارتی، هیستوگرام',{})]],loops:[],backs:[]};
 sp.scen={name:'سناریوها',badge:'Z₁…Z₄',sum:'همان بهینه‌سازی برای هر سناریو و شمارش فراوانی بازشدن هر سایت.',rows:[
  [fI('c1','فهرست سناریوها','پایه، خشکسالی، اجرای کامل طرح، تأخیر پروژه‌ها، هزینهٔ احداث، انرژی، ضایعات، بهره',{})],
  [fP('c2','بازنویسی پارامترها','over = {…} روی نمونه',{})],
  [fP('c3','بهینه‌سازی سناریو','MILP (مرجع) یا NSGA-II کوچک: N = '+c.popS+' ، '+c.gensS+' نسل',{z:ALL4,link:'nsga'})],
  [fP('c4','ارزان‌ترین طرح','کمینهٔ Z₁ روی آرشیو سناریو',{z:[1]})],
  [fD('c5','سناریوی دیگر؟','',{})],
  [fP('c6','فراوانی بازشدن سایت','پایدار ≥۷۰٪ · وابسته ۳۰–۷۰٪ · گذرا <۳۰٪',{elab:'خیر',cap:'معیار همان معیار زنجیره سپید است.'})],
  [fT('c7','پایان','سایت‌های پایدار = هستهٔ توصیه',{})]],loops:[{from:'c2',to:'c5',label:'سناریوها'}],backs:[{from:'c5',to:'c2',label:'بله'}]};
 sp.fin={name:'امکان‌سنجی مالی',badge:'NPV · IRR',sum:'منفعت از تفاوت هزینهٔ عملیاتی با و بدون پروژه است.',rows:[
  [fP('f1','هزینهٔ بدون پروژه Z₁⁰','ارزیابی O = ∅',{z:[1]})],
  [fP('f2','هزینهٔ طرح Z₁','و سرمایهٔ سالانه‌شدهٔ F = CRF·Σcapex',{z:[1]})],
  [fP('f3','منفعت عملیاتی','B = Z₁⁰ − (Z₁ − F)',{ref:'ENG.finance'})],
  [fP('f4','NPV','−Σcapex + B·[1−(1+r)^−n]/r ، r = '+nf(S.fin.disc,2)+' ، n = '+S.fin.years,{})],
  [fD('f5','NPV(r) در بازهٔ دوبخشی علامت عوض می‌کند؟','',{})],
  [fP('f6','دوبخشی برای IRR','۸۰ تکرار روی [−0.5 , 5]',{elab:'بله'})],
  [fT('f7','NPV ، IRR ، دورهٔ بازگشت','نمایش در KPIها و لایهٔ ۶',{})]],loops:[],backs:[]};
 return sp}
/* --- چیدمان --- */
function flWrap(t,n){const out=[];String(t||'').split('\n').forEach(par=>{let cur='';par.split(' ').forEach(w=>{if((cur+' '+w).trim().length>n&&cur){out.push(cur);cur=w}else cur=(cur+' '+w).trim()});out.push(cur)});return out.filter((l,i)=>l!==''||i===0&&false)}
function flowLayout(sp){const nodes=[],rowsN=[];let y=12;const W=FW+40,rails=sp.backs.length;
  sp.rows.forEach(row=>{const n=row.length,w=n===1?FNW:Math.floor((FW-14*(n-1)-20)/n);let rh=0;const cur=row.map(nd=>{const dec=nd.t==='dec',cpl=Math.max(10,Math.floor((w-(dec?120:30))/6.3)),tl=flWrap(nd.title,cpl-3),ln=flWrap(nd.txt,cpl),h=Math.max(dec?84:46,18+tl.length*17+ln.filter(Boolean).length*14.5+(nd.z?24:0)+10);rh=Math.max(rh,h);return{...nd,w,tl,ln:ln.filter(Boolean),h0:h}});
    const tot=n*w+(n-1)*14,x0=FCX-tot/2+10;cur.forEach((nd,k)=>{nd.x=x0+k*(w+14);nd.y=y;nd.h=rh;nd.idx=nodes.length;nodes.push(nd)});rowsN.push(cur);y+=rh+36});
  const byId=Object.fromEntries(nodes.map(n=>[n.id,n])),edges=[];
  for(let r=1;r<rowsN.length;r++){const P=rowsN[r-1],C=rowsN[r];if(P.length===1)C.forEach(c=>edges.push({a:P[0],b:c,lab:c.elab}));else if(C.length===1)P.forEach(p=>edges.push({a:p,b:C[0],lab:C[0].elab}))}
  const backs=sp.backs.map((b,k)=>({a:byId[b.from],b:byId[b.to],label:b.label,rail:FW+8+k*13})),loops=sp.loops.map(l=>{const a=byId[l.from],b=byId[l.to];return{x:6,y:a.y-12,w:FW+24+rails*13,h:b.y+b.h-a.y+24,label:l.label}});
  return{nodes,edges,backs,loops,W:W+rails*13,H:y,byId}}
function flowNodeSvg(nd,i){const {x,y,w,h}=nd;let sh='';const cx=x+w/2,cy=y+h/2;
  if(nd.t==='term')sh=`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${Math.min(22,h/2)}"/>`;
  else if(nd.t==='io')sh=`<polygon points="${x+14},${y} ${x+w},${y} ${x+w-14},${y+h} ${x},${y+h}"/>`;
  else if(nd.t==='dec')sh=`<polygon points="${cx},${y} ${x+w},${cy} ${cx},${y+h} ${x},${cy}"/>`;else sh=`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="8"/>`;
  const lines=[...nd.tl.map(t=>({t,b:1})),...nd.ln.map(t=>({t,b:0}))],ty0=y+(nd.z?(h-24)/2:h/2)-lines.length*7.5+9;
  let tx=lines.map((l,k)=>`<text x="${cx}" y="${ty0+k*(l.b?17:14.5)+(l.b?0:3)}" text-anchor="middle" style="direction:rtl;unicode-bidi:plaintext;font-size:${l.b?12.5:10.5}px;font-weight:${l.b?700:400};${l.b?'':'fill:var(--muted)'}">${esc(l.t)}</text>`).join('');
  let ch='';if(nd.z){const n=4,bw=34,gap=6,x0=cx-(n*bw+(n-1)*gap)/2;for(let k=1;k<=4;k++){const on=nd.z.includes(k),c=nd.zr&&nd.zr[k]==='c',xx=x0+(k-1)*(bw+gap),yy=y+h-22;
    ch+=`<g><rect x="${xx}" y="${yy}" width="${bw}" height="16" rx="8" style="fill:${on&&!c?FZC[k-1]:'none'};stroke:${FZC[k-1]};stroke-width:1.4;${c?'stroke-dasharray:3 2;':''}opacity:${on?1:.28}"/><text x="${xx+bw/2}" y="${yy+11.5}" text-anchor="middle" style="font-size:10px;font-weight:700;fill:${on&&!c?'#fff':FZC[k-1]}">Z${'₁₂₃₄'[k-1]}</text></g>`}}
  return`<g class="fn${nd.link?' lk':''}" data-i="${i}" tabindex="0" role="button" aria-label="${esc(nd.title)}">${sh}${tx}${ch}</g>`}
function flowSvg(L){let s=`<svg id="flowSvg" viewBox="0 0 ${L.W} ${L.H}" role="img" aria-label="فلو دیاگرام" style="width:100%;max-width:${Math.min(760,L.W*1.3)}px;display:block;margin:auto;direction:ltr"><defs><marker id="fa" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" style="fill:var(--muted)"/></marker></defs>`;
  L.loops.forEach(l=>{s+=`<rect x="${l.x}" y="${l.y}" width="${l.w}" height="${l.h}" rx="12" style="fill:none;stroke:var(--accent);stroke-width:1.2;stroke-dasharray:5 4;opacity:.75"/><text x="${l.x+l.w-12}" y="${l.y+15}" text-anchor="start" style="direction:rtl;unicode-bidi:plaintext;fill:var(--accent);font-size:10.5px">${esc(l.label)}</text>`});
  L.edges.forEach(e=>{const a=e.a,b=e.b,x1=a.x+a.w/2,y1=a.y+a.h,x2=b.x+b.w/2,y2=b.y,ym=y1+(y2-y1)/2,d=Math.abs(x1-x2)<1?`M${x1},${y1} V${y2-1}`:`M${x1},${y1} V${ym} H${x2} V${y2-1}`;
    s+=`<path class="fe" data-to="${b.idx}" d="${d}" style="fill:none;stroke:var(--muted);stroke-width:1.5" marker-end="url(#fa)"/>`;if(e.lab)s+=`<text x="${x1+8}" y="${y1+15}" style="direction:rtl;unicode-bidi:plaintext;font-size:11px;font-weight:700;fill:var(--${e.lab==='خیر'?'bad':'ok'})">${esc(e.lab)}</text>`});
  L.backs.forEach(b=>{const a=b.a,t=b.b,ax=a.x+a.w,ay=a.y+a.h/2,tx=t.x+t.w,ty=t.y+t.h/2;s+=`<path class="fe" data-to="${t.idx}" d="M${ax},${ay} H${b.rail} V${ty} H${tx+1}" style="fill:none;stroke:var(--muted);stroke-width:1.5;stroke-dasharray:4 3" marker-end="url(#fa)"/><text x="${b.rail-4}" y="${ay-5}" text-anchor="end" style="direction:rtl;unicode-bidi:plaintext;font-size:11px;font-weight:700;fill:var(--ok)">${esc(b.label)}</text>`});
  L.nodes.forEach((n,i)=>s+=flowNodeSvg(n,i));return s+'</svg>'}
function flowCapHtml(sp,L,i){const n=L.nodes[i],zs=(n.z||[]).map(k=>`<span class="tag" style="border:1px solid ${FZC[k-1]};color:${FZC[k-1]}">Z${'₁₂₃₄'[k-1]} ${FZN[k-1]}${n.zr&&n.zr[k]==='c'?' (قید ε)':''}</span>`).join('');
  return`<b>گام ${nf(i+1)} از ${nf(L.nodes.length)} · ${esc(n.title)}</b> ${zs}<p>${esc(n.cap||n.txt||'')}</p>${n.ref?`<p class="where">در کد: <code>${esc(n.ref)}</code></p>`:''}${n.link?`<button class="chip" data-fl="${n.link}">بازکردن «${esc(flowSpecs()[n.link].name)}» ←</button>`:''}`}
function flowBody(){const sps=flowSpecs(),sp=sps[S.flow.id],L=flowLayout(sp);S.flow._L=L;S.flow._spec=sp;
  return`<div class="warnbox" style="background:var(--soft);border-color:var(--line)"><b>${sp.name}</b> · ${sp.badge}<br><span class="note">${sp.sum}</span></div><div class="ctl noprint"><button class="btn ghost" data-flc="first">⏮ اول</button><button class="btn ghost" data-flc="prev">◀ قبلی</button><button class="btn ghost" data-flc="next">بعدی ▶</button><button class="btn" id="flPlay" data-flc="play">▶ پخش گام‌به‌گام</button><button class="btn ghost" data-flc="svg">دریافت SVG</button></div><div id="flCap" class="card" style="margin:6px 0;min-height:7em"></div>${flowSvg(L)}`}
function flowCard(){const sp=flowSpecs(),chips=Object.keys(sp).map(k=>`<button class="chip${S.flow.id===k?' on':''}" data-fl="${k}">${sp[k].name}</button>`).join('');
  return`<style>.fn{cursor:pointer}.fn rect,.fn polygon{fill:var(--soft);stroke:var(--line);stroke-width:1.4}.fn.lk rect,.fn.lk polygon{stroke:var(--accent)}.fn.dn rect,.fn.dn polygon{stroke:var(--ok)}.fn.on rect,.fn.on polygon{fill:color-mix(in srgb,var(--accent) 22%,var(--soft));stroke:var(--accent);stroke-width:2.6}.fn text{fill:var(--ink)}.fn .muted{fill:var(--muted)}.fe.on{stroke:var(--accent)!important;stroke-width:2.6!important}</style>
  <div class="card" id="flowCard"><h2>فلو دیاگرام محاسبات</h2><p>مراحل محاسبه به‌شکل فلوچارت. روی هر گام بزنید یا «پخش گام‌به‌گام» را بزنید. برچسب‌های رنگی <b>Z₁ تا Z₄</b> نشان می‌دهند هر گام روی کدام هدف کار می‌کند (پر = هدف یا هم‌زمان؛ خط‌چین = قید ε). پارامترها (جمعیت، نسل، نرخ، افق) از ورودی‌های زنده خوانده می‌شوند.</p><div class="chips" id="flChips">${chips}</div><div id="flowBox">${flowBody()}</div>
  <h3>ماتریس روش‌ها × اهداف</h3>${T(['روش','Z₁ هزینه','Z₂ انرژی','Z₃ ضایعات','Z₄ CO₂','نوع'],[['NSGA-II','هم‌زمان','هم‌زمان','هم‌زمان','هم‌زمان','جمعیتی؛ تقریبی'],['ε-قید MILP','هدف','قید ε','قید ε','قید ε','دقیق (HiGHS)'],['آنتروپی–TOPSIS','وزن','وزن','وزن','وزن','انتخاب از جبهه'],['حساسیت','ارزیابی','ارزیابی','ارزیابی','ارزیابی','طرح ثابت']])}
  <p class="where">در کد: <code>ENG.evaluate, ENG.nsga2, ENG.topsis, ENG.entropyW, ENG.finance</code> (engine.js) · <code>Model.solve, eps_front</code> (Python).</p></div>`}
function flowGo(i){const L=S.flow._L;if(!L)return;i=Math.max(0,Math.min(L.nodes.length-1,i));S.flow.step=i;const svg=document.getElementById('flowSvg');if(!svg)return;
  svg.querySelectorAll('.fn').forEach((g,k)=>{g.classList.toggle('on',k===i);g.classList.toggle('dn',k<i)});svg.querySelectorAll('.fe').forEach(p=>p.classList.toggle('on',+p.dataset.to===i));
  const cap=document.getElementById('flCap');if(cap)cap.innerHTML=flowCapHtml(S.flow._spec,L,i)}
function flowStop(){S.flow.play=false;if(S.flow.timer){clearInterval(S.flow.timer);S.flow.timer=null}const b=document.getElementById('flPlay');if(b)b.textContent='▶ پخش گام‌به‌گام'}
function flowPlay(){const L=S.flow._L;if(!L)return;S.flow.play=true;if(S.flow.step>=L.nodes.length-1)flowGo(0);const b=document.getElementById('flPlay');if(b)b.textContent='⏸ توقف';
  S.flow.timer=setInterval(()=>{if(!document.getElementById('flowSvg')||S.flow.step>=S.flow._L.nodes.length-1){flowStop();return}flowGo(S.flow.step+1)},2200)}
function flowPick(id){flowStop();S.flow.id=id;S.flow.step=0;const box=document.getElementById('flowBox');if(!box)return;box.innerHTML=flowBody();$$('#flChips .chip').forEach(c=>c.classList.toggle('on',c.dataset.fl===id));flowGo(0)}
function flowAfter(){flowGo(S.flow.step)}
function flowClick(t){let x;if(x=t.closest('[data-goflow]')){const c=document.getElementById('flowCard');if(c)c.scrollIntoView({behavior:'smooth',block:'start'});return true}
  if((x=t.closest('[data-fl]'))&&document.getElementById('flowCard')){flowPick(x.dataset.fl);return true}
  if(x=t.closest('[data-flc]')){const k=x.dataset.flc;if(k==='first'){flowStop();flowGo(0)}else if(k==='prev'){flowStop();flowGo(S.flow.step-1)}else if(k==='next'){flowStop();flowGo(S.flow.step+1)}else if(k==='play'){S.flow.play?flowStop():flowPlay()}
    else if(k==='svg'){const sv=document.getElementById('flowSvg');if(sv)dl('flow-'+S.flow.id+'.svg','<?xml version="1.0" encoding="UTF-8"?>'+new XMLSerializer().serializeToString(sv).replace(/var\((--[\w-]+)\)/g,(m,v)=>getComputedStyle(document.documentElement).getPropertyValue(v)||'#333'),'image/svg+xml')}return true}
  if(x=t.closest('.fn')){flowStop();flowGo(+x.dataset.i);return true}return false}
