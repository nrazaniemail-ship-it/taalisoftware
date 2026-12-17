# Database package

`schema.ts` یک نگاشت Drizzle حداقلی برای جداول موردنیاز احراز هویت و tenant است. SQLهای شش‌گانه Baseline v2 منبع حقیقت schema در این نسخه‌اند. از `drizzle-kit push` روی این دیتابیس استفاده نکنید؛ تغییرات schema باید ابتدا به‌صورت SQL migration بازبینی‌شده نوشته شوند و سپس mapping Drizzle به‌روز شود.

Migration runner در این Starter یک تاریخچه مستقل در `taali.backend_migration_history` نگه می‌دارد. جدول `taali.schema_migrations` داخل SQL baseline نیز برای سازگاری با خود Baseline حفظ می‌شود.
