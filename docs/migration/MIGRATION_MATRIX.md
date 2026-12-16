# ماتریس مهاجرت

## ماتریس اجزای فنی و قابلیت‌های محصول

| شناسه | جزء/قابلیت مبدأ | مخزن/مسیر | مقصد پیشنهادی | نوع اقدام | وابستگی/مانع | آزمون/شاهد | تصمیم/وضعیت |
|---|---|---|---|---|---|---|---|
| MIG-001 | Frontend Starter | taali-frontend | apps/frontend | انتقال مرحله‌ای؛ ابتدا Snapshot ترکیبی | ادغام کنترل‌شده develop و دو Feature؛ pnpm workspace آزمایشی | Run #90 موفق در مبدأ؛ Typecheck، Vitest، Build، Playwright؛ ۲۰ ترکیب Responsive | آماده طراحی Snapshot؛ انتقال انجام نشده |
| MIG-002 | Backend زیرساختی | taali-backend | apps/backend | انتقال مرحله‌ای Modular Monolith | pnpm 9.15، NestJS/Fastify، OIDC، Tenant، RBAC | Backend Run #2 موفق؛ install frozen، Typecheck، Lint، Unit/Integration، Migration، OIDC و Build | قابل آماده‌سازی؛ انتقال انجام نشده |
| MIG-003 | Backend Domain Schema/Migrations | taali-backend/packages/database | apps/backend و packages | توقف تا تطبیق رسمی | متن کامل DDB-001 v1.3 در مخازن پیدا نشد | شش Migration موجود؛ ساختار فعلی به‌تنهایی اثبات انطباق نیست | متوقف تا DDB-001 |
| MIG-004 | اظهارنامه و شواهد | Taali/index.html | ماژول Statement/Evidence | بازطراحی و انتقال مفهومی | Statement Version، چندمدلی، نسخه مدل و Scheme | LEG-002، LEG-005، LEG-006؛ WF-LEG-003 تا WF-LEG-005 | نیازمند تطبیق DDB |
| MIG-005 | ارزیابی و امتیازدهی | Taali/index.html | ماژول Assessment/Scoring | بازطراحی | Assessment Case/Run، Run Type/Relationship، Scoring Scheme Version | LEG-004، LEG-005؛ WF-LEG-006 تا WF-LEG-008 | نیازمند تطبیق DDB |
| MIG-006 | بازخورد و تحلیل | Taali/index.html | Findings/Analytics/Reporting | انتقال گزینشی و اعتبارسنجی محاسبات | قواعد تحلیلی نسخه قدیمی و قابلیت ردیابی | LEG-007 تا LEG-009، LEG-012 | قواعد اختصاصی؛ نیازمند آزمون |
| MIG-007 | پروژه‌های بهبود | Taali/index.html | Improvement Management | بازطراحی مفهومی | ارتباط Finding، اقدام، مالک، نتیجه و چرخه ارزیابی | LEG-010، LEG-011؛ WF-LEG-012/013 | نیازمند طراحی دامنه |
| MIG-008 | عملکرد کاربران | Taali/index.html | Analytics/Audit | بازنگری | فرمول‌های همسویی/سوگیری/مستندسازی | LEG-012، LEG-013 | فرمول‌ها مصوب نیستند |
| MIG-009 | ارزشیابی ۳۶۰ درجه | Taali/index.html | ماژول مستقل یا خارج از محدوده | تصمیم محصولی و بازطراحی | محرمانگی، ناشناس‌سازی، دوره و فرم‌ها | LEG-014؛ WF-LEG-014 | نیازمند تصمیم مالک محصول |
| MIG-010 | کتابخانه و محتوای EFQM | Taali/index.html | Content/Reference Library | انتقال محتوا با نسخه و منبع | حقوق محتوا، نسخه مرجع و ارجاع | LEG-015 | انتقال محتوایی پس از بررسی |
| MIG-011 | خروجی و قالب گزارش | Taali/index.html | Reporting/Document Generation | بازطراحی و آزمون | داده نسخه‌دار، فونت فارسی، PDF/Word/Excel | LEG-016؛ WF-LEG-015 | نیازمند نمونه خروجی و تست |
| MIG-012 | هویت، نقش و تخصیص | Taali/index.html | OIDC + Tenant + RBAC + Workflow Assignment | بازطراحی؛ عدم انتقال رمز محلی | Identity، membership، permission و audit | LEG-003، LEG-017، LEG-018 | الگوی قدیمی قابل انتقال مستقیم نیست |
| MIG-013 | ذخیره‌سازی و پشتیبان محلی | Taali/index.html | Persistence/Object Storage/Export | جایگزینی | چندمستاجری، نگهداری، بازیابی، امنیت فایل | LEG-019 | رفتار قدیمی صرفاً مرجع نیازمندی است |

## دروازه‌های پذیرش

1. شناخت کد و وابستگی‌های مبدأ با شواهد.
2. تطبیق با تصمیمات مصوب و مدل دامنه؛ موارد وابسته به DDB-001 تا بازیابی اصل مصوبه متوقف بمانند.
3. بررسی امنیت، چندمستاجری و مجوزها.
4. تعریف آزمون‌های قابل تکرار و اجرای CI در Monorepo.
5. انتقال در شاخه کاری مستقل و بازبینی از طریق PR.
6. عدم ادغام PR بدون دستور صریح مالک محصول.
7. ثبت منشأ فایل‌ها/تغییرات و نگهداری تاریخچه قابل ردیابی.

## حفاظت از منابع

مخازن Taali، taali-frontend و taali-backend تا پایان انتقال و تأیید مالک محصول حذف یا Archive نمی‌شوند. PRهای باز مخازن مبدأ نیز بدون دستور صریح Merge یا بسته نمی‌شوند.

## شواهد وضعیت فعلی

- Frontend Run #90: https://github.com/nrazaniemail-ship-it/taali-frontend/actions/runs/49904865329 — موفق.
- Backend Run #2: https://github.com/nrazaniemail-ship-it/taali-backend/actions/runs/49819553449 — موفق.
- DDB-001 Recovery Status: `docs/decisions/DDB-001_RECOVERY_STATUS.md`.
- Legacy inventory: `docs/migration/LEGACY_FEATURE_INVENTORY.md`.
- Legacy workflows: `docs/product/WORKFLOW_CATALOG.md`.
- Frontend migration plan: `docs/migration/FRONTEND_MIGRATION_PLAN.md`.
- Backend migration assessment: `docs/migration/BACKEND_MIGRATION_ASSESSMENT.md`.
