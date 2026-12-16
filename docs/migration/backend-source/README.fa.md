# اسکلت اجرایی Backend سامانه تعالی — نسخه ۱.۰

این بسته یک **Starter قابل توسعه** برای Backend مستقل سامانه تعالی است:
- pnpm workspace monorepo
- NestJS 10 + Fastify
- TypeScript strict
- PostgreSQL 15+
- Drizzle ORM برای query و schema mapping
- OIDC/JWT با اعتبارسنجی امضا از طریق JWKS
- Tenant Context و کنترل عضویت سازمان
- RBAC مبتنی بر permission code
- Docker Compose، تست پایه و GitHub Actions CI

> وضعیت: فایل‌های پروژه تولید شده‌اند؛ اجرای نصب، build، تست، اتصال واقعی به Identity Provider و اجرای Migrationها در این محیط انجام نشده است. بنابراین این بسته را «اسکلت آماده توسعه» بدانید، نه سامانه Production تأییدشده.

## ۱. پیش‌نیازها
- Node.js 20+
- pnpm 9+
- Docker و Docker Compose
- PostgreSQL 15+ (در Compose تعبیه شده)

## ۲. شروع سریع
```bash
corepack enable
corepack prepare pnpm@9.15.0 --activate
pnpm install --frozen-lockfile
cp apps/api/.env.example apps/api/.env
docker compose up -d --wait postgres keycloak
pnpm db:migrate
pnpm --filter @taali/api dev
```
API در `http://localhost:3000/api/v1` و مستند سلامت در `/api/v1/health` در دسترس خواهد بود.

Keycloak در `http://localhost:8080` اجرا می‌شود. Realm آزمایشی `taali`، client عمومی `taali-web` برای SPA، resource client با شناسه `taali-api` و client ماشین‌به‌ماشین `taali-ci` برای آزمون OIDC در فایل `infra/keycloak/taali-realm.json` تعریف شده‌اند. secret مربوط به `taali-ci` فقط برای محیط CI/local و غیرProduction است. secret نمونه `taali-ci` صرفاً برای آزمون محلی/CI است و نباید در محیط واقعی استفاده شود.

## ۳. ساختار
```text
apps/api/                 NestJS + Fastify API
packages/config/          بارگذاری و اعتبارسنجی پیکربندی
packages/database/        Drizzle client، schema و migration runner
packages/contracts/       قراردادهای مشترک API
infra/keycloak/           Realm نمونه OIDC
tests/                    راهنمای تست یکپارچه
.github/workflows/ci.yml  CI
```

## ۴. سازگاری با طرح PostgreSQL قبلی
این Starter به‌صورت پیش‌فرض با **Baseline بازنگری‌شده `Taali_DB_Design_v2`** هماهنگ شده است:
- هر شش Migration نسخه v2 در `packages/database/migrations/` قرار گرفته‌اند.
- schema مقصد `taali` است.
- مدل‌های Drizzle در `packages/database/src/schema.ts` نگاشت حداقلی جداول `organizations`, `users`, `organization_memberships`, `roles`, `permissions`, `membership_roles` و `role_permissions` را ارائه می‌کنند.
- `schema_migrations` که در SQL baseline وجود دارد، توسط SQLهای قبلی مدیریت می‌شود؛ runner این Starter از جدول مستقل `drizzle.__drizzle_migrations` استفاده می‌کند و Migrationهای SQL baseline را از طریق `db:migrate` به ترتیب اجرا می‌کند.

**مهم:** فایل‌های v2 یک Baseline مستقل‌اند. آن‌ها را روی دیتابیسی که Migrationهای قبلی v1 یا داده عملیاتی دارد اجرا نکنید. برای دیتابیس موجود، ابتدا تطبیق schema و برنامه مهاجرت داده لازم است. بسته قدیمی v1 و Baseline v2 را با هم اجرا نکنید. این بسته عمداً فقط v2 را در مسیر پیش‌فرض قرار داده است.

### اجرای دستی Baseline
```bash
pnpm db:migrate
```
runner قبل از اجرا وجود schema/tableهای پایه را بررسی می‌کند و اجرای تکراری هر فایل را در جدول `taali.backend_migration_history` ثبت می‌کند. در صورت شکست یک فایل، اجرای فرایند متوقف می‌شود. چون SQLهای baseline خودشان transaction دارند، runner هر فایل را به‌صورت جداگانه ارسال می‌کند.

## ۵. امنیت و Tenant Isolation
- توکن OIDC با `issuer`, `audience` و امضای JWKS اعتبارسنجی می‌شود.
- `sub` توکن به `users.external_subject` نگاشت می‌شود.
- `X-Organization-Id` فقط درخواست tenant را مشخص می‌کند؛ به‌تنهایی مجوز نیست.
- Tenant Guard عضویت فعال کاربر در سازمان انتخاب‌شده را از PostgreSQL بررسی می‌کند.
- RBAC permission را از نقش‌های عضویت سازمان می‌خواند.
- هیچ‌یک از شناسه‌های tenant ارسالی کاربر بدون بررسی عضویت پذیرفته نمی‌شود.
- RLS در این Starter فعال نشده است؛ کنترل tenant در لایه API انجام می‌شود و باید با FKهای مرکب دیتابیس تکمیل شود.
- عملیات داده‌ای آینده باید `organization_id` را در تمام queryهای tenant-scoped لحاظ کند.

