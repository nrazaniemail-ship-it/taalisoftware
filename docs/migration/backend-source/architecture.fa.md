# معماری اجرایی پیشنهادی

```text
React / Refine Client
        |
     HTTPS / REST
        |
NestJS + Fastify (Modular Monolith)
  | Identity / OIDC
  | Tenant Guard + RBAC
  | Application Modules (to be added)
  | Domain Services (framework independent)
        |
   Drizzle / pg Pool
        |
 PostgreSQL schema: taali
        |
 S3-compatible Object Storage (future)
```

## چرخه درخواست tenant-scoped
1. `AccessTokenGuard` امضای JWT، issuer، audience و expiry را با JWKS بررسی می‌کند.
2. `TenantGuard` subject را به `users.external_subject` نگاشت و عضویت فعال در سازمان انتخابی را بررسی می‌کند.
3. `PermissionsGuard` permissionهای موردنیاز را از نقش‌های عضویت استخراج می‌کند.
4. Controller تنها پس از عبور از Guardها اجرا می‌شود.

## قاعده توسعه
Controller باید نازک باشد؛ use-case در Application Service قرار گیرد؛ قواعد مدل تعالی و امتیازدهی در Domain Package مستقل نوشته شوند. دسترسی مستقیم Controller به Drizzle برای ماژول‌های تجاری ممنوع شود.
