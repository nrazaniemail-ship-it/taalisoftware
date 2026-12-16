# گزارش فنی بازبینی و تثبیت Backend سامانه تعالی

**نسخه خروجی:** Taali Backend Stabilized v2  
**مبنای بررسی:** `Taali_Backend_Starter_v1.zip` بارگذاری‌شده در این گفت‌وگو  
**نتیجه کلی:** اصلاحات سورس و پیکربندی انجام شد؛ تأیید اجرایی کامل به علت نبود دسترسی شبکه/وابستگی‌ها و نبود Docker/PostgreSQL ممکن نشد.

## ۱. یافته‌های مهم در نسخه پایه

1. **اشکال قطعی در استخراج نسخه Migration:** عبارت Regex در `migrate.ts` به‌اشتباه escape شده بود و نام فایل SQL را به‌درستی به نسخه تبدیل نمی‌کرد.
2. **رقابت در اجرای هم‌زمان Migrationها:** Runner قفل بین‌پردازه‌ای نداشت؛ دو نمونه API/Runner می‌توانستند یک Migration را هم‌زمان اجرا کنند.
3. **غیراتمیک بودن ثبت Migration:** اجرای SQL و ثبت checksum در دو تراکنش جدا انجام می‌شد؛ توقف فرایند بین این دو مرحله می‌توانست باعث اجرای مجدد Migration نیمه‌ثبت‌شده شود.
4. **مسیر وابسته به working directory:** مسیر Migration بر اساس `process.cwd()` ساخته شده بود و با اجرای pnpm از داخل workspace package قابل اتکا نبود.
5. **اعتبارسنجی ناقص تنظیمات:** Zod در package config وجود داشت، اما هنگام Bootstrap برنامه اجرا نمی‌شد.
6. **پیشوند مسیر API:** مقدار پیش‌فرض با `/` آغاز می‌شد؛ مقدار prefix در Nest بهتر است بدون slash ابتدایی تنظیم شود.
7. **وابستگی مستقیم Fastify:** کد API از Fastify استفاده می‌کرد، اما وابستگی مستقیم آن در package manifest تعریف نشده بود.
8. **چرخه عمر Pool:** Pool پایگاه داده در زمان shutdown برنامه بسته نمی‌شد.
9. **بررسی سلامت دیتابیس ناکافی:** فرمان `db:check` فقط وجود schema را بررسی می‌کرد.
10. **پیکربندی Keycloak:** کلاینت نمونه هم‌زمان نقش SPA و API را داشت و الگوی مناسبی برای نگهداری secret در مرورگر نبود.
11. **CI و lockfile:** CI از cache مربوط به pnpm استفاده می‌کرد، اما `pnpm-lock.yaml` در ورودی وجود نداشت.
12. **تست‌های RBAC:** تست قبلی فقط قالب یک permission string را بررسی می‌کرد و رفتار واقعی guard را نمی‌آزمود.

## ۲. تغییرات اعمال‌شده

### API و تنظیمات
- فعال‌سازی `parseEnvironment` در `ConfigModule.forRoot` برای اعتبارسنجی متغیرهای ضروری.
- حفظ تنظیمات اضافی محیط مانند `API_PREFIX` با Zod passthrough.
- نرمال‌سازی prefix پیش‌فرض به `api/v1`.
- افزودن وابستگی مستقیم `fastify`.
- افزودن lifecycle provider برای بستن Pool در زمان shutdown NestJS.

### Migration و پایگاه داده
- انتقال helperهای نسخه و checksum به `migration-utils.ts`.
- اعتبارسنجی نام فایل‌ها با الگوی `NNNN_name.sql`.
- استفاده از SHA-256 برای checksum.
- افزودن PostgreSQL advisory lock برای serialize کردن Runnerها.
- قرار دادن اجرای SQL و ثبت checksum در یک تراکنش اتمیک؛ مرز BEGIN/COMMIT فایل SQL در Runner مدیریت می‌شود.
- استفاده از مسیر مبتنی بر `__dirname` به‌جای `process.cwd()`.
- تقویت `db:check` برای بررسی schema و جدول تاریخچه Runner.
- افزودن تست‌های واحد helperهای Migration و تست یکپارچگی مشروط به `DATABASE_URL` برای بررسی تاریخچه و جداول پایه.

### Keycloak و Compose
- تفکیک `taali-web` به‌عنوان SPA عمومی با PKCE از `taali-api` به‌عنوان resource client.
- افزودن audience mapper برای درج `taali-api` در access token.
- حذف وابستگی ظاهری Keycloak به سلامت PostgreSQL؛ این Compose همچنان از دیتابیس داخلی توسعه Keycloak استفاده می‌کند.
- حذف `container_name` ثابت برای جلوگیری از تداخل نام در محیط‌های موازی.

### CI و مستندات
- افزودن مرحله lint به CI.
- حذف cache pnpm در setup-node چون lockfile ورودی وجود ندارد.
- افزودن گزارش وضعیت، محدودیت‌ها و دستورالعمل امن Migrationها.

