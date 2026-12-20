# طراحی هویت، دایرکتوری و احراز هویت داخلی نجات

وضعیت: تصمیم محصول مصوب برای معماری هدف؛ پیاده‌سازی هنوز انجام نشده است  
تاریخ بازنگری: 2026-12-17

## 1. تصمیم‌های قطعی مالک محصول

1. **ایمیل شناسه ورود است.** کاربر با آدرس ایمیل نرمال‌شده و رمز عبور وارد می‌شود. نام کاربری مستقل و تصادفی قبلی دیگر شناسه ورود نیست.
2. **رمز اولیه را نجات تولید می‌کند.** هنگام تعریف فرد در دایرکتوری، سامانه رمز تصادفی اختصاصی و موقت تولید می‌کند و آن را به ایمیل ثبت‌شده فرد می‌فرستد.
3. **رمز فقط به‌صورت Hash ذخیره می‌شود.** الگوریتم رمز عبور Argon2id است. رمز خام نه در PostgreSQL، نه log، نه audit و نه پاسخ API ذخیره یا بازگردانده نمی‌شود.
4. **اولین ورود مستلزم تغییر رمز است.** کاربر با ایمیل و رمز اولیه وارد می‌شود، اما تا تعیین رمز شخصی جدید اجازه استفاده از قابلیت‌های محافظت‌شده را ندارد.
5. **اعتبار دسترسی از PostgreSQL خوانده می‌شود.** وضعیت حساب، نقش‌ها، مجوزها، عضویت سازمانی، تخصیص پروژه و Scope از داده‌های داخلی نجات محاسبه می‌شوند؛ هیچ Role یا Scope ارسالی از Frontend معتبر نیست.
6. **Firebase مرجع احراز هویت نجات نیست و در معماری هدف وابستگی احراز هویت نخواهد بود.** حذف کد و پیکربندی Firebase فقط در مهاجرت مرحله‌ای، پس از جایگزینی و آزمون مسیرهای وابسته انجام می‌شود؛ در این مرحله هیچ تغییری در Firebase یا Production مجاز نیست.
7. این تصمیم، تصمیم‌های قبلی همین سند درباره username مستقل از ایمیل، Firebase Authentication و Firebase UID را جایگزین می‌کند. سایر تصمیم‌های دامنه و مجوز که در این سند با مدل جدید تعارض ندارند حفظ می‌شوند.

## 2. شناسه حساب و نرمال‌سازی ایمیل

- `users.id` همچنان شناسه داخلی UUID و کلید ارتباطی همه داده‌های دامنه است.
- `users.email` مرجع یکتای شناسه ورود و مقصد دعوت، اعلان و بازیابی رمز است.
- قبل از جست‌وجو/ثبت، ایمیل trim و به lowercase تبدیل می‌شود؛ همان مقدار نرمال‌شده باید در PostgreSQL ذخیره شود.
- یکتایی ایمیل با قید/ایندکس یکتای case-insensitive دیتابیس تضمین می‌شود. پیش از Migration باید داده‌های موجود از نظر ایمیل تکراری پس از lowercase بررسی و تعارض‌ها دستی حل شوند.
- `users.username` که در Migration 0007 با طول 32 معرفی شده، دیگر شناسه ورود نیست. در مرحله سازگاری می‌تواند به‌عنوان فیلد legacy nullable باقی بماند؛ نباید ایمیل در آن کپی شود و نباید بی‌دلیل به 320 تغییر طول یابد.
- `directory_profiles.directory_code` شناسه نمایشی دایرکتوری است و از ایمیل/شناسه ورود مستقل باقی می‌ماند.
- تغییر ایمیل، تغییر شناسه ورود محسوب می‌شود و باید با کنترل یکتایی، اثبات مالکیت نشانی جدید، ابطال نشست‌ها و ثبت رویداد ممیزی انجام شود.

## 3. ایجاد حساب و رمز اولیه ایمیلی

