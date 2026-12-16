# ارزیابی انتقال Backend به Monorepo

## مبنای بررسی

منبع: `nrazaniemail-ship-it/taali-backend`، شاخه `main`، 87 فایل در درخت بازبینی‌شده.

## ساختار واقعی

- `apps/api`: NestJS و Fastify؛ Health، Identity/OIDC، Tenant Context/Guard و Permission Guard.
- `packages/config`: پیکربندی مشترک.
- `packages/contracts`: قراردادهای مشترک.
- `packages/database`: Drizzle، PostgreSQL schema، migration runner و شش SQL Migration.
- `infra/keycloak`: Realm پیکربندی‌شده برای Keycloak.
- `docker-compose.yml`: زیرساخت محلی PostgreSQL و Keycloak.
- Workspace: pnpm 9.15.0 و `pnpm-workspace.yaml`.

## CI و وضعیت اعتبارسنجی

Workflow، Node 22 و pnpm 9.15.0 را نصب می‌کند؛ lockfile را الزام می‌کند؛ سپس install frozen، Typecheck، Lint، Unit Test، PostgreSQL/Keycloak startup، Migration، DB check، Integration Test و Build را اجرا می‌کند.

با وجود وجود `pnpm-lock.yaml` در درخت مخزن، سند `IMPLEMENTATION_STATUS.fa.md` در نسخه بررسی‌شده ادعا می‌کند lockfile تولید نشده است. این ناسازگاری باید با اجرای واقعی `pnpm install --frozen-lockfile` و بررسی وضعیت CI رفع شود.

گزارش وضعیت Backend صریحاً می‌گوید Typecheck، Lint، Unit/Integration Test، Build، اجرای SQL Migration، Compose startup و Keycloak E2E به‌عنوان موفق تأیید نشده‌اند. بنابراین Starter آماده Production تلقی نمی‌شود.

## ریسک مهم مدل داده

موجودی Migrationها شامل ساختارهای قدیمی/اولیه‌ای مانند `criteria`، `subcriteria`، `guidance_points`، `scoring_schemes`، `scoring_bands`، `statements`، `statement_versions`، `assessments`، `assessment_scores`، `consensus_sessions` و `assessment_calculations` است.

این مدل بدون تطبیق با تصمیمات مصوب DDB-001 قابل انتقال نیست. موارد کنترل اجباری:
- Canonical Model Node و جداول تخصصی؛
- امکان قرارگیری Criterion زیر Root یا Block؛
- چند Scoring Scheme Version مستقل برای هر Model Version؛
- Statement Version مشترک با ارزیابی چندمدلی؛
- تفکیک Assessment Case از Assessment Run؛
- تفکیک Run Type از Run Relationship.

تا زمانی که متن کامل DDB-001 بازیابی نشده، انتقال Migrationها به برنامه مقصد متوقف می‌ماند. این توقف مانع انتقال کد زیرساختی مستقل از مدل دامنه نیست، مشروط به اجرای تست‌ها و بررسی وابستگی‌ها.

## برنامه انتقال پیشنهادی

1. انتقال ساختار Backend به `apps/backend` با حفظ تاریخچه/منشأ فایل‌ها.
2. حفظ مرزهای package داخلی در workspace و نام‌گذاری بسته‌ها.
3. بررسی هم‌پوشانی package scripts و نسخه TypeScript با Frontend.
4. تثبیت env schema، secret handling و Compose در `infra`.
5. اجرای CI مستقل Backend در Monorepo.
6. انتقال API/Identity/Tenant/RBAC پس از تثبیت build و تست.
7. انتقال Schema و Migration فقط پس از تطبیق رسمی با DDB-001 و تصویب برنامه Migration.
8. تست OIDC، tenant isolation، RBAC، DB migration و API integration در CI.

## تفکیک مجاز و غیرمجاز در مرحله فعلی

- مجاز پس از اعتبارسنجی: زیرساخت build، health، OIDC، tenant context، permission guard، config و تست‌های متناظر.
- مشروط: contracts و API domain modules.
- متوقف تا تطبیق DDB-001: Schema و شش Migration مدل دامنه/ارزیابی.
- ممنوع: اعمال Migrationهای فعلی روی دیتابیس Production یا فرض سازگاری آن‌ها با مصوبات جدید.
