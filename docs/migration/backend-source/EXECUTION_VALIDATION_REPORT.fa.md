# گزارش مرحله اعتبارسنجی اجرایی Backend سامانه تعالی

**نسخه:** Taali Backend Stabilized v3  
**تاریخ بررسی:** 2026-12-16  
**مبنای بررسی:** آرشیو `Taali_Backend_Stabilized_v2.zip` موجود در محیط کار  
**حکم:** بازبینی و اصلاحات ایستا انجام شد؛ اعتبارسنجی اجرایی کامل به دلیل نبود دسترسی به registry و نبود Docker/PostgreSQL ممکن نشد.

## ۱. بازبینی نسخه v2

- آرشیو v2 در مسیر کاری موجود بود و SHA-256 آن پیش از تغییرات `f19435ae6d0a4a1161912d7cfa4fd7fbc256496357ce0c0787732d6f2a651738` بود.
- سورس استخراج‌شده شامل API مبتنی بر NestJS/Fastify، workspaceهای config/contracts/database، شش SQL migration، پیکربندی Compose، realm توسعه Keycloak و CI بود.
- فایل `pnpm-lock.yaml` در بسته وجود ندارد؛ بنابراین dependency graph هنوز lock و reproducible نشده است.

## ۲. اصلاحات انجام‌شده در v3

1. **سازگاری Helmet و Fastify:** نسخه `@fastify/helmet` از خط 12 به `^11.1.1` تغییر کرد تا با Fastify 4 مورد استفاده در NestJS 10 سازگار باشد.
2. **مسیر اجرای پکیج‌های workspace:** `main` و `types` در سه پکیج داخلی از `src` به خروجی `dist` تغییر کرد؛ در غیر این صورت Node در اجرای production ممکن بود فایل TypeScript داخل `src` را به‌عنوان entry point بارگذاری کند.
3. **ترتیب typecheck:** فرمان ریشه `typecheck` ابتدا workspace build را اجرا می‌کند تا declarationهای پکیج‌های داخلی پیش از typecheck برنامه API تولید شوند.
4. **تست RBAC معنادارتر:** منطق تعیین permissionهای مفقود به تابع خالص `missingPermissions` منتقل و برای حالت مجوز کامل، ناقص و خالی تست نوشته شد. این تست، تست کامل دیتابیسی/HTTP guard نیست.
5. **تفکیک تست یکپارچگی:** تست‌های عادی پکیج database تست PostgreSQL integration را اجرا نمی‌کنند؛ فرمان `test:integration` در صورت نبود `DATABASE_URL` با خطا متوقف می‌شود تا skip شدن ناخواسته به‌جای اجرای واقعی تلقی نشود.
6. **تقویت CI برای PostgreSQL:** سرویس PostgreSQL 16 با health check به workflow افزوده شد. CI ابتدا Migration و `db:check` را اجرا می‌کند، سپس تست‌ها و تست integration را اجرا می‌کند.

## ۳. بررسی‌ها و فرمان‌های واقعاً اجراشده

| بررسی | نتیجه واقعی | جزئیات |
|---|---|---|
| وجود و SHA-256 آرشیو v2 | موفق | فایل و checksum ثبت شد. |
| Node و npm | موجود | Node `v22.16.0` و npm `10.9.2` |
| pnpm | ناموجود | `pnpm` در PATH نصب نیست. |
| Corepack برای pnpm | ناموفق | دریافت از `registry.npmjs.org` با `EAI_AGAIN` شکست خورد. |
| Docker / docker compose | ناموجود | Docker CLI در محیط نصب نیست. |
| PostgreSQL client | ناموجود | `psql` در محیط نصب نیست. |
| TypeScript API | ناموفق/مسدود | `tsc` اجرا شد اما به علت نبود `@types/node` و `vitest/globals` متوقف شد. |
| TypeScript config | ناموفق/مسدود | وابستگی `zod` نصب نیست؛ خطای resolve ماژول رخ داد. |
| TypeScript database | ناموفق/مسدود | وابستگی‌های `pg`، `drizzle-orm` و Node typings نصب نیستند؛ بررسی کامل سورس انجام نشد. |
| JSON parsing | موفق | تمام فایل‌های JSON موجود parse شدند؛ از جمله realm Keycloak. |
| YAML parsing | موفق | `docker-compose.yml`، workflow CI و `pnpm-workspace.yaml` با PyYAML parse شدند؛ این جایگزین `docker compose config` نیست. |
| مرز تراکنش Migrationها | موفق ایستا | هر شش فایل با `BEGIN;` شروع و با `COMMIT;` تمام می‌شوند. |

