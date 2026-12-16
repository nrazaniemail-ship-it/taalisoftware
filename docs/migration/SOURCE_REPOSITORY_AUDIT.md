# ممیزی اولیه مخازن مبدأ — 2026-12-17

## 1. هدف و حدود

این سند نتیجه ممیزی اولیه وضعیت GitHub و ساختار فنی مخازن مبدأ برای آماده‌سازی انتقال کنترل‌شده به مخزن مادر `taalisoftware` است. این ممیزی جایگزین بررسی کامل کد، اجرای محلی تست‌ها، مهندسی معکوس قابلیت‌های محصول قدیمی یا تطبیق نهایی با متن کامل DDB-001 نیست.

هیچ PR مبدأ ادغام یا بسته نشده، هیچ مخزن مبدأ حذف/Archive نشده و هیچ کد اجرایی در این مرحله منتقل نشده است.

## 2. وضعیت مخازن و شاخه‌ها

| مخزن | نوع/وضعیت | شاخه پیش‌فرض | مشاهده فعلی |
|---|---|---|---|
| `Taali` | عمومی، فعال | `main` | برنامه قدیمی مبتنی بر یک `index.html` بزرگ و Capacitor |
| `taali-frontend` | خصوصی، فعال | `main` | کد اجرایی در `develop` و شاخه‌های Feature است؛ `main` مبنای کد جدید نیست |
| `taali-backend` | خصوصی، فعال | `main` | Starter مبتنی بر pnpm workspace، NestJS/Fastify و PostgreSQL/Drizzle |
| `taalisoftware` | خصوصی، فعال | `main` | مخزن مادر؛ ساختار فعلی اسناد پایه است، کد برنامه هنوز منتقل نشده |

### شاخه‌های مهم Frontend

- `develop`: `9e3f273d918ae06f023b11558ad3b9210f262e5f`
- `feature/ui-refinement-v0.2`: `441293083534f467129614f3be3cb1c357ba9d5d`
- `feature/organization-details-preview`: `1d9bf10eb9a2dee9261f4097b3e92e4881a7685c`

هر دو شاخه Feature مستقیماً از `develop` منشعب شده‌اند و در حال حاضر 35 و 10 Commit جلوتر از آن هستند. این دو شاخه از یکدیگر مشتق نشده‌اند؛ بنابراین انتخاب یکی به‌عنوان مبنای کامل، تغییرات دیگری را پوشش نمی‌دهد. هر دو در فایل‌هایی مانند `src/App.test.tsx`، `src/components/layout/AppLayout.tsx` و `src/pages/Organizations.tsx` تغییر دارند و ادغام ترکیبی آن‌ها باید با حل تعارض و اجرای مجدد تست‌ها انجام شود.

### PRهای مبدأ

- PR #1: باز و Draft، از `feature/ui-refinement-v0.2` به `develop`؛ 35 Commit، 10 فایل تغییرکرده.
- PR #2: باز و Draft، از `feature/organization-details-preview` به `develop`؛ 10 Commit، 7 فایل تغییرکرده.
- هر دو PR در زمان ممیزی `merged=false` و `merged_at=null` هستند.

**قاعده:** این PRها صرفاً منابع تغییرات‌اند. انتقال آن تغییرات به مخزن مادر به‌معنی Merge کردن PRهای مبدأ نیست.

## 3. ممیزی Frontend

### فناوری‌ها و نسخه‌های اعلام‌شده در package.json

- Node engine: `^20.19.0 || >=22.12.0`
- Vite: `^7.3.0`
- React و React DOM: `^19.2.0`
- TypeScript: `~5.9.3`
- Ant Design: `^5.27.6`
- Refine Core: `^5.0.12`
- Refine Ant Design: `^6.0.3`
- React Router: `^7.0.2`
- مدیریت وابستگی فعلی: npm و `package-lock.json`

### ساختار موجود

Frontend فعلی شامل App Shell، صفحات Dashboard، Organizations و Projects، کامپوننت‌های layout/common، Mock Data، تست‌های Vitest و اسکریپت Playwright برای بازبینی Responsive است. پیکربندی Vite، TypeScript، ESLint، Vitest و GitHub Actions در مخزن موجود است.

### وضعیت CI تعریف‌شده

