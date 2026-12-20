import type { PortalKey } from "../auth/AuthProvider";

export const PORTALS: Record<PortalKey, { title: string; description: string; home: string }> = {
  center: {
    title: "مرکز تعالی سازمانی",
    description: "ویژه مدیران، کارشناسان و ارزیابان مرکز: دایرکتوری، پروژه‌ها و سازمان‌ها.",
    home: "/",
  },
  organization: {
    title: "باشگاه تعالی سازمان‌ها",
    description: "ویژه نمایندگان سازمان‌ها: مشاهده سازمان و پروژه‌های تعالی خود.",
    home: "/portal",
  },
};

export function isPortalKey(value: unknown): value is PortalKey {
  return value === "center" || value === "organization";
}