1. مدیر مجاز، فرد را در دایرکتوری ثبت می‌کند و نقش و محدوده مجاز را از گزینه‌های معتبر PostgreSQL تعیین می‌کند.
2. Backend ایمیل را نرمال و یکتایی آن را بررسی می‌کند؛ ایجاد/به‌روزرسانی حساب، پروفایل دایرکتوری و تخصیص نقش/Scope در تراکنش سازگار انجام می‌شود.
3. سامانه با مولد رمزنگاری امن، رمز اولیه تصادفی با آنتروپی کافی تولید می‌کند.
4. رمز اولیه با Argon2id Hash شده و فقط Hash در ستون اعتبارنامه ذخیره می‌شود. مقدار خام فقط به‌صورت گذرا برای ارسال ایمیل در حافظه سرویس وجود دارد و پس از ارسال کنار گذاشته می‌شود.
5. حساب در وضعیت دعوت‌شده/در انتظار فعال‌سازی باقی می‌ماند و پرچم اجبار تغییر رمز و زمان انقضا تنظیم می‌شود.
6. پیام ایمیل از طریق SMTP adapter ارسال می‌شود. حساب نباید در صورت شکست ارسال، به‌عنوان دعوت موفق/فعال اعلام شود. برای جلوگیری از ناسازگاری بین DB و SMTP، الگوی Transactional Outbox یا وضعیت ارسال قابل retry باید پیاده شود؛ ارسال شبکه‌ای داخل تراکنش PostgreSQL انجام نشود.
7. رمز اولیه دارای انقضای محدود و یک‌بارمصرف است. پس از تغییر موفق رمز، Hash اولیه جایگزین، اجبار تغییر رمز برداشته و اعتبارنامه اولیه غیرقابل استفاده می‌شود.
8. صدور مجدد رمز اولیه، اعتبارنامه قبلی را باطل می‌کند و رویداد امنیتی جداگانه ثبت می‌کند. رمز خام هرگز در سوابق دعوت یا Outbox پایدار ذخیره نمی‌شود؛ اگر ارسال مجدد نیاز به نگهداری payload داشته باشد، باید از سازوکار امن و کوتاه‌عمر مخصوص secret استفاده شود یا رمز جدید در زمان ارسال تولید شود.

## 4. رمز عبور و چرخه عمر اعتبارنامه

- الگوریتم Hash: Argon2id با پارامترهای قابل پیکربندی و حداقل تنظیمات امنیتی مصوب OWASP در زمان پیاده‌سازی؛ پارامترها در تست عملکرد روی Railway Sandbox سنجیده شوند.
- Hash شامل salt و پارامترهای الگوریتم در قالب استاندارد کتابخانه نگهداری می‌شود؛ salt مجزا و ثابت سراسری ساخته نشود.
- مقایسه رمز با تابع verify کتابخانه انجام شود؛ مقایسه رشته‌ای یا Hash ساده SHA-256 برای رمز عبور ممنوع است.
- فیلدهای پیشنهادی روی `users`: `password_hash`, `must_change_password`, `temporary_credential_expires_at`, `password_changed_at`, `failed_login_count`, `locked_until`, `email_verified_at` (در صورت نیاز عملیاتی). نام و نوع نهایی باید با وضعیت دقیق Migrationها و Drizzle Schema تطبیق داده شود.
- رمز اولیه پس از انقضا رد می‌شود، حتی اگر Hash آن معتبر باشد.
- تغییر رمز در اولین ورود باید با endpoint مجزا انجام شود؛ تا قبل از آن Access Token فقط مجوز endpoint تغییر رمز را داشته باشد و سایر APIهای محافظت‌شده باید درخواست را رد کنند.
- رمز شخصی جدید باید سیاست حداقل طول و بررسی رمزهای رایج/افشاشده را رعایت کند؛ از قواعد ترکیبی پیچیده و غیرضروری پرهیز شود.
- تغییر رمز عادی و بازیابی رمز باید نشست‌های قبلی را باطل کند یا نسخه نشست/اعتبارنامه را افزایش دهد تا توکن‌های صادرشده قبلی دیگر معتبر نباشند.

## 5. ورود، نشست و توکن

