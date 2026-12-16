# گزارش نسخه v5 — آماده‌سازی مسیر CI تکرارپذیر

## دامنه کار
نسخه v4 باز شد و workflowهای CI و تثبیت Lockfile، آزمون OIDC واقعی مبتنی بر Keycloak، مستندات اجرای CI و تنظیمات client آزمایشی Keycloak اصلاح شدند.

## تغییرات

- `.github/workflows/ci.yml`: نصب frozen و اجباری بودن Lockfile؛ اجرای Typecheck، Lint، Unit Test، PostgreSQL Migration، schema check، DB Integration Test، Keycloak OIDC Integration Test و Build.
- `.github/workflows/lockfile.yml`: workflow دستی برای تولید Lockfile با pnpm 9.15.0، بررسی نصب frozen و ایجاد Pull Request.
- `apps/api/src/modules/identity/oidc.integration.spec.ts`: آزمون واقعی token endpoint و JWKS، با کنترل issuer، audience، امضا و subject.
- `apps/api/package.json`: فرمان `test:oidc`.
- `infra/keycloak/taali-realm.json`: client اختصاصی `taali-ci` با service account و audience mapper.
- `docs/CI_PIPELINE.fa.md`: دستورالعمل bootstrap و اجرای محلی/CI.
- `README.fa.md`: اصلاح راهنمای CI و آزمون‌ها.

## وضعیت اجرای واقعی در محیط فعلی

| بررسی | نتیجه |
|---|---|
| بازکردن و بررسی ZIP v4 | انجام شد |
| Node.js | نسخه 22.16.0 موجود |
| Corepack | نسخه 0.32.0 موجود |
| pnpm | نصب نیست؛ Corepack نتوانست pnpm 9.15.0 را دریافت کند |
| دسترسی npm registry | ناموفق؛ `getaddrinfo EAI_AGAIN registry.npmjs.org` |
| Docker CLI | موجود نیست |
| Lockfile | تولید نشد؛ دسترسی registry لازم است |
| نصب وابستگی‌ها | اجرا نشد؛ pnpm در دسترس نبود |
| Typecheck/Lint/Unit/Build | در این مرحله اجرا نشدند؛ نیازمند نصب وابستگی‌ها |
| PostgreSQL/Migration/DB integration | اجرا نشدند؛ Docker/PostgreSQL در دسترس نیستند |
| Keycloak/OIDC integration | اجرا نشد؛ Docker/Keycloak در دسترس نیستند |
| Typecheck محدود Contracts | با TypeScript سراسری 5.8.3 اجرا شد؛ exit code برابر 0 |
| Typecheck کل workspace | اجرا نشد؛ وابستگی‌ها نصب نیستند |
| GitHub Actions | workflowها ایجاد شده‌اند اما در مخزن GitHub اجرا نشده‌اند |

## تفسیر
این نسخه مسیر اجرایی CI را آماده می‌کند، اما صحت runtime یا موفقیت pipeline را اثبات نمی‌کند. فایل `pnpm-lock.yaml` عمداً تولید یا جعل نشده است. ابتدا باید workflow دستی `bootstrap-pnpm-lockfile` در مخزن GitHub اجرا شود؛ PR حاصل باید بازبینی و ادغام شود. پس از آن اجرای CI اصلی، مدرک واقعی موفقیت/شکست مراحل خواهد بود.

## فرمان‌های اصلی CI

```bash
pnpm install --frozen-lockfile
pnpm typecheck
pnpm lint
pnpm test
docker compose up -d --wait postgres keycloak
pnpm db:migrate
pnpm db:check
pnpm --filter @taali/database test:integration
pnpm --filter @taali/api test:oidc
pnpm build
```

هیچ‌یک از مراحل فوق در محیط فعلی به‌جز بررسی ساختاری فایل‌ها ادعای اجرای موفق ندارند.
