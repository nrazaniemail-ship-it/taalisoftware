# گزارش بررسی Taali Backend v5 و آماده‌سازی نسخه v6

## ۱. ورودی و شواهد بررسی‌شده

- فایل ورودی: `Taali_Backend_CI_Ready_v5.zip`
- اندازه: 71,443 bytes
- SHA-256 ورودی: `48321cd9d4d96d15e19a65969ef5d316b2c5ef5f1b98071e366b8abf0f5233ff`
- سلامت ZIP: `unzip -t` موفق؛ خطای آرشیو مشاهده نشد.
- ساختار فایل‌ها، workflowها، manifestها، تنظیمات Compose، realm Keycloak، تست OIDC و گزارش‌ها بازبینی شدند.

## ۲. وضعیت لاگ‌ها

در بسته v5 پوشه `docs/validation-logs/` وجود دارد؛ این‌ها لاگ‌های اعتبارسنجی محلی قبلی هستند، نه خروجی GitHub Actions. در محیط گفتگو آرشیو خام GitHub Actions، Run ID یا Artifact مربوط به اجرای واقعی workflow بارگذاری نشده است. بنابراین هیچ خطای مشخصی از CI واقعی قابل انتساب یا اصلاح نیست.

## ۳. دسته‌بندی شواهد موجود

| حوزه | شواهد موجود در v5 | نتیجه قابل اعلام |
|---|---|---|
| Lockfile | تلاش Corepack با `EAI_AGAIN` | تولید Lockfile تأیید نشده؛ فایل lock در بسته وجود ندارد |
| نصب | دریافت pnpm از registry شکست خورده | نصب انجام نشده |
| Typecheck | Contracts موفق؛ API/Config/Database به دلیل وابستگی‌های نصب‌نشده متوقف | Typecheck کل Workspace تأیید نشده |
| Lint | `eslint: command not found` | اجرا نشده |
| Unit Test | `vitest: command not found` | اجرا نشده |
| PostgreSQL Migration | Docker و PostgreSQL در دسترس نبودند | اجرا نشده |
| DB Integration | `DATABASE_URL` تنظیم نشده | اجرا نشده |
| Keycloak OIDC | Docker/Keycloak در دسترس نبودند | اجرا نشده |
| Build | فقط Contracts با کد خروج 0؛ سایر بخش‌ها به وابستگی‌ها نیاز داشتند | Build کامل تأیید نشده |
| GitHub Actions | workflow تعریف شده اما Run ID یا لاگ اجرایی ارائه نشده | اجرای CI تأیید نشده |

## ۴. اصلاحات نسخه v6

- در `.github/workflows/ci.yml` پوشه تشخیصی به workflow اضافه شد.
- نسخه Node، pnpm، Docker و Docker Compose ثبت می‌شود.
- خروجی نصب frozen، Typecheck، Lint، Unit Test، Migration، بررسی Schema، PostgreSQL Integration، Keycloak OIDC و Build در فایل‌های جداگانه ذخیره می‌شود.
- لاگ وضعیت و خروجی سرویس‌های Docker حتی در صورت شکست جمع‌آوری می‌شود.
- Artifact با نام `backend-ci-diagnostics-<run_id>` به مدت ۱۴ روز بارگذاری می‌شود.
- مستند CI راهنمای دریافت Artifact و آرشیو خام GitHub Actions و فهرست داده‌های لازم برای عیب‌یابی را دریافت کرد.

## ۵. محدودیت‌های اصلاح

در نبود خروجی CI واقعی، تغییرات منطق برنامه، Migration SQL، قراردادهای API یا تنظیمات امنیتی Keycloak بر اساس حدس انجام نشد. اصلاحات این نسخه به مشاهده‌پذیری CI و مستندسازی محدود است. تولید Lockfile، نصب و آزمون اجرایی همچنان نیازمند GitHub Runner یا محیط دارای اینترنت و Docker است.

## ۶. نتیجه اعتبارسنجی همین نوبت

- ZIP ورودی: سالم.
- SHA-256 ورودی: ثبت و تطبیق داده شد.
- فایل‌های JSON: قابل Parse.
- فایل‌های workflow و مستندات: بازبینی و به‌روزرسانی شدند.
- لاگ GitHub Actions واقعی: ارائه نشده.
- Typecheck/Lint/Unit/Integration/Build/PostgreSQL/Keycloak در این نوبت: اجرا نشدند.

این گزارش بین شواهد اجرای محلی قبلی و اجرای GitHub Actions تفکیک قائل است. هیچ‌یک از مراحل اجرا‌نشده موفق اعلام نشده‌اند.

## ۷. اقدام بعدی لازم از کاربر

در مخزن GitHub، workflow `backend-ci` را روی شاخه دارای Lockfile commit‌شده اجرا کنید. پس از پایان، Artifact با نام `backend-ci-diagnostics-<run_id>` و آرشیو خام لاگ را از صفحه همان Run دریافت و بارگذاری کنید. مسیر دقیق در `docs/CI_PIPELINE.fa.md` آمده است.