- `POST /api/v1/auth/login`: ورودی email/password نرمال‌شده؛ پاسخ خطای عمومی برای ایمیل ناموجود، رمز اشتباه، حساب غیرفعال یا اعتبارنامه منقضی.
- Backend Hash را با Argon2id بررسی و وضعیت حساب، انقضای رمز اولیه، قفل حساب و وضعیت ایمیل را ارزیابی می‌کند.
- در ورود موفق، توکن دسترسی محلی نجات صادر می‌شود؛ امضای توکن با کلید خصوصی امن محیط اجرا و اعتبارسنجی با کلید عمومی/ماده اعتبارسنجی متناظر انجام شود. کلیدها فقط در Secret Manager محیط استقرار نگهداری شوند؛ هیچ کلیدی در Git یا Frontend قرار نگیرد.
- توکن شامل شناسه داخلی کاربر و شناسه نسخه نشست/اعتبارنامه است؛ نقش‌ها و مجوزهای مؤثر در زمان درخواست از PostgreSQL ارزیابی شوند یا با سیاست انقضای کوتاه و ابطال‌پذیر cache شوند. ادعای نقش داخل JWT به‌تنهایی مرجع مجوز نیست.
- `POST /api/v1/auth/first-password-change`: فقط برای نشست دارای `must_change_password=true`; پس از موفقیت رمز شخصی ثبت و نشست به وضعیت عادی تبدیل می‌شود.
- `POST /api/v1/auth/refresh`: فقط در صورت نیاز محصول؛ Refresh Token باید تصادفی، چرخشی، Hash‌شده در DB، قابل ابطال و دارای reuse detection باشد.
- `POST /api/v1/auth/logout`: نشست/Refresh Token جاری را باطل می‌کند.
- `GET /api/v1/auth/me`: اطلاعات پروفایل و وضعیت ورود را از API داخلی ارائه می‌دهد.
- Frontend باید Access Token را در حافظه نگهداری کند و از ذخیره ناامن در Local Storage اجتناب کند؛ در صورت استفاده از Refresh Token، Cookie امن HttpOnly/SameSite و حفاظت CSRF ارزیابی شود.
- ورود با Google، Firebase و مسیرهای OIDC قبلی در UI هدف وجود ندارند.

## 6. بازیابی رمز و کنترل سوءاستفاده

- `POST /api/v1/auth/password/forgot` برای هر ورودی پاسخ عمومی یکسان می‌دهد تا وجود حساب افشا نشود.
- توکن بازیابی حداقل 256 بیت تصادفی، یک‌بارمصرف، دارای انقضای کوتاه و فقط به‌صورت Hash در PostgreSQL ذخیره می‌شود.
- `POST /api/v1/auth/password/reset` توکن را اعتبارسنجی، رمز جدید را با Argon2id Hash، توکن را مصرف و نشست‌های قبلی را باطل می‌کند.
- محدودیت تلاش ورود باید در محیط چندنمونه‌ای توزیع‌شده و پایدار باشد؛ limiter حافظه‌ای فعلی فقط دفاع تکمیلی است و برای Production کافی نیست.
- قفل موقت حساب، محدودیت IP/شناسه، تأخیر افزایشی و پاسخ‌های عمومی باید با جلوگیری از DoS علیه حساب‌ها متوازن شوند.
- رویدادهای ایجاد حساب، ارسال/شکست ایمیل، ورود موفق/ناموفق، قفل، تغییر/بازیابی رمز، تغییر ایمیل، غیرفعال‌سازی، صدور/لغو نقش و Scope باید ممیزی شوند. هیچ رمز، توکن خام، Header محرمانه یا Secret در log ثبت نشود.

## 7. نقش‌ها، عضویت و Scope

PostgreSQL مرجع مجوزها است. ساختارهای موجود باید حفظ و تکمیل شوند، نه اینکه با نقش‌های موازی جایگزین شوند:

