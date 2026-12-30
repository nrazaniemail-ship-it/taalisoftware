/**
 * Assessment rules (ضوابط ارزیابی) of the Center, based on «الگوی تعالی سازمانی — ویرایش ۱۴۰۴»:
 * the excellence path, scoring bands, award levels and the balance indicators. Pure functions only, so the
 * Center pages and tests share one set of thresholds. The decision logic matches the Club's «خروجی» award text.
 */

export const EXCELLENCE_PATH = [
  "دریافت اظهارنامه",
  "ارزیابی / مطالعه انفرادی",
  "ارزیابی تیمی",
  "بازدید از محل",
  "اجماع نهایی و پیشنهاد سطح",
  "بررسی در کمیته علمی",
  "بررسی در کمیته داوری",
  "تعیین نتیجه نهایی ارزیابی",
  "ارزشیابی ۳۶۰ درجه",
] as const;

/** Score thresholds (out of 1000). */
export const THRESHOLDS = { star1: 251, crystal: 501, silver: 601, gold: 701, enablersMax: 550, resultsMax: 450 } as const;
/** Balance indicators. */
export const BALANCE_RULES = { maxGapShare: 0.2, kpCrystalSilverMin: 41, kpGoldMin: 51 } as const;

/** Matrix columns: share of the maximum score and the score range each band allows (steps of 5). */
export interface MatrixBand { share: number; label: string; resultsLabel: string; from: number; to: number }
export const MATRIX_BANDS: MatrixBand[] = [
  { share: 0, label: "عدم شواهد", resultsLabel: "در هیچ‌یک از موارد", from: 0, to: 15 },
  { share: 25, label: "شواهد محدود", resultsLabel: "در یک‌چهارم از موارد", from: 20, to: 35 },
  { share: 50, label: "شواهد خوب", resultsLabel: "در نیمی از موارد", from: 40, to: 60 },
  { share: 75, label: "شواهد کامل", resultsLabel: "در سه‌چهارم از موارد", from: 65, to: 85 },
  { share: 100, label: "شواهد عالی", resultsLabel: "در همه موارد", from: 90, to: 100 },
];
/** Elements and their characteristics, as printed in the scoring matrices. */
export const ENABLER_MATRIX: { element: string; traits: string[] }[] = [
  { element: "رویکرد", traits: ["مناسب", "همسو و یکپارچه"] },
  { element: "جاری‌سازی", traits: ["اجرای ساخت‌یافته", "انعطاف‌پذیری"] },
  { element: "ارزیابی و اصلاح", traits: ["اندازه‌گیری و تحلیل", "یادگیری، بهبود و نوآوری"] },
];
export const RESULT_MATRIX: { element: string; traits: string[] }[] = [
  { element: "مربوط و قابلیت استفاده", traits: ["محدوده و مربوط بودن", "درستی و بخش‌بندی"] },
  { element: "عملکرد", traits: ["روندها", "اهداف", "مقایسه‌ها", "تمرکز بر آینده"] },
];

export type AwardGroup = "gold" | "silver" | "crystal" | "star" | "commitment" | "none";
export interface Award {
  group: AwardGroup;
  /** 1–5 for the appreciation certificate (تقدیرنامه) stars. */
  stars?: number;
  label: string;
  /** Why a higher level was not given (balance or key-results rule). */
  note?: string;
}
export interface AssessmentResult { level: "m" | "c"; score: number; enablers?: number; results?: number; kpPct?: number }

/** Awarded levels, highest first; used for grouping and ordering. */
export const AWARD_ORDER = ["gold", "silver", "crystal", "star5", "star4", "star3", "star2", "star1", "commitment", "none"] as const;
export type AwardKey = (typeof AWARD_ORDER)[number];
export const awardKey = (a: Award): AwardKey => (a.group === "star" ? (`star${a.stars ?? 1}` as AwardKey) : (a.group as AwardKey));

export function balanceOf(enablers: number, results: number): { total: number; gap: number; limit: number; ok: boolean } {
  const total = enablers + results, gap = Math.abs(enablers - results), limit = total * BALANCE_RULES.maxGapShare;
  return { total, gap, limit, ok: gap <= limit + 1e-9 };
}

const starsFor = (s: number) => Math.max(1, Math.min(5, Math.floor((s - 201) / 50)));