Workflow فعال `frontend-ci.yml` از Node 22 و `npm ci --legacy-peer-deps` استفاده می‌کند و مراحل Typecheck، ESLint، Vitest، Production Build و بازبینی Playwright/Responsive را تعریف کرده است. تعریف Workflow به‌تنهایی اثبات اجرای موفق آخرین Commitها نیست؛ وضعیت Runها باید در مرحله اعتبارسنجی انتقال دوباره بررسی شود.

### نتیجه انتقال

- شاخه `develop` به‌تنهایی تغییرات دو PR باز را ندارد.
- مبنای انتقال باید از ترکیب کنترل‌شده `develop`، تغییرات PR #1 و تغییرات PR #2 ساخته شود؛ بدون دست‌کاری PRهای مبدأ.
- به‌دلیل تغییرات هم‌پوشان، انتقال مستقیم دو شاخه به یک مقصد بدون بازبینی تعارض‌ها پذیرفته نیست.
- Refine و Ant Design در نسخه‌های موجود با Vite/React/TypeScript فعلی در package manifest اعلام شده‌اند؛ سازگاری اجرایی و هر جزء Ant Design Pro هنوز باید جداگانه بررسی شود. وجود وابستگی Ant Design به‌تنهایی مجوز افزودن کل Ant Design Pro نیست.

## 4. ممیزی Backend Starter

### فناوری و ساختار

- Node engine: `>=20.0.0`
- pnpm: `9.15.0`، با `pnpm-workspace.yaml`
- NestJS: `^10.4.15`
- Fastify: `4.29.1`
- Drizzle ORM: `^0.38.4`
- PostgreSQL؛ شش Migration SQL در `packages/database/migrations`
- بسته‌های موجود: `apps/api`، `packages/config`، `packages/contracts` و `packages/database`
- قابلیت‌های پیاده‌سازی‌شده/قابل ممیزی شامل زیرساخت OIDC، Guardهای هویت و مجوز، Tenant Context و Tenant Guard، سلامت سرویس و لایه پایگاه داده است.

### CI تعریف‌شده

Workflow فعال Backend از pnpm 9.15.0 و Node 22 استفاده می‌کند و نصب immutable، Typecheck، Lint، Unit Test، راه‌اندازی PostgreSQL و Keycloak، اجرای Migration، بررسی Schema، تست Integration دیتابیس، تست OIDC و Build را تعریف کرده است.

در مخزن `pnpm-lock.yaml` وجود دارد و CI وجود آن را الزام می‌کند. سند `IMPLEMENTATION_STATUS.fa.md` در عین حال ادعا می‌کند lockfile تولید نشده است؛ این ناسازگاری مستنداتی باید با بررسی زمان/محتوای lockfile و اجرای واقعی `pnpm install --frozen-lockfile` رفع شود. تا آن زمان نصب تکرارپذیر را تأییدشده تلقی نمی‌کنیم.

### ریسک معماری و مدل داده

Migrationهای فعلی شامل جداول `criteria`، `subcriteria` و `guidance_points`، جداول `scoring_schemes` و `scoring_bands`، جداول `statements` و `statement_versions` و نیز `assessments`، `assessment_scores`، `consensus_sessions` و `assessment_calculations` هستند.

این ساختار باید پیش از پذیرش با DDB-001 نسخه 1.3 و تصمیمات DR مصوب تطبیق داده شود؛ به‌ویژه:
- Canonical Model Node و جداول تخصصی Nodeها؛
- امکان قرارگیری Criterion زیر Root یا Block؛
- استقلال نسخه‌های Scoring Scheme برای هر Model Version؛
- یک Statement Version با امکان ارزیابی چندمدلی؛
- تفکیک Assessment Case از Assessment Run و تفکیک Run Type از Run Relationship.

نام‌گذاری/ساختار موجود در Migrationها به‌تنهایی اثبات‌کننده انطباق با تصمیمات فوق نیست. هر اختلاف احتمالی باید پیش از انتقال Schema به‌عنوان موضوع معماری ثبت و حل شود؛ Migrationهای فعلی نباید بدون تطبیق به دیتابیس مقصد اعمال شوند.

### وضعیت آمادگی

سند وضعیت Backend خود Starter را Production-ready اعلام نمی‌کند و اجرای کامل Typecheck، Lint، Unit/Integration Test، Build، Migration، Compose و Keycloak E2E را تأییدشده نمی‌داند. بنابراین Backend صرفاً منبع قابل ممیزی است، نه بسته آماده Production.