## ۴. مواردی که اجرا نشدند

| آزمون | وضعیت | دلیل |
|---|---|---|
| تولید `pnpm-lock.yaml` | اجرا نشد | registry از محیط قابل دسترسی نبود؛ lockfile ساختگی تولید نشد. |
| نصب کامل وابستگی‌ها | اجرا نشد | pnpm در دسترس نبود و Corepack به registry دسترسی نداشت. |
| Typecheck کامل | اجرا نشد | وابستگی‌های type و runtime نصب نبودند. خطاهای مشاهده‌شده را نمی‌توان به‌عنوان خطای قطعی سورس تفسیر کرد. |
| ESLint | اجرا نشد | ESLint و وابستگی‌های workspace نصب نبودند. |
| Vitest unit tests | اجرا نشد | Vitest نصب نبود. |
| Vitest integration tests | اجرا نشد | PostgreSQL در دسترس نبود و `DATABASE_URL` عملیاتی فراهم نبود. |
| Build کامل | اجرا نشد | وابستگی‌ها نصب نبودند. |
| اجرای Migrationها | اجرا نشد | PostgreSQL server در دسترس نبود. |
| `docker compose config` و startup | اجرا نشد | Docker CLI در دسترس نبود. Parse ایستای YAML صرفاً انجام شد. |
| ورود Keycloak و صدور/اعتبارسنجی token | اجرا نشد | Keycloak اجرا نشد؛ فقط JSON realm بررسی شد. |

## ۵. نکات باز و ریسک‌ها

- **Lockfile همچنان مسدودکننده است.** برای تضمین نصب تکرارپذیر باید `pnpm-lock.yaml` با pnpm 9.15.0 و دسترسی واقعی به registry تولید و commit شود. تا آن زمان نصب CI با `--no-frozen-lockfile` قطعی و reproducible نیست.
- نسخه `@fastify/helmet` با توجه به Fastify 4 اصلاح شده، اما نصب واقعی و سازگاری runtime تأیید نشده است.
- اصلاح entry point پکیج‌ها به `dist` نیازمند اجرای workspace build از ترتیب وابستگی‌هاست؛ این رفتار در این محیط اجرا نشده است.
- CI اکنون PostgreSQL را برای Migration و integration test آماده می‌کند، اما اجرای workflow در GitHub Actions هنوز مشاهده نشده است.
- تست فعلی PostgreSQL checksum و وجود جداول کلیدی را بررسی می‌کند؛ آزمون end-to-end برای tenant isolation، RBAC دیتابیسی، token audience و جریان login Keycloak هنوز لازم است.
- شش Migration همچنان baseline مستقل هستند. روی دیتابیس عملیاتی یا دیتابیسی که migrationهای قبلی دارد، بدون طرح انتقال و تطبیق داده اجرا نشوند.
- Compose و realm فقط از نظر ساختار فایل بررسی شده‌اند؛ صحت رفتار containerها، health و ارتباط سرویس‌ها اثبات نشده است.

## ۶. گام‌های لازم در محیط دارای دسترسی

پس از فراهم شدن registry و Docker:

```bash
corepack prepare pnpm@9.15.0 --activate
pnpm install
# فایل pnpm-lock.yaml تولیدشده را commit کنید و CI را به --frozen-lockfile تغییر دهید.
pnpm typecheck
pnpm lint
pnpm test

docker compose up -d postgres
pnpm db:migrate
pnpm db:check
DATABASE_URL="$DATABASE_URL" pnpm --filter @taali/database test:integration
pnpm build

docker compose up -d keycloak
# سپس آزمون واقعی OIDC و API با توکن صادرشده از realm انجام شود.
```

فرمان‌های بالا برنامه اجرای بعدی هستند و در این محیط اجرا نشده‌اند.

## ۷. نتیجه نهایی

v3 شامل اصلاحات سورس و CI بر اساس یافته‌های بازبینی است، اما **نسخه تأییدشده اجرایی نیست**. Typecheck، lint، unit test، integration test، build، اجرای Migration، Docker Compose و Keycloak end-to-end هنوز نتیجه موفق واقعی ندارند. برای اعلام آمادگی فنی، ابتدا باید lockfile تولید شود و تمام مراحل در محیط دارای registry و PostgreSQL/Docker سبز شوند.