/** Award for a finished assessment (same decisions as the Club's evaluation output). */
export function awardOf(r: AssessmentResult): Award {
  const s = r.score;
  if (r.level === "c") return s >= 60 ? { group: "commitment", label: "گواهینامه تعهد به تعالی" } : { group: "none", label: "گواهی حضور" };
  const star = (note?: string): Award => { const n = starsFor(s); return { group: "star", stars: n, label: `تقدیرنامه ${n} ستاره`, ...(note ? { note } : {}) }; };
  let l = s >= THRESHOLDS.gold ? 3 : s >= THRESHOLDS.silver ? 2 : s >= THRESHOLDS.crystal ? 1 : 0;
  const base = l;
  if (l) {
    const bal = balanceOf(r.enablers ?? 0, r.results ?? 0), pct = r.kpPct ?? 0;
    if (!bal.ok) return star("عدم تعادل: اختلاف امتیاز توانمندسازها و نتایج بیش از ۲۰٪ امتیاز کل است");
    if (l === 3 && pct < BALANCE_RULES.kpGoldMin) l = pct >= BALANCE_RULES.kpCrystalSilverMin ? 2 : 0;
    else if (l < 3 && pct < BALANCE_RULES.kpCrystalSilverMin) l = 0;
    if (!l) return star("امتیاز فرایندها، نتایج مشتریان و نتایج کلیدی عملکرد کمتر از ۴۱٪ است");
  }
  if (l) {
    const label = l === 3 ? "تندیس زرین" : l === 2 ? "تندیس سیمین" : "تندیس بلورین";
    return { group: l === 3 ? "gold" : l === 2 ? "silver" : "crystal", label, ...(l !== base ? { note: "تعدیل‌شده بر پایهٔ امتیاز فرایندها، نتایج مشتریان و نتایج کلیدی" } : {}) };
  }
  return s >= THRESHOLDS.star1 ? star() : { group: "none", label: "کمتر از حد نصاب تقدیرنامه (۲۵۱)" };
}

/** Score ranges of the awards, for display. */
export const AWARD_LEVELS: { key: string; title: string; range: string; rule: string }[] = [
  { key: "gold", title: "تندیس زرین", range: "۷۰۱ تا ۱۰۰۰", rule: "فقط به سازمانی با بیشترین امتیاز در این بازه؛ فرایندها و نتایج مشتریان و نتایج کلیدی دست‌کم ۵۱٪ امتیاز کل" },
  { key: "silver", title: "تندیس سیمین", range: "۶۰۱ تا ۷۰۰", rule: "فرایندها و نتایج مشتریان و نتایج کلیدی ۴۱٪ تا ۵۰٪ امتیاز کل" },
  { key: "crystal", title: "تندیس بلورین", range: "۵۰۱ تا ۶۰۰", rule: "فرایندها و نتایج مشتریان و نتایج کلیدی ۴۱٪ تا ۵۰٪ امتیاز کل" },
  { key: "star5", title: "تقدیرنامه ۵ ستاره", range: "۴۵۱ تا ۵۰۰", rule: "—" },
  { key: "star4", title: "تقدیرنامه ۴ ستاره", range: "۴۰۱ تا ۴۵۰", rule: "—" },
  { key: "star3", title: "تقدیرنامه ۳ ستاره", range: "۳۵۱ تا ۴۰۰", rule: "—" },
  { key: "star2", title: "تقدیرنامه ۲ ستاره", range: "۳۰۱ تا ۳۵۰", rule: "—" },
  { key: "star1", title: "تقدیرنامه ۱ ستاره", range: "۲۵۱ تا ۳۰۰", rule: "—" },
  { key: "commitment", title: "گواهینامه تعهد به تعالی", range: "امتیاز گزارش ≥ ۶۰ از ۱۰۰", rule: "سطح گواهینامه: گزارش سه پروژهٔ بهبود و تیم ارزیابی" },
];

/** Display labels per grouping key (chart page). */
export const AWARD_GROUP_LABEL: Record<AwardKey, string> = {
  gold: "تندیس زرین", silver: "تندیس سیمین", crystal: "تندیس بلورین",
  star5: "تقدیرنامه ۵ ستاره", star4: "تقدیرنامه ۴ ستاره", star3: "تقدیرنامه ۳ ستاره", star2: "تقدیرنامه ۲ ستاره", star1: "تقدیرنامه ۱ ستاره",
  commitment: "گواهینامه تعهد به تعالی", none: "بدون سطح (کمتر از حد نصاب)",
};
