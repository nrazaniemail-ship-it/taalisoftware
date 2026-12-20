این شش فایل عیناً از بسته Taali_DB_Design_v2 کپی شده‌اند. این Baseline مستقل است؛ با Migrationهای v1 یا دیتابیس عملیاتی ترکیب/اجرا نشود. ابتدا تطبیق و مهاجرت داده لازم است.


## اجرای امن Migrationها در Backend
فرمان `pnpm --filter @taali/database migrate` فایل‌های SQL را به ترتیب نام اجرا می‌کند. این Runner از قفل advisory و جدول `taali.backend_migration_history` برای ثبت checksum استفاده می‌کند و اجرای هر فایل و ثبت checksum را در یک تراکنش اتمیک انجام می‌دهد. فایل‌های SQL باید با `BEGIN;` شروع و با `COMMIT;` تمام شوند.

این شش فایل یک Baseline مستقل هستند. روی دیتابیس عملیاتی یا دیتابیسی که Migrationهای قبلی را دارد بدون طرح مهاجرت و تطبیق نسخه اجرا نکنید.
- `0012`: مجوزهای مدیریت کاربران درگاه سازمان و جدول `project_submissions` (اسناد ارسالی سازمان‌ها به مرکز).
- `0013`: جدول `project_assessor_team` (سرارزیاب و سه ارزیاب هر پروژه).
- `0014`: ستون‌های اختیاری `industry` و `size_category` (small|medium|large) در جدول `organizations`.
- `0015`: احراز دو مرحله‌ای: `user_totp` (راز رمزگذاری‌شده)، `user_totp_recovery_codes` (هش کدهای بازیابی)، `mfa_login_challenges` (چالش ورود کوتاه‌عمر).