- `roles` و `role_permissions`: کاتالوگ نقش و مجوز.
- `platform_role_assignments`: نقش‌های سطح مرکز/سازمان/پروژه با محدوده صریح و تاریخ لغو.
- `organization_memberships` و `membership_roles`: عضویت و نقش‌های وابسته به عضویت سازمانی.
- تخصیص پروژه و Scope تخصصی ارزیابی مستقل از عضویت و نقش سراسری باقی می‌ماند.
- نقش‌های موجود و کدهای تثبیت‌شده شامل `nejat_admin`, `nejat_expert`, `lead_assessor`, `assessor`, `organization_excellence_officer` هستند. نقش جدید برای «تدوینگر اظهارنامه» یا عناوین مشابه بدون تطبیق با کد واقعی Taali و تأیید مالک ساخته نشود.
- مجوز مؤثر از نقش فعال و محدوده مجاز محاسبه می‌شود. تخصیص پروژه به‌تنهایی نقش سراسری ایجاد نمی‌کند.
- Frontend فقط تجربه کاربری را محدود می‌کند؛ تمام endpointها باید مجوز، عضویت و Scope را در Backend کنترل کنند.

## 8. مدل داده و Migration افزایشی پیشنهادی

این بخش طرح است، نه مجوز اجرای Migration. پیش از ساخت Migration باید تمام Migrationهای 0001 تا 0008، Drizzle Schema و وضعیت داده واقعی در محیط ایزوله تطبیق داده شوند.

1. روی `taali.users` ستون‌های اعتبارنامه و وضعیت تغییر رمز/انقضا/قفل/نسخه نشست افزوده شوند. ستون `email` موجود و ایندکس یکتای case-insensitive آن استفاده شود؛ ستون ایمیل تکراری یا جدول کاربر موازی ایجاد نشود.
2. جدول نشست‌ها/Refresh Tokenها در صورت فعال بودن تمدید نشست: شناسه نشست، user_id، token_hash، expires_at، revoked_at، rotated_from/replaced_by، created_at و metadata محدود.
3. جدول توکن‌های بازیابی رمز: user_id، token_hash یکتا، expires_at، consumed_at، created_at و شاخص‌های انقضا.
4. جدول Transactional Outbox برای پیام‌های ایمیل با نوع پیام، user_id، مقصد، وضعیت، تعداد تلاش، زمان تلاش بعدی، sent_at و خطای پاک‌سازی‌شده؛ هرگز رمز خام یا توکن خام در payload پایدار قرار نگیرد.
5. جدول رویدادهای امنیتی یا اتصال به زیرساخت Audit موجود؛ قبل از ایجاد جدول جدید باید بررسی شود آیا جدول ممیزی معتبر در Schema موجود است.
6. ایندکس‌ها و قیود لازم برای یک‌بارمصرفی، انقضا، نشست فعال و یکتایی ایمیل.
7. Migration جدید باید افزایشی و نسخه‌دار باشد؛ Migrationهای قبلی هرگز بازنویسی نشوند. اجرای Migration فقط در Sandbox ایزوله و پس از preflight مجاز است؛ Production خارج از دامنه این مرحله است.

## 9. SMTP و تنظیمات محیطی

- سرویس ایمیل از یک interface مستقل و SMTP adapter قابل تعویض استفاده کند؛ پیاده‌سازی اولیه می‌تواند با کتابخانه Node سازگار با NestJS انجام شود.
- تنظیمات غیرمحرمانه مانند host/port/secure/from از Environment خوانده شوند؛ SMTP username/password و کلیدهای JWT فقط در Secret Manager امن Railway نگهداری شوند.
- هیچ Secret در Git، فایل نمونه محیطی با مقدار واقعی، log، Frontend یا گفتگو قرار نگیرد.
- در صورت نبود تنظیم SMTP، دعوت/بازیابی نباید موفق گزارش شود؛ وضعیت ارسال باید قابل مشاهده و retry باشد.

## 10. قراردادهای API دایرکتوری

