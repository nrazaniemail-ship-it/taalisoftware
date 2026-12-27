# معماری فرانت‌اند و قرارداد مهندسی (ارتقای تدریجی)

مرجع: «قرارداد مهندسی taalisoftware-enterprise-architecture» (متن instruction پروژه). این سند فقط قواعد را در وضعیت فعلی مخزن ثبت می‌کند؛ هیچ تصمیم مصوب، فرمول امتیاز، گردش‌کار یا مجوزی تغییر نکرده است.

## وضعیت فعلی (`apps/frontend/src`)
- `pages/`، `components/`، `lib/` (داده، دامنه، `demoApi`، ماژول‌های legacy)، `portal/`، `styles/`.
- همه فراخوانی‌های داده از `apiRequest` عبور می‌کنند؛ حالت نمونه از `lib/demoApi.ts` پاسخ می‌دهد.

## قواعد مرزی که با آزمون خودکار نگهداری می‌شوند (`src/architecture.test.ts`)
1. `lib/` به `pages/`، `components/`، `portal/`، `auth/` وابسته نیست (استثنای ثبت‌شده: `lib/report/svg.ts`).
2. در `pages/` و `components/` فراخوانی مستقیم `fetch` نیست.
3. UI مستقیم `demoApi` را import نمی‌کند.

## بدهی‌های شناخته‌شده و گام‌های بعدی (افزایشی، بدون بازنویسی)
- انتقال `ResultChart` به لایه design-system و حذف استثنای بند ۱.
- مهاجرت تدریجی `pages/*` به `modules/<حوزه>/` فقط هنگام دست‌زدن به همان حوزه.
- توکن‌های طراحی متمرکز (رنگ/فاصله/وضعیت) روی Ant Design.
- ابزارهای سرور/ورود طبق `IDENTITY_AND_DIRECTORY_DESIGN.md` پس از رفع توقف موضوع سرور.
