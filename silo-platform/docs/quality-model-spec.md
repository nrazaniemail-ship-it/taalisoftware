# مشخصات مدل کیفیت گندم و آرد (نسخه ۰٫۱)

## ۱. اصل طراحی
مدل کیفیت یک «نردبان دقت» است، نه یک مدل واحد. هر پله برای کاری مناسب است و خروجی همه پله‌ها یک قرارداد مشترک دارد: برای هر ترکیب (نوع سیلو، شهرستان، ماه) نرخ افت کمی، افت کیفی، ریسک و انرژی.

| پله | کاربرد | ورودی | هزینه محاسبه |
|---|---|---|---|
| L0 جدول ایمنی | غربال سریع، بهینه‌ساز MILP | رطوبت و دما → زمان مجاز ذخیره | بسیار کم |
| L1 زیستی نقطه‌ای | سناریوها، مونت‌کارلو | دما، رطوبت، aw → افت ماده خشک، حشره، قارچ | کم |
| L2 ستون یک‌بعدی | طراحی نوع سیلو، انرژی هوادهی | اقلیم ساعتی + مشخصات سازه | متوسط |
| L3 دوقلوی دیجیتال | بهره‌برداری و کالیبراسیون (فاز بعد) | داده حسگر | بالا |

بهینه‌ساز فقط جدول پیش‌محاسبه‌شده L0/L1/L2 را می‌بیند؛ معادلات دیفرانسیل هرگز وارد MILP نمی‌شوند.

## ۲. معادلات هر لایه (آنچه در `services/solver/silo_quality` پیاده و تست شده)
**۲-۱ جذب رطوبت** (`sorption.py`): Chung-Pfost اصلاح‌شده `RH = exp(-A/(T+C)·exp(-B·M))`، Henderson اصلاح‌شده `1-RH = exp(-A(T+C)M^B)`، و GAB `M = M0·C·K·aw / ((1-K·aw)(1-K·aw+C·K·aw))` با معکوس عددی. ضرایب گندم و آرد از جدول N21 می‌آید؛ در کد هیچ ضریب محصولی تعبیه نشده. واحد رطوبت باید با واحد منبع ضرایب یکی باشد.

**۲-۲ افت ماده خشک** (`damage.py`): از استوکیومتری تنفس، `DML = CO2 × 180٫156/(6×44٫009) ≈ 0٫682` (مبنای گلوکز؛ برای نشاسته نسبت کمتر است و در رجیستری قابل تغییر خواهد بود). شاخص خسارت با شرایط متغیر: `D = ∫ dt / t_safe(T(t), M(t))` و حد کیفی در `D ≥ 1`. جدول `t_safe` از آزمایش یا مقاله می‌آید و درون‌یابی روی لگاریتم زمان است؛ برون‌یابی بیرون از جدول خطا می‌دهد.

**۲-۳ زیستی** (`biology.py`): تابع کاردینال Rosso (CTMI با n=2) برای دما، aw و رطوبت دانه (۱ در بهینه، ۰ در حدود)، رشد قارچ `μ = μ_opt·γ(T)·γ(aw)` و شاخص کپک `∫μ dt`، و جمعیت حشره `dN/dt = r(T,M)·N·(1−N/K) + I` با مهاجرت I.

**۲-۴ حرارتی** (`thermal.py`): `ρ·cp·∂T/∂t = k·∂²T/∂z² + q(T)` ستون یک‌بعدی، ضمنی (backward Euler)، چشمه حرارت تنفس q.

**۲-۵ هوادهی** (`aeration.py`): افت فشار شکل Shedd `ΔP/L = a·Q²/ln(1+bQ)`، توان بادبزن `Q·A·ΔP/η`، و انرژی kWh.

## ۳. آنچه هنوز پیاده نشده و برنامه ما
- انتقال رطوبت جفت‌شده با حرارت (دو معادله) و جابه‌جایی طبیعی هوا در توده؛ اولویت فاز ۱.
- مدل حشره مرحله‌ای (تأخیر توزیع‌شده، مانند Flinn و همکاران ۲۰۰۴) به‌جای لجستیک ساده.
- کیفیت آرد: اسیدیته چربی (FAV) با وابستگی دما و اثر هم‌افزای آلودگی Tribolium؛ مدل‌های سینتیکی عدد سقوط و گلوتن. ساختار از مرجع گو و همکاران (۲۰۲۶) الهام می‌گیرد، ولی ضرایب باید از داده خودمان کالیبره شود.
- ماژول سم قارچی (DON، زیرالنون، اکراتوکسین): فقط پس از داشتن آزمایش‌های C08.
- یادگیری ماشین هیبرید: باقی‌مانده‌ی مدل فیزیکی را با مدل داده‌محور (مثلاً ترنسفورمر زمانی) تصحیح کند. مرجع‌ها فقط وقتی استفاده می‌شوند که داده حسگر داشته باشیم.

## ۴. کالیبراسیون، اعتبارسنجی و عدم‌قطعیت
۱. هر پارامتر در N21 مقدار، حداقل، حداکثر، نوع منبع و وضعیت کالیبراسیون دارد؛ پارامتر بدون منبع در مدل استفاده نمی‌شود (رجیستری خطا می‌دهد).
۲. تحلیل حساسیت Sobol (SALib) روی دامنه‌های N21 برای شناسایی پارامترهای مؤثر؛ آزمایش‌های C08 اول برای همان‌ها.
۳. کالیبراسیون بیزی یا کمترین مربعات با داده C08/C10؛ شاخص‌ها: RMSE، RPD (بیش از ۲ قابل قبول)، و آزمون روی داده کنار گذاشته‌شده از شهرستان‌های دیگر.
۴. خروجی مدل همیشه با بازه اطمینان (مونت‌کارلو) گزارش می‌شود، نه عدد منفرد.
۵. نمونه سنجه مرجع: مدل سیلوبگ Gastón و همکاران (۲۰۰۹) خطای استاندارد دمای ۱٫۲ تا ۱٫۹ درجه گزارش کرده؛ هدف ما همین مرتبه یا بهتر برای خوزستان، اما فقط پس از داشتن داده می‌توان ادعا کرد.