- `GET|POST /api/v1/center/directory`: فهرست و ایجاد فرد با مجوز دایرکتوری.
- `GET|PATCH /api/v1/center/directory/:id`: مشاهده/ویرایش پروفایل.
- `POST /api/v1/center/directory/:id/credentials/issue`: صدور رمز اولیه و ارسال ایمیل، با ممیزی و کنترل مجوز.
- `POST /api/v1/center/directory/:id/roles`: اعطا/لغو نقش با Scope و تاریخچه.
- ایجاد حساب و تخصیص نقش باید اتمیک باشد؛ ارسال ایمیل از Outbox انجام شود. پاسخ API فقط وضعیت ارسال/شناسه عملیات را بازگرداند، نه رمز.
- دایرکتوری Frontend باید از API داده بگیرد؛ داده ثابت فعلی صرفاً Mock است و منبع عملیاتی محسوب نمی‌شود.

## 11. سازگاری با مصوبات P0 و DR

- DR-005: طراحی فوق نقش، عضویت سازمان، تخصیص پروژه و Scope ارزیابی را مستقل نگه می‌دارد؛ تغییر شناسه ورود و مکانیزم رمز به روابط دامنه دست نمی‌زند.
- سایر DRها و P0ها: این تغییر صرفاً در لایه هویت، اعتبارنامه و نشست است و نباید ساختار Canonical Model Node، Scoring Scheme Version، Statement Version، Assessment Case/Run، Run Type/Relationship یا قواعد ارزیابی چندمدلی را تغییر دهد.
- **محدودیت شواهد:** در مخزن فعلی فقط خلاصه‌ای از P0-01 تا P0-12 و DR-001 تا DR-008A در `docs/decisions/ARCHITECTURE_DECISIONS.md` موجود است؛ متن کامل DDB-001 نسخه ۱.۳ و جزئیات همه مصوبات در مخزن نیست. بنابراین عدم تعارض ساختاری در دامنه هویت قابل بررسی است، اما تأیید معنایی بندبه‌بند همه P0/DR تا دریافت متن معتبر DDB-001 در وضعیت NOT VERIFIED باقی می‌ماند. هیچ مصوبه‌ای در این تغییر بازتعریف یا اصلاح نمی‌شود.

## 12. فایل‌های موجود و نقاط مهاجرت

- API فعلی: `auth.controller.ts`, `auth.module.ts`, `access-token.guard.ts`, `oidc-token.service.ts`, `identity-account.service.ts`, `owner-bootstrap.service.ts`.
- Frontend فعلی: `Login.tsx`, `auth/AuthProvider.tsx`, `auth/ProtectedRoute.tsx`, `auth/firebase.ts`.
- تنظیمات: `packages/config/src/index.ts` در حال حاضر OIDC envها را الزامی می‌کند؛ باید در مرحله جایگزینی با تنظیمات JWT محلی و SMTP بازنگری شود.
- Schema: `packages/database/src/schema.ts` و Migrationهای 0001 تا 0008 باید با هم تطبیق داده شوند.
- وابستگی‌های فعلی: Frontend دارای Firebase SDK است؛ API دارای OIDC/Firebase verification است؛ پکیج API/Database فعلاً Argon2 و SMTP transport ندارد.
- `PRIMARY_OWNER_RECOVERY.md` و منطق Owner Bootstrap فعلی Firebase UID/username را فرض می‌کنند و باید پیش از قطع OIDC بازطراحی شوند؛ حساب مالک، singleton و نقش `nejat_admin` حذف یا تضعیف نشوند.
- Migration 0008 و Runner باید از نظر syntax و سازگاری checksum/تراکنش به‌صورت مستقل بازبینی شوند؛ تا رفع ایرادهای احتمالی نباید اجرای آن‌ها را مفروض گرفت.

## 13. برنامه مهاجرت و آزمون

