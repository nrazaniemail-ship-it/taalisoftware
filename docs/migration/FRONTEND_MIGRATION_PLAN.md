# برنامه انتقال Frontend به Monorepo

## مبنای ممیزی

شاخه‌ها و Commitهای بررسی‌شده:
- `develop`: `9e3f273d918ae06f023b11558ad3b9210f262e5f`
- `feature/ui-refinement-v0.2`: `441293083534f467129614f3be3cb1c357ba9d5d`
- `feature/organization-details-preview`: `1d9bf10eb9a2dee9261f4097b3e92e4881a7685c`

دو شاخه Feature مستقل‌اند و هر دو نسبت به develop تغییر دارند. مقایسه GitHub نشان می‌دهد UI Refinement حدود ۳۵ Commit و Organization Details حدود ۱۰ Commit جلوتر از develop است. این شاخه‌ها مبنای ترکیب هستند، نه انتخاب یکی به‌عنوان جانشین کامل دیگری.

## ساختار و فناوری واقعی

- Vite 7.x، React 19.x، TypeScript 5.9.x
- Refine Core 5.x و `@refinedev/antd` 6.x
- Ant Design 5.27.x و React Router 7.x
- npm و `package-lock.json`
- Vitest، Testing Library، jsdom و Playwright
- پیکربندی TypeScript project references، ESLint flat config و Vite/Vitest
- مسیرهای فعلی: Dashboard، Organizations و Projects
- داده‌های فعلی: Mock Data؛ API واقعی متصل نشده است.

## قواعد معماری حفظ‌شونده

1. Refine مرجع معماری منابع، Data Provider، Routing، Authentication و Access Control است.
2. Ant Design Pro مرجع الگوهای UI/UX است؛ قالب runtime آن کپی نمی‌شود.
3. Ant Design 5 انتخاب فعلی است؛ ارتقا به Ant Design 6 بدون سازگاری رسمی Refine انجام نمی‌شود.
4. همه اجزا باید با Vite/React/TypeScript و نسخه‌های واقعی سازگار باشند.
5. RTL و فارسی در سطح ریشه برنامه حفظ می‌شود.
6. مدل دامنه و UI نباید مصوبات DDB-001 را دور بزند؛ مفاهیم Model Version/Scoring Scheme Version و Assessment Case/Run جدا می‌مانند.
7. داده‌های Mock باید صریحاً Mock بمانند و با داده Production اشتباه نشوند.

## برنامه ساخت Snapshot ترکیبی

### مرحله FE-MIG-01 — تثبیت مبنا
- دریافت دوباره head SHA شاخه‌ها و PRها پیش از هر تغییر.
- حفظ سه منبع Git و PRهای باز.
- ایجاد شاخه مهاجرت در مخزن مادر از develop.
- ثبت manifest فایل‌ها و Commitهای مبنا.

### مرحله FE-MIG-02 — ادغام کنترل‌شده تغییرات
- انتقال ابتدا کد develop به `apps/frontend`.
- اعمال تغییرات UI Refinement و سپس Organization Details به‌صورت انتخابی و با بازبینی diff.
- عدم کپی کورکورانه lockfile و workflowهای قدیمی.
- حل تعارض App، Layout، Organization List، تست‌ها و visual-review.
- حفظ تست‌های هر دو شاخه و افزودن regression test در صورت نیاز.

### مرحله FE-MIG-03 — سازگارسازی Workspace
- تعیین نسخه Node مشترک؛ Node 22 در CI هر دو منبع انتخاب فعلی است.
- آزمایش pnpm 9.15.0 برای workspace ریشه.
- انتقال وابستگی‌ها و تولید lockfile ریشه؛ حذف package-lock فقط پس از اثبات نصب و CI.
- حفظ scriptهای build/typecheck/lint/test در سطح workspace.

### مرحله FE-MIG-04 — دروازه‌های اعتبارسنجی
- نصب frozen/immutable از ریشه.
- Typecheck، ESLint، Vitest و Production Build.
- اجرای Playwright و بازبینی ۲۰ ترکیب Responsive موجود در اسکریپت.
- بررسی مسیرهای Dashboard، Organizations، Projects و حالت‌های خالی/خطا.
- ثبت screenshot/artifact و گزارش CI.
- هیچ Merge به main یا PR مبدأ انجام نمی‌شود.

## خروجی مورد انتظار

PR مستقل مهاجرت Frontend به `taalisoftware` با تغییرات قابل بازبینی، گزارش منبع هر تغییر، نتایج CI و فهرست تعارض‌های حل‌شده. این سند به‌تنهایی انتقال کد را انجام نمی‌دهد.
