# معماری فرانت‌اند و قرارداد مهندسی (ارتقای تدریجی)

مرجع: «قرارداد مهندسی taalisoftware-enterprise-architecture» (متن instruction پروژه). این سند فقط قواعد را در وضعیت فعلی مخزن ثبت می‌کند؛ هیچ تصمیم مصوب، فرمول امتیاز، گردش‌کار یا مجوزی تغییر نکرده است.

## وضعیت فعلی (`apps/frontend/src`)
- `design-system/` (کامپوننت‌های عمومی مثل `ResultChart`)، `pages/`، `components/`، `lib/` (داده، دامنه، `demoApi`، ماژول‌های legacy)، `portal/`، `styles/`.
- همه فراخوانی‌های داده از `apiRequest` عبور می‌کنند؛ حالت نمونه از `lib/demoApi.ts` پاسخ می‌دهد.

## قواعد مرزی که با آزمون خودکار نگهداری می‌شوند (`src/architecture.test.ts`)
1. `lib/` به `pages/`، `components/`، `portal/`، `auth/` وابسته نیست.
2. در `pages/` و `components/` فراخوانی مستقیم `fetch` نیست.
3. UI مستقیم `demoApi` را import نمی‌کند.

## بدهی‌های شناخته‌شده و گام‌های بعدی (افزایشی، بدون بازنویسی)
- مهاجرت تدریجی `pages/*` به `modules/<حوزه>/` فقط هنگام دست‌زدن به همان حوزه.
- توکن‌های طراحی متمرکز (رنگ/فاصله/وضعیت) روی Ant Design.
- ابزارهای سرور/ورود طبق `IDENTITY_AND_DIRECTORY_DESIGN.md` پس از رفع توقف موضوع سرور.

## ماژول‌های حوزه (`src/modules/`)
- `modules/organizations/` — نخستین ماژول: `service.ts` (انتقال API: list/create/update/remove) و `index.ts` (API عمومی). صفحه‌های سازمان‌ها فقط از این سرویس استفاده می‌کنند.
- الگو برای حوزه‌های بعدی (projects، declarations، …): فایل‌ها جابه‌جا نمی‌شوند؛ ابتدا سرویس حوزه ساخته و صفحه به آن وصل می‌شود.
- `modules/projects/` — دومین ماژول: فهرست، جزئیات، ایجاد، تغییر عنوان، لغو، گام‌ها، نتیجه و گزارش ارزیابان. فراخوانی‌های ارزیابی (`LeadEvaluation`، `MyEvaluation`، `AssessorEvaluation`، `ProjectReports`) هم از همین سرویس رد می‌شوند و آزمون معماری مستقیم‌زدن را ممنوع می‌کند.
- `modules/directory/` (دایرکتوری و پروفایل‌ها) و `modules/submissions/` (اسناد دریافتی) — سرویس‌های سوم و چهارم؛ آزمون معماری فراخوانی مستقیم هر چهار حوزه را از `pages/` و `components/` ممنوع می‌کند.
- `modules/club/` (درگاه سازمان)، `modules/identity/` (ورود مرکز، سازمان‌ها، تغییر رمز) و `modules/permissions/` (ماتریس دسترسی). اکنون در `pages/` و `components/` هیچ مسیر literal‌ی با `/center`، `/org` یا `/organizations` به `apiRequest` داده نمی‌شود (آزمون معماری). تب‌های نمونه‌کار فقط یک adapter عمومی (`path` پویا) به `apiRequest` می‌دهند و مجاز می‌مانند.

## پایداری
- `components/common/ErrorBoundary.tsx` در `main.tsx` دور `App` قرار دارد: خطای رندر به‌جای صفحهٔ سفید، صفحهٔ بازیابی فارسی («تلاش دوباره» / «بازگشت به صفحهٔ اصلی») نشان می‌دهد. در لاگ فقط پیام و component stack ثبت می‌شود، نه داده‌ی کاربر.
- حفاظت ثبت دوباره: دکمه‌های ورود مرکز `loading` دارند؛ فرم‌های `pages/org/*` عملیات همگام روی localStorage هستند و ثبت دوباره‌ی واقعی ندارند.
