/** a = کلاسیک (cards + tables), b = مسیر تعالی (hero, roadmap, donut, quick actions), c = کاری و فشرده (quick actions + donut, no banner). */
export type DashboardStyle = "a" | "b" | "c";
export const DASHBOARD_STYLES: { value: DashboardStyle; label: string; hint: string }[] = [
  { value: "a", label: "کلاسیک", hint: "کارت‌های آماری و جدول‌ها؛ ساده و کم‌حجم." },
  { value: "b", label: "مسیر تعالی", hint: "بنر خوش‌آمد، نقشهٔ راه فرایند، نمودار وضعیت و دسترسی سریع." },
  { value: "c", label: "کاری و فشرده", hint: "بدون بنر؛ دسترسی سریع و نمودار وضعیت بالای جدول‌ها." },
];
export const normalizeDashboardStyle = (v: unknown): DashboardStyle => (v === "a" || v === "b" || v === "c" ? v : "b");