### محدودیت هویت
این پیاده‌سازی برای هر درخواست یک کاربر موجود با `external_subject` متناظر می‌خواهد. provisioning، دعوت کاربر، همگام‌سازی profile، logout سراسری، refresh-token و مدیریت session در این نسخه پیاده نشده‌اند. برای تست، کاربر و عضویت باید در دیتابیس seed شوند.

## ۶. فرمان‌ها
```bash
pnpm dev                 # اجرای API
pnpm build               # build همه workspaceها
pnpm lint                # ESLint
pnpm test                # Vitest
pnpm typecheck           # بررسی TypeScript
pnpm db:migrate          # اجرای SQL baseline v2
pnpm db:check            # اتصال و بررسی schema
```

## ۷. API نمونه
- `GET /api/v1/health` — عمومی
- `GET /api/v1/me` — نیازمند Bearer token
- `GET /api/v1/tenant/context` — نیازمند توکن، `X-Organization-Id`، عضویت فعال و مجوز `organization.read`

نمونه:
```http
GET /api/v1/tenant/context
Authorization: Bearer <OIDC_ACCESS_TOKEN>
X-Organization-Id: <organization-uuid>
```

## ۸. تست و CI
- تست‌های واحد با `pnpm test` اجرا می‌شوند.
- تست PostgreSQL با `pnpm --filter @taali/database test:integration` و پس از اجرای Migrationها اجرا می‌شود.
- آزمون OIDC واقعی با `pnpm --filter @taali/api test:oidc` و متغیرهای محیطی مخصوص Keycloak اجرا می‌شود.
- گردش‌کار `.github/workflows/ci.yml` پس از نصب frozen، Typecheck، Lint، Unit Test، راه‌اندازی PostgreSQL و Keycloak، اجرای Migration، بررسی schema، Integration Test و Build را اجرا می‌کند.
- چون Lockfile در این بسته قابل تولید نبود، ابتدا از GitHub Actions بخش Actions → `bootstrap-pnpm-lockfile` → Run workflow استفاده کنید. این گردش‌کار Lockfile را با pnpm 9.15.0 تولید و نصب frozen را بررسی می‌کند، سپس Pull Request ایجاد می‌کند. پس از بازبینی و ادغام آن، CI اصلی به `pnpm install --frozen-lockfile` مقید خواهد بود.
- نتیجه اجرای GitHub Actions تا زمان اجرای workflow در مخزن واقعی تأییدشده محسوب نمی‌شود.

## ۹. پیش از Production الزامی است
1. تولید و ادغام `pnpm-lock.yaml` از طریق workflow دستی `bootstrap-pnpm-lockfile`؛ سپس اجرای `pnpm install --frozen-lockfile`, `pnpm build`, `pnpm test` و `pnpm db:migrate` در CI واقعی.
2. بازبینی OIDC issuer/audience/claim mapping با Identity Provider منتخب.
3. تکمیل provisioning کاربر، مدیریت نقش‌ها و جریان بازیابی/غیرفعال‌سازی حساب.
4. تکمیل ماتریس RBAC و scopeهای پروژه/معیار؛ نقش به‌تنهایی کافی نیست.
5. افزودن RLS با نقش DB غیرمالک، connection pooling سازگار و آزمون نشت tenant.
6. افزودن rate limit، CORS allowlist، Helmet، سیاست CSRF در صورت استفاده از cookie، و مدیریت secret.
7. افزودن OpenAPI کامل، validation DTO، pagination/filter allowlist و idempotency برای commandهای حساس.
8. افزودن audit trail خودکار، outbox، storage امن فایل، اسکن بدافزار و محدودیت حجم.
9. افزودن تست‌های integration/e2e، بار، backup/restore، observability و disaster recovery.
10. بررسی حقوق دسترسی، نگهداری داده، ثبت رویداد و الزامات قانونی سازمان‌ها.

## ۱۰. تصمیم معماری
نسخه اول **Modular Monolith** است؛ microservice در این مرحله توجیه ندارد. منطق تخصصی تعالی و موتور امتیازدهی باید در package مستقل domain پیاده شود و به NestJS/Drizzle وابسته نباشد. این Starter عمداً دامنه ارزیابی و امتیازدهی را هنوز پیاده نمی‌کند.


## گزارش بازبینی CI نسخه v6

گزارش وضعیت شواهد و روش دریافت لاگ‌های واقعی GitHub Actions در `docs/EXECUTION_VALIDATION_REPORT_v6.fa.md` و `docs/CI_PIPELINE.fa.md` قرار دارد.

- گزارش بازبینی و تثبیت v7: `docs/EXECUTION_VALIDATION_REPORT_v7.fa.md`
