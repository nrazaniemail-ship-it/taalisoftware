# وضعیت پیاده‌سازی Backend سامانه تعالی — v3

## دامنه
این بسته اسکلت Modular Monolith و اصلاحات فنی/پیکربندی را ارائه می‌کند؛ Production-ready یا تأییدشده اجرایی نیست.

## تغییرات v3 نسبت به v2
- اصلاح نسخه `@fastify/helmet` برای سازگاری با Fastify 4.
- تغییر entry point پکیج‌های داخلی به `dist` و تولید declaration پیش از typecheck.
- انتقال تصمیم‌گیری permissionهای مفقود به تابع مستقل و افزودن تست واحد واقعی‌تر برای این منطق.
- تفکیک تست integration از unit tests و الزام `DATABASE_URL` در فرمان integration.
- افزودن PostgreSQL 16 به CI و اجرای migration، db check و integration test در workflow.

## اعتبارسنجی محیط فعلی
- Node `v22.16.0` و npm `10.9.2` موجود است.
- pnpm نصب نیست؛ Corepack به علت خطای DNS `EAI_AGAIN` نتوانست آن را از npm registry دریافت کند.
- Docker، Docker Compose و PostgreSQL server/client در محیط موجود نیستند.
- JSON و YAML از نظر syntax parse شدند؛ شش Migration از نظر نام و مرزهای BEGIN/COMMIT بررسی ایستا شدند.
- اجرای مستقیم tsc به علت نبود وابستگی‌ها متوقف شد: API فاقد Node/Vitest typings، config فاقد zod و database فاقد pg/drizzle-orm/Node typings است.
- ESLint، Vitest، Build، اجرای SQL Migration، Compose startup و Keycloak end-to-end اجرا نشدند.

## موارد باز
1. `pnpm-lock.yaml` هنوز تولید نشده است؛ نصب تکرارپذیر dependency tree تأیید نشده است.
2. اجرای کامل Typecheck، Lint، Unit Test و Build باید پس از نصب وابستگی‌ها انجام شود.
3. Migrationها روی PostgreSQL واقعی اجرا نشده‌اند.
4. آزمون یکپارچگی PostgreSQL، Keycloak OIDC، tenant isolation و RBAC کامل نشده است.
5. Compose فقط YAML-parse شده و container startup تأیید نشده است.
6. baseline شش Migration مستقل است و بدون برنامه انتقال نباید روی دیتابیس قبلی/عملیاتی اجرا شود.

## حکم آمادگی
**وضعیت: نیازمند اعتبارسنجی اجرایی.** هیچ‌یک از Typecheck، Lint، Unit Test، Integration Test، Build، Migration، Compose startup یا Keycloak end-to-end به‌عنوان موفق اعلام نمی‌شود.
