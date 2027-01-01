/**
 * a = کلاسیک (cards + tables), b = مسیر تعالی (hero, roadmap, donut, quick actions), c = کاری و فشرده (quick actions + donut, no banner).
 * d, e, f are modern skins on top of those layouts: d = گرادیانی (layout b), e = کارت‌های نرم (layout c), f = مینیمال اداری (layout a).
 */
export type DashboardStyle = "a" | "b" | "c" | "d" | "e" | "f";
export type DashboardLayout = "a" | "b" | "c";
export const DASHBOARD_STYLES: { value: DashboardStyle; label: string; hint: string }[] = [
  { value: "a", label: "کلاسیک", hint: "کارت‌های آماری و جدول‌ها؛ ساده و کم‌حجم." },
  { value: "b", label: "مسیر تعالی", hint: "بنر خوش‌آمد، نقشهٔ راه فرایند، نمودار وضعیت و دسترسی سریع." },
  { value: "c", label: "کاری و فشرده", hint: "بدون بنر؛ دسترسی سریع و نمودار وضعیت بالای جدول‌ها." },
  { value: "d", label: "مدرن گرادیانی", hint: "کارت‌های آماری رنگی با گرادیان و سایه‌های نرم، بنر و نقشهٔ راه؛ جذاب برای ارائه." },
  { value: "e", label: "کارت‌های نرم", hint: "کارت‌های گرد با نوار رنگی کنار هر عدد و دسترسی سریع؛ مدرن و خوانا." },
  { value: "f", label: "مینیمال اداری", hint: "خط‌های نازک، فضای سفید زیاد و اعداد درشت؛ رسمی و آرام." },
];
export const normalizeDashboardStyle = (v: unknown): DashboardStyle => (v === "a" || v === "b" || v === "c" || v === "d" || v === "e" || v === "f" ? v : "b");
/** Which blocks a style shows: modern skins reuse one of the three layouts. */
export const dashboardLayout = (s: DashboardStyle): DashboardLayout => (s === "d" ? "b" : s === "e" ? "c" : s === "f" ? "a" : s);