## ۵. چه چیزی را نمی‌توان ادعا کرد
عبارت «بی‌رقیب» را بدون مقایسه کمی نمی‌توان نوشت. معیار عملی برای اثبات برتری: (الف) خطای پیش‌بینی روی داده آزمون از مرجع‌های بالا کمتر یا برابر باشد؛ (ب) عدم‌قطعیت کمی‌شده و قابل اتکا گزارش شود؛ (ج) همه ضرایب ردپای منبع داشته باشند؛ (د) نتیجه بهینه‌سازی در برابر سناریوهای خشکسالی و رطوبت پایدار بماند. این چهار معیار در فاز ۱ و ۴ آزمون‌پذیر هستند.

## ۶. مراجع (فهرست)
**خوانده‌شده در این دور (چکیده/صفحه مقاله):**
- Karunakaran C. و همکاران (۲۰۰۱). Safe storage time of high moisture wheat. J. Stored Products Research 37(3):303–312. https://www.sciencedirect.com/science/article/abs/pii/S0022474X00000333
- Nithya U. و همکاران (۲۰۱۱). Safe storage guidelines for durum wheat. J. Stored Products Research 47(4):328–333. https://www.sciencedirect.com/science/article/abs/pii/S0022474X1100066X
- Gastón A. و همکاران (۲۰۰۹). Mathematical modelling of heat and moisture transfer of wheat stored in plastic bags (silobags). Biosystems Engineering 104(1):72–85. https://www.sciencedirect.com/science/article/abs/pii/S1537511009001901
- Flinn P.W. و همکاران (۲۰۰۴). Simulation model of Rhyzopertha dominica population dynamics in concrete grain bins. J. Stored Products Research 40(1):39–45. https://www.sciencedirect.com/science/article/abs/pii/S0022474X02000644
- Zhang X. و همکاران (۲۰۲۶). Intelligent aeration technologies in grain storage: multi-physics modeling and AI-driven control (مرور). J. Stored Products Research 119:103155. https://www.sciencedirect.com/science/article/abs/pii/S0022474X26002080
- Guo N. و همکاران (۲۰۲۶). Synergistic impact of Tribolium castaneum infestation and storage temperature on lipid deterioration in wheat flour. J. Stored Products Research 116:102974. https://www.sciencedirect.com/science/article/abs/pii/S0022474X26000275
- Mogale D.G. و همکاران (۲۰۱۸). Grain silo location-allocation problem with dwell time. Transportation Research Part E 111:40–69. https://www.sciencedirect.com/science/article/abs/pii/S1366554517306361
- Yousefi-Babadi A. و همکاران (۲۰۲۳). Redesign of the sustainable wheat-flour-bread supply chain network under uncertainty: an improved robust optimization. Transportation Research Part E 176:103215. https://www.sciencedirect.com/science/article/abs/pii/S136655452300203X
- Hosseini-Motlagh S.M. و همکاران (۲۰۲۱). Strategic optimization of wheat supply chain network under uncertainty: a real case study. Operational Research 21:1487–1527. https://link.springer.com/article/10.1007/s12351-019-00515-y

**فقط عنوان در نتایج جستجو دیده شد (چکیده خوانده نشد؛ قبل از استناد باید بررسی شود):**
- Fusarium graminearum and zearalenone in wheat: a water activity–temperature model. https://www.sciencedirect.com/science/article/abs/pii/S1878614625000388
- Multi-factor fungal growth prediction and optimal control during grain storage based on RF error compensation. https://www.sciencedirect.com/science/article/abs/pii/S0022474X2500013X
- An interpretable temperature prediction method for grain in storage based on improved Temporal Fusion Transformers. https://www.sciencedirect.com/science/article/abs/pii/S0168169925005204
- Temperature forecasting of grain in storage: a multi-output and spatiotemporal approach based on deep learning. https://www.sciencedirect.com/science/article/abs/pii/S0168169923001734
- Prediction of insect populations in grain storage. https://www.sciencedirect.com/science/article/abs/pii/S0022474X99000326
- Equilibrium moisture content and sorption isosteric heats of five wheat varieties in China. https://www.sciencedirect.com/science/article/abs/pii/S0022474X10000810
- The selection of sorption isotherm equations for wheat based on the fitting of available data. https://www.sciencedirect.com/science/article/abs/pii/0022474X94902704
- Modeling on heat and mass transfer in stored wheat during forced cooling ventilation. https://link.springer.com/article/10.1007/s11630-010-0167-5
- Addressing Challenges in Wheat Processing and Storage Through Advanced Approaches (Springer). https://link.springer.com/article/10.1007/s11947-026-04398-8
- Integrated network design of wheat supply chain: a real case of Iran. https://www.sciencedirect.com/science/article/abs/pii/S016816991630919X

**روش‌های پایه‌ای از دانش عمومی (در این دور بازبینی نشده؛ قبل از استناد بررسی شود):** Rosso و همکاران ۱۹۹۳ (CTMI)؛ استانداردهای ASABE برای رطوبت تعادلی (D245) و مقاومت هوا (D272)؛ استوکیومتری تنفس.