1. تکمیل و دریافت متن معتبر DDB-001 و تطبیق بندبه‌بند P0/DR؛ بازبینی طرح Migration با داده‌های واقعی فقط در Sandbox.
2. افزودن Migration افزایشی و Drizzle schema؛ آزمون up/down یا rollback strategy، constraintها، یکتایی ایمیل و سازگاری داده.
3. پیاده‌سازی Argon2id، تولید رمز تصادفی، انقضا، مصرف یک‌باره و تغییر اجباری رمز.
4. پیاده‌سازی SMTP adapter و Outbox؛ آزمون خطای SMTP، retry و عدم افشای رمز.
5. پیاده‌سازی login، local JWT، refresh/revocation، rate limiting، lockout، audit و password recovery.
6. بازطراحی Owner Bootstrap و Recovery با حفظ singleton و نقش محافظت‌شده.
7. جایگزینی Frontend Login/AuthProvider/ProtectedRoute و صفحه تغییر اجباری رمز؛ حذف Firebase SDK فقط پس از اثبات نبود ارجاع runtime/build.
8. اتصال Directory UI به API واقعی و آزمون نقش/Scope.
9. آزمون E2E: رمز اشتباه، انقضا، مصرف یک‌باره، اجبار تغییر رمز، غیرفعال‌سازی، قفل، ایمیل ناموفق، بازیابی، تغییر ایمیل، ابطال نشست، مرزهای سازمان/پروژه و عدم دسترسی بین Scopeها.
10. انتشار و مهاجرت Production مرحله‌ای، جداگانه و فقط با مجوز صریح مالک و برنامه rollback؛ خارج از دامنه این مرحله.

## 14. وضعیت فعلی

- این سند بازنگری معماری هدف را ثبت می‌کند؛ به معنی پیاده‌سازی احراز هویت داخلی نیست.
- در این مرحله هیچ Migration اجرا نمی‌شود، هیچ Secret تنظیم نمی‌شود، هیچ سرویس Production تغییر نمی‌کند و هیچ Firebase resource یا configuration دست‌کاری نمی‌شود.
- وضعیت PASS فقط با آزمون واقعی اعلام می‌شود؛ موارد بدون شواهد NOT TESTED / NOT VERIFIED و موانع وابستگی BLOCKED گزارش می‌شوند.

## وضعیت پیاده‌سازی (2026-12-19)

- migration `0011`: جداول `password_reset_tokens` و `email_outbox`.
- ورود با ایمیل (`users.email`)؛ رمز موقت تصادفی با ایمیل ارسال می‌شود (SMTP داخلی، بدون وابستگی جدید) و ورود اول، تغییر رمز را اجباری می‌کند.
- `POST /auth/native/forgot-password` (پاسخ همیشه یکسان) و `POST /auth/native/reset-password` (توکن ۲۵۶ بیتی، یک‌بارمصرف، فقط هش ذخیره می‌شود؛ همه نشست‌ها باطل می‌شود).
- API دایرکتوری: `/center/directory` (list/create/show/patch)، `/:id/credentials/issue`، `/:id/roles`.
- `GET /me/portals` برای کنترل ورود به درگاه «مرکز تعالی سازمانی» یا «باشگاه تعالی سازمان‌ها».
- `POST /auth/owner/credentials` برای صدور رمز موقت مالک (با رمز bootstrap).
- متغیرهای جدید محیطی: `APP_BASE_URL`, `SMTP_*`, `MAIL_FROM`, `TEMP_PASSWORD_TTL_HOURS`, `PASSWORD_RESET_TTL_MINUTES`, `NATIVE_AUTH_RATE_LIMIT_HMAC_SECRET` (نمونه در `apps/api/.env.example`).

## دو محیط مستقل (2026-12-19)

- **مرکز تعالی سازمانی** (ارگان نظارتی): دایرکتوری کاربران مرکز (`/center/directory`؛ نوع `organization_contact` از آن حذف شده) و دریافت/بررسی اسناد سازمان‌ها (`/center/submissions`، مجوزهای `submission.read|review`).
- **باشگاه تعالی سازمان‌ها**: مسئول تعالی سازمانی (`organization_excellence_officer`، مجوز `organization.users.manage`) در «تنظیمات» کاربران همان سازمان را تعریف می‌کند و «نام کاربری و رمز ورود» می‌فرستد (`/org/users`، با هدر `X-Organization-Id` و عضویت فعال). ارسال سند: `/org/submissions` (فقط به پروژه‌ای که مرکز برای همان سازمان تعریف کرده است؛ نسخه تغییرناپذیر با SHA-256؛ مرکز می‌پذیرد یا با توضیح برمی‌گرداند).
- فهرست سازمان‌های قابل انتخاب هنگام ورود به درگاه از `GET /organizations` (ثبت‌شده در مرکز) می‌آید.
- migration `0012`.

