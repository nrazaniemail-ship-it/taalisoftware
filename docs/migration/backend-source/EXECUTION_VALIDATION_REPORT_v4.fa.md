# گزارش اعتبارسنجی اجرایی Taali Backend v4

**تاریخ بررسی:** 2026-12-16  
**مبنای بررسی:** `Taali_Backend_Stabilized_v3.zip`  
**وضعیت:** اعتبارسنجی اجرایی کامل نشده؛ بسته برای استقرار تأیید نمی‌شود.

## 1. بررسی ورودی و محیط

- آرشیو v3 با `unzip -t` بررسی شد و خطای ساختاری نداشت.
- SHA-256 ورودی: `c6b74d4d238153ed5b480a101ed6c6ce34cbfc46a42256f7ca659d06ed062360`
- Node.js: `v22.16.0`
- Corepack: `0.32.0`
- pnpm: نصب نیست.
- Docker، psql، pg_isready، ESLint و Vitest: در PATH موجود نیستند.
- متغیر `DATABASE_URL`: تنظیم نشده است.
- فایل `pnpm-lock.yaml`: وجود ندارد.

## 2. تلاش برای تثبیت وابستگی‌ها

فرمان اجراشده:

```bash
corepack pnpm install --no-frozen-lockfile
```

**خروجی:** کد خروج 1. Corepack برای دریافت `pnpm@9.15.0` به `https://registry.npmjs.org/pnpm/-/pnpm-9.15.0.tgz` متصل نشد؛ خطای DNS برابر `EAI_AGAIN registry.npmjs.org` دریافت شد.

بنابراین نصب وابستگی‌ها انجام نشد و Lockfile تولید نشد. هیچ Lockfile دستی یا ساختگی به بسته افزوده نشده است.

## 3. نتایج فرمان‌های واقعی

| بررسی | فرمان | کد خروج | نتیجه |
|---|---|---:|---|
| Typecheck API | `tsc --noEmit -p apps/api/tsconfig.json --pretty false` | 2 | مسدود؛ تعاریف `node` و `vitest/globals` نصب نیستند |
| Typecheck Config | `tsc --noEmit -p packages/config/tsconfig.json --pretty false` | 2 | مسدود؛ `zod` نصب نیست |
| Typecheck Database | `tsc --noEmit -p packages/database/tsconfig.json --pretty false` | 2 | مسدود؛ `pg`، `drizzle-orm` و Node types نصب نیستند |
| Lint | `eslint src --max-warnings=0` | 127 | اجرا نشد؛ ESLint موجود نیست |
| Unit Test | `vitest run` | 127 | اجرا نشد؛ Vitest موجود نیست |
| Integration precheck | بررسی `DATABASE_URL` | 1 | متوقف؛ `DATABASE_URL` تنظیم نشده است |
| Build API | `tsc -p apps/api/tsconfig.build.json --pretty false` | 2 | مسدود؛ Node types نصب نیستند |
| Build Config | `tsc -p packages/config/tsconfig.json --pretty false` | 2 | مسدود؛ Zod نصب نیست |
| Build Contracts | `tsc -p packages/contracts/tsconfig.json --pretty false` | 0 | موفق برای پکیج مستقل Contracts |
| Build Database | `tsc -p packages/database/tsconfig.json --pretty false` | 2 | مسدود؛ وابستگی‌های دیتابیس و Node types نصب نیستند |
| Docker Compose | `docker compose config` | 127 | اجرا نشد؛ Docker موجود نیست |
| PostgreSQL tools | بررسی `psql` و `pg_isready` | 1 | ابزارها موجود نیستند |
| Keycloak container | بررسی Docker | 1 | Docker موجود نیست؛ آزمون انجام نشد |

خروجی خام فرمان‌ها در `docs/validation-logs/` نگهداری شده است.

## 4. تفسیر صحیح نتایج

- تنها Build پکیج Contracts با TypeScript سراسری، بدون وابستگی خارجی، با کد خروج صفر پایان یافت.
- خطاهای Typecheck و Build سایر پکیج‌ها ناشی از نبود وابستگی‌ها و تعاریف نوع در محیط هستند؛ این نتایج نه تأیید صحت کامل کد هستند و نه اثبات وجود خطای منطقی در سورس.
- Lint و Unit Test اجرا نشدند.
- Integration Test، PostgreSQL، Migration، Docker Compose و Keycloak/OIDC اجرا نشدند.
- در نتیجه هیچ ادعایی درباره موفقیت تست‌های فوق یا آمادگی Production مطرح نمی‌شود.

## 5. تغییرات سورس و محدودیت نسخه

در این مرحله به دلیل عدم امکان نصب وابستگی‌ها، تغییر سورس مبتنی بر حدس اعمال نشد. نسخه v4 یک بسته گزارش‌محور است که ورودی v3 را همراه با گزارش و لاگ‌های واقعی این تلاش نگهداری می‌کند؛ بنابراین نباید آن را ارتقای کد یا نسخه تأییدشده اجرایی تلقی کرد.

## 6. گام لازم برای ادامه

در یک runner دارای دسترسی به npm registry و Docker:

1. نصب pnpm دقیقاً با نسخه `9.15.0`.
2. اجرای `pnpm install` و ثبت `pnpm-lock.yaml` واقعی در مخزن.
3. پس از تثبیت Lockfile، تغییر CI به `pnpm install --frozen-lockfile`.
4. اجرای Typecheck، Lint، Unit Test و Build.
5. بالا آوردن PostgreSQL و Keycloak، اجرای Migration و آزمون واقعی OIDC با توکن صادرشده از realm توسعه.
6. ثبت خروجی و کد خروج تمام فرمان‌ها و اصلاح خطاهای واقعی.

**حکم نهایی:** Taali Backend v3 در این محیط از نظر اجرایی تأیید نشد؛ نسخه v4 صرفاً گزارش مستند تلاش اعتبارسنجی و محدودیت‌های محیط است.