## 5. ممیزی سامانه قدیمی Taali

- شاخه اصلی مخزن شامل `index.html` با اندازه 943,401 بایت در GitHub است.
- برنامه به‌صورت HTML واحد فارسی/RTL عرضه شده و از Capacitor برای بسته‌بندی Android/iOS استفاده می‌کند.
- `package.json` شامل Capacitor 6 و اسکریپت آماده‌سازی منابع آفلاین است.
- README قدیمی گردش ساخت APK/IPA را شرح می‌دهد و تصریح می‌کند که زیرساخت ساخت در محیط نویسنده اجرا و آزمایش نشده بود.
- منوی قابل مشاهده در HTML شامل بخش‌هایی مانند اظهارنامه، ارزیابی، پروژه‌های بهبود، تحلیل، سرارزیاب، ارزشیابی، کتابخانه، خروجی و تنظیمات است.

این بررسی فقط موجودی اولیه سطحی است. قابلیت‌ها، فرم‌ها، وضعیت‌ها، قواعد اعتبارسنجی، محاسبات، گزارش‌ها، فایل‌ها و گردش‌کارهای داخل برنامه هنوز به‌صورت کامل استخراج و اعتبارسنجی نشده‌اند. نسخه قدیمی نباید به‌عنوان پایه مستقیم معماری یا کد محصول جدید کپی شود.

## 6. پیشنهاد فنی اولیه برای Monorepo

Backend از قبل pnpm workspace و lockfile دارد؛ Frontend از npm و package-lock استفاده می‌کند. برای کاهش تعدد ابزارها، **pnpm workspace گزینه کاندید و ترجیحی اولیه** برای ریشه Monorepo است، اما هنوز تصمیم قطعی نیست. قبل از تثبیت باید:
1. نسخه Node مشترک و سازگار با هر دو برنامه تعیین شود.
2. وابستگی‌های Frontend به pnpm منتقل و lockfile ریشه تولید شود.
3. نصب frozen، Typecheck، Lint، Test و Build هر دو برنامه در ساختار آزمایشی اجرا شود.
4. سازگاری Vite/React/TypeScript و وابستگی‌های Refine/Ant Design در مسیر جدید بررسی شود.
5. مرز بسته‌های مشترک فقط بر اساس نیاز واقعی قراردادهای مشترک تعیین شود؛ انتقال زودهنگام منطق دامنه به `packages/shared` مجاز نیست.

ساختار پیشنهادی همچنان `apps/frontend`، `apps/backend`، `packages/*`، `docs/*` و `infra/*` است؛ این سند ایجاد Workspace یا انتقال کد را انجام نمی‌دهد.

## 7. موانع و اقدامات بعدی

| اولویت | اقدام | دلیل/معیار خروجی |
|---|---|---|
| P0 | دستیابی و ثبت متن کامل DDB-001 v1.3 و تصمیمات مصوب | مرجع دقیق تطبیق؛ خلاصه حافظه جایگزین سند مصوب نیست |
| P0 | تحلیل تطبیقی شش Migration با DDB-001 و DRها | تعیین موارد سازگار، ناسازگار و نیازمند اصلاح پیش از انتقال |
| P1 | ساخت Snapshot ترکیبی Frontend از سه شاخه | حفظ تغییرات PR #1 و #2 و حل تعارض‌ها با تست |
| P1 | اجرای مجدد CI برای Snapshot ترکیبی | شواهد Typecheck/Lint/Vitest/Build/Playwright |
| P1 | اعتبارسنجی lockfile و CI Backend | نصب frozen و اجرای واقعی تست‌ها و Migrationها |
| P1 | استخراج کامل قابلیت‌ها و گردش‌کارهای Taali | موجودی مستند با شناسه، شواهد و وضعیت مهاجرت |
| P2 | آزمایش pnpm workspace در شاخه مستقل مخزن مادر | اثبات نصب و Build هر دو برنامه قبل از انتقال واقعی |

## 8. محدودیت‌های اعمال‌شده

- هیچ PR ادغام یا بسته نشده است.
- هیچ مخزن مبدأ حذف یا Archive نشده است.
- هیچ مصوبه محصولی، P0 یا تصمیم معماری تغییر نکرده است.
- هیچ Migration روی پایگاه داده عملیاتی/مقصد اجرا نشده است.
- هیچ کد اجرایی در این مرحله به مخزن مادر منتقل نشده است.
