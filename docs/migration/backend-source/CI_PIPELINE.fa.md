# راهنمای CI و تثبیت وابستگی‌های Backend تعالی

## هدف
این pipeline اجرای تکرارپذیر کنترل کیفیت را در GitHub Actions فراهم می‌کند. نصب عادی CI فقط با Lockfile commit‌شده و دستور `pnpm install --frozen-lockfile` مجاز است.

## مرحله صفر: تولید Lockfile
در نسخه‌ای که `pnpm-lock.yaml` ندارد:

1. مخزن را در GitHub باز کنید.
2. از بخش Actions گردش‌کار `bootstrap-pnpm-lockfile` را انتخاب کنید.
3. گزینه Run workflow را اجرا کنید.
4. workflow با Node.js 22 و pnpm 9.15.0، دستور `pnpm install --lockfile-only --ignore-scripts` را اجرا می‌کند.
5. سپس `pnpm install --frozen-lockfile --ignore-scripts` را برای کنترل سازگاری Lockfile اجرا می‌کند.
6. در صورت موفقیت، Pull Request با شاخه `automation/pnpm-lockfile` ساخته می‌شود.
7. Lockfile را بازبینی کنید. چون PR با `GITHUB_TOKEN` ساخته می‌شود، GitHub به‌طور پیش‌فرض workflowهای دیگر را خودکار اجرا نمی‌کند؛ بنابراین `backend-ci` را به‌صورت دستی و با انتخاب شاخه `automation/pnpm-lockfile` از Actions اجرا کنید. پس از موفقیت، PR را ادغام کنید. CI اصلی پس از آن وجود فایل را الزامی کرده و نصب frozen انجام می‌دهد.

این گردش‌کار جایگزین Lockfile در مخزن نیست؛ خروجی آن باید به‌صورت PR بازبینی و ادغام شود. اگر وابستگی‌ها یا manifestها تغییر کردند، Lockfile نیز باید با همان نسخه pnpm بازتولید و commit شود.

## مراحل CI اصلی

1. Checkout و راه‌اندازی Node.js 22 و pnpm 9.15.0.
2. بررسی وجود `pnpm-lock.yaml`.
3. نصب وابستگی‌ها با `pnpm install --frozen-lockfile`.
4. Typecheck، Lint و Unit Test.
5. راه‌اندازی PostgreSQL 16 و Keycloak 26 با Docker Compose.
6. انتظار برای آماده‌شدن discovery endpoint مربوط به realm `taali`.
7. اجرای `pnpm db:migrate` و `pnpm db:check`.
8. اجرای Integration Test دیتابیس.
9. دریافت access token از Keycloak با client credentials و اعتبارسنجی امضا، issuer، audience و subject توسط OidcTokenService.
10. Build نهایی workspace.

در شکست job، log سرویس‌ها جمع‌آوری و سپس سرویس‌ها متوقف می‌شوند.

## آزمون OIDC

Realm آزمایشی شامل client اختصاصی `taali-ci` است. این client فقط برای CI و محیط توسعه است و secret آن نباید برای محیط واقعی استفاده شود. client دارای service account و audience mapper برای `taali-api` است. آزمون `apps/api/src/modules/identity/oidc.integration.spec.ts` از token endpoint توکن می‌گیرد و آن را از مسیر واقعی JWKS بررسی می‌کند.

متغیرهای مورد نیاز:

- `OIDC_INTEGRATION=1`
- `OIDC_ISSUER=http://localhost:8080/realms/taali`
- `OIDC_AUDIENCE=taali-api`
- `OIDC_JWKS_URI=http://localhost:8080/realms/taali/protocol/openid-connect/certs`
- `OIDC_TOKEN_URL=http://localhost:8080/realms/taali/protocol/openid-connect/token`
- `OIDC_CLIENT_ID=taali-ci`
- `OIDC_CLIENT_SECRET` (secret آزمایشی realm)

## اجرای محلی

```bash
corepack enable
corepack prepare pnpm@9.15.0 --activate
pnpm install --frozen-lockfile
cp apps/api/.env.example apps/api/.env
docker compose up -d --wait postgres keycloak
pnpm typecheck
pnpm lint
pnpm test
pnpm db:migrate
pnpm db:check
DATABASE_URL=postgresql://taali:taali_local_only@localhost:5432/taali pnpm --filter @taali/database test:integration
OIDC_INTEGRATION=1 \
OIDC_ISSUER=http://localhost:8080/realms/taali \
OIDC_AUDIENCE=taali-api \
OIDC_JWKS_URI=http://localhost:8080/realms/taali/protocol/openid-connect/certs \
OIDC_TOKEN_URL=http://localhost:8080/realms/taali/protocol/openid-connect/token \
OIDC_CLIENT_ID=taali-ci \
OIDC_CLIENT_SECRET=taali-ci-local-only-secret \
pnpm --filter @taali/api test:oidc
pnpm build
docker compose down -v
```

## مرزبندی نتایج

- تغییر workflow و مستندات به معنی اجرای موفق آن‌ها نیست.
- تا زمانی که Lockfile از طریق workflow تولید، بازبینی و commit نشده باشد، CI اصلی عمداً fail می‌شود.
- اجرای محلی در محیط توسعه و اجرای GitHub Actions دو نتیجه مستقل‌اند و باید جداگانه ثبت شوند.
- آزمون‌های PostgreSQL و OIDC فقط وقتی معتبرند که سرویس واقعی بالا آمده و تست integration اجرا شده باشد.
- secretهای نمونه صرفاً برای محیط محلی/CI هستند؛ در Production باید از GitHub Secrets یا secret manager و realm/client جداگانه استفاده شود.


## دریافت خروجی برای عیب‌یابی CI

پس از اجرای `backend-ci`:

1. در GitHub به مسیر **Actions → backend-ci → اجرای موردنظر** بروید.
2. شناسه اجرا (Run ID)، commit SHA، نام شاخه و نتیجه هر step را ثبت کنید.
3. از بخش **Artifacts** فایل `backend-ci-diagnostics-<run_id>` را دریافت کنید. این فایل شامل نسخه ابزارها، خروجی نصب، Typecheck، Lint، Unit Test، Migration، بررسی Schema، تست PostgreSQL، تست OIDC، Build و لاگ سرویس‌های Docker است.
4. برای دریافت لاگ خام GitHub Actions، در صفحه همان اجرا از منوی سه‌نقطه گزینه **Download log archive** را انتخاب کنید.
5. هر دو ZIP را بدون تغییر در همین گفتگو بارگذاری کنید. اگر Lockfile workflow شکست خورد، لاگ کامل همان اجرا و `pnpm-lock.yaml` تولیدشده (در صورت وجود) را نیز ارسال کنید.

اطلاعات لازم برای بررسی دقیق:

- ZIP کامل `backend-ci-diagnostics` و در صورت امکان آرشیو خام لاگ GitHub Actions؛
- Run ID و commit SHA؛
- شاخه‌ای که CI روی آن اجرا شده است؛
- نام اولین step شکست‌خورده و متن کامل خطا؛
- در خطای Lockfile: فایل‌های `package.json` ریشه و workspaceها، `pnpm-workspace.yaml` و `pnpm-lock.yaml`؛
- در خطای PostgreSQL یا Keycloak: لاگ سرویس متناظر از Artifact. Secretها، توکن‌ها و مقادیر حساس را پیش از ارسال حذف کنید.

**توجه:** فایل‌های `docs/validation-logs/` در این بسته، خروجی اجرای محلی قبلی هستند؛ آن‌ها لاگ GitHub Actions نیستند و نباید به‌عنوان نتیجه CI تفسیر شوند.