## پروژه‌های مرکز (2026-12-19)

- `GET|POST /center/organizations`، `GET /center/model-versions`، `GET|POST /center/projects`، `PATCH /center/projects/:id`، `POST /center/projects/:id/cancel` (مجوزهای `organization.read|manage` و `project.read|manage`).
- ایجاد پروژه: سازمان فعال + سرارزیاب (نقش `lead_assessor`) + سه ارزیاب (نقش `assessor`)، چهار نفر متفاوت؛ دوره ارزیابی سالانه هر سازمان خودکار ساخته می‌شود و آخرین نسخه منتشرشده مدل به پروژه وصل می‌شود (در نبود نسخه منتشرشده، خطا).
- «حذف» = لغو؛ فقط پروژه آغازنشده و بدون سند قابل لغو است. migration `0013`.
- بازیابی رمز فقط برای حسابی کار می‌کند که پیش‌تر رمز برایش صادر شده است.

## مالک اصلی و صفحات واقعی مرکز (2026-12-19)

- رمز مالک با دستور اپراتور تنظیم می‌شود و هرگز در کد/مخزن نیست:
  `DATABASE_URL=… OWNER_EMAIL=… pnpm --filter @taali/api owner:set-credentials` (رمز از prompt مخفی یا `OWNER_PASSWORD`؛ پیش‌فرض: ورود اول تغییر رمز می‌خواهد، با `--no-force-change` نهایی می‌شود).
- مالک اصلی ثبت‌شده در `platform_owner` به هر دو درگاه وارد می‌شود. در باشگاه سازمان‌ها فقط نظارتی است (مجوزهای نقش مرکز؛ بدون `organization.users.manage` و `submission.create`).
- صفحه‌های سازمان‌ها، پروژه‌ها، جزئیات سازمان و جزئیات پروژه به API مرکز وصل‌اند (`/center/organizations`, `/center/projects`, `/center/submissions?projectId=`).

## Implementation status: two-factor authentication and production hosting

- **TOTP 2FA** (RFC 6238, SHA-1, 6 digits, 30 s, ±1 step). Secrets are stored AES-256-GCM encrypted (`MFA_ENCRYPTION_KEY`, server environment only); the feature fails closed when the key is absent. A time step is single-use (`last_used_step`). Ten recovery codes are stored only as SHA-256 hashes and are single-use.
- **Login flow.** A correct password for an account with 2FA returns `{mfaRequired, challengeToken}` instead of a session; `POST /auth/native/login/mfa` exchanges the challenge plus a code for the session. Challenges live 5 minutes, allow 5 attempts and are single-use. Failures also feed the shared HMAC login throttle (`mfa:<userId>` and IP), and a password-only success no longer clears the e-mail counter.
- **Self-service.** `GET /auth/native/mfa`, `POST …/mfa/setup`, `…/mfa/enable`, `…/mfa/disable` (disable needs password and a code). Operators reset a lost device with `pnpm --filter @taali/api mfa:reset <email>`.
- **Proxy trust.** `TRUST_PROXY` (hop count or proxy CIDRs; `true` is rejected) controls `request.ip`, which the throttle and audit use.
- **Hosting.** `deploy/` holds Dockerfiles, `docker-compose.prod.yml`, a Caddyfile (automatic HTTPS), a backup script and the Persian step-by-step guide `deploy/README.fa.md`.

## Current frontend state: no authentication (temporary)

By decision of the project owner, the frontend currently has **no sign-in**: it opens on the portal chooser (`/portals`) and a click enters the chosen workspace directly. Data comes from built-in sample data (`apps/frontend/src/lib/demoApi.ts`), not from the API. The sign-in pages, password recovery, 2FA page and Firebase client were removed from the frontend; the backend (`apps/api`), migrations and `deploy/` are untouched, and the previous frontend is in git history (the commit that added `deploy/` and 2FA, "v8"). Re-introducing authentication means restoring those pages and pointing `lib/api.ts` back at the API.