## ۳. آزمون‌ها و بررسی‌های واقعاً انجام‌شده

| مورد | نتیجه | توضیح |
|---|---|---|
| `unzip -t` روی ZIP ورودی | موفق | آرشیو ورودی سالم بود. |
| استخراج ZIP | موفق | سورس در محیط کاری استخراج شد. |
| بررسی ساختار و سورس | انجام شد | فایل‌های API، database، migrationها، Compose و CI بررسی شدند. |
| Parse تمام فایل‌های JSON | موفق | ۱۲ فایل JSON معتبر بودند. |
| بررسی الگوی شش Migration | موفق | نام فایل‌ها و مرزهای BEGIN/COMMIT به‌صورت ایستا بررسی شدند. |
| ساخت ZIP خروجی | موفق | آرشیو خروجی ایجاد شد. |
| `unzip -t` روی ZIP خروجی | موفق | آرشیو خروجی بدون خطای فشرده‌سازی است. |
| SHA-256 خروجی | محاسبه شد | `290e38ed2e795104a8040ac12e43f354b7910a2285684f206d4dc35939b732a8` برای snapshot قبل از افزودن همین گزارش تفصیلی؛ با بازسازی ZIP ممکن است مقدار نهایی تغییر کند. |

## ۴. آزمون‌هایی که اجرا نشدند

| مورد | وضعیت | علت |
|---|---|---|
| pnpm install | اجرا نشد | Corepack نتوانست pnpm 9.15.0 را از registry دریافت کند؛ DNS با `EAI_AGAIN` شکست خورد. |
| TypeScript typecheck | اجرا نشد | اجرای مستقیم tsc با خطای نبود type definitions برای `node` و `vitest/globals` متوقف شد. |
| ESLint | اجرا نشد | وابستگی‌ها نصب نبودند. |
| Vitest unit tests | اجرا نشد | وابستگی‌ها نصب نبودند. |
| PostgreSQL integration tests | اجرا نشد | PostgreSQL در محیط اجرا موجود نبود و `DATABASE_URL` تنظیم نشده بود. |
| Build | اجرا نشد | وابستگی‌های workspace نصب نبودند. |
| Docker Compose config/up | اجرا نشد | Docker CLI در محیط موجود نبود. |
| Keycloak login/token validation | اجرا نشد | Keycloak اجرا نشد. |

## ۵. ریسک‌ها و کارهای باقیمانده

- **lockfile:** فایل `pnpm-lock.yaml` باید با دسترسی به registry تولید و commit شود؛ سپس CI باید به `pnpm install --frozen-lockfile` تغییر کند.
- **Baseline مهاجرت:** شش Migration حاضر مستقل از خط مهاجرت قبلی هستند. اجرای آن‌ها روی دیتابیس عملیاتی یا دیتابیسی که نسخه قبلی را دارد بدون طرح انتقال داده ممنوع است.
- **SQL واقعی:** syntax و رفتار constraintها، triggerها و transactionها روی PostgreSQL واقعی تأیید نشده است.
- **تست‌های امنیتی:** Tenant isolation، دستکاری `X-Organization-Id`، عضویت چندسازمانی، permission guard و token audience باید با PostgreSQL و Keycloak واقعی تست شوند.
- **Drizzle schema:** فقط جداول موردنیاز API فعلی پوشش داده شده‌اند و با تمام جداول/قیود SQL همگام نیست.
- **Production hardening:** مدیریت secret، rate limit، CORS دقیق، structured logging، request ID، OpenAPI، backup/restore، TLS، policyهای شبکه و مانیتورینگ هنوز نیازمند تکمیل‌اند.
- **Keycloak:** تنظیمات realm خروجی برای توسعه محلی است. پیش از استفاده واقعی باید clientها، redirect URIها، secretها و نقش‌ها بازبینی شوند.

## ۶. دستورهای اعتبارسنجی پس از فراهم شدن محیط

از ریشه مخزن:

```bash
corepack enable
pnpm install
pnpm typecheck
pnpm lint
pnpm test
pnpm build
```

برای PostgreSQL و Keycloak محلی:

```bash
docker compose up -d
# پس از تنظیم DATABASE_URL و آماده‌شدن PostgreSQL:
pnpm db:migrate
pnpm db:check
DATABASE_URL="$DATABASE_URL" pnpm --filter @taali/database test
```

این دستورها در این گزارش **پیشنهاد اجرای بعدی** هستند و در این محیط اجرا نشده‌اند.

## ۷. حکم آمادگی

این خروجی نسبت به نسخه پایه اصلاحات فنی معناداری دارد، اما **تأیید TypeScript، Build، تست‌ها، اجرای Migration و Compose را ندارد**. بنابراین آن را «نسخه بازبینی و اصلاح‌شده برای اعتبارسنجی بعدی» تلقی کنید، نه نسخه پایدار Production و نه نسخه تأییدشده برای استقرار.
