-- 0014: صنعت و اندازه سازمان
-- ستون‌های اختیاری؛ سازمان‌های موجود بدون مقدار (NULL) باقی می‌مانند.
BEGIN;

SET search_path = taali, public;

ALTER TABLE organizations
  ADD COLUMN IF NOT EXISTS industry varchar(120),
  ADD COLUMN IF NOT EXISTS size_category varchar(20);

ALTER TABLE organizations
  DROP CONSTRAINT IF EXISTS organizations_size_category_check;
ALTER TABLE organizations
  ADD CONSTRAINT organizations_size_category_check
  CHECK (size_category IS NULL OR size_category IN ('small','medium','large'));

COMMENT ON COLUMN organizations.industry IS 'صنعت/حوزه فعالیت سازمان (متن آزاد، اختیاری)';
COMMENT ON COLUMN organizations.size_category IS 'اندازه سازمان: small (کوچک) | medium (متوسط) | large (بزرگ)';

INSERT INTO schema_migrations (version, description)
VALUES ('0014', 'organization industry and size category')
ON CONFLICT (version) DO NOTHING;

COMMIT;
