/** Access table: which sections each role may open. One table per environment (Center / Club); only its head edits it. */
export interface AccessSection { key: string; label: string }
export interface AccessRole { key: string; label: string }
/** role → keys of the sections that role may open. */
export type AccessMatrix = Record<string, string[]>;

// ───────── Center ─────────
export const CENTER_SECTIONS: AccessSection[] = [
  { key: "/", label: "داشبورد" },
  { key: "/organizations", label: "سازمان‌ها" },
  { key: "/projects", label: "پروژه‌ها" },
  { key: "/directory", label: "کاربران" },
  { key: "/submissions", label: "اسناد دریافتی" },
  { key: "/assess", label: "ارزیابی" },
  { key: "/evaluation", label: "ارزشیابی" },
  { key: "/rules", label: "ضوابط ارزیابی" },
  { key: "/settings", label: "تنظیمات" },
];
export const CENTER_ROLES: AccessRole[] = [
  { key: "center_head", label: "مسئول مرکز تعالی" },
  { key: "nejat_expert", label: "کارشناس نجات" },
  { key: "lead_assessor", label: "سرارزیاب" },
  { key: "assessor", label: "ارزیاب" },
  { key: "excellence_officer", label: "مسئول تعالی سازمان" },
  { key: "staff", label: "کارکنان مرکز (بدون نقش)" },
];
const ALL_CENTER = CENTER_SECTIONS.map((s) => s.key);
const NO_EVAL = ALL_CENTER.filter((k) => k !== "/evaluation" && k !== "/assess");
const NO_EVAL_ASSESS = ALL_CENTER.filter((k) => k !== "/evaluation");
export const CENTER_DEFAULT: AccessMatrix = {
  center_head: ALL_CENTER, nejat_expert: NO_EVAL, lead_assessor: ALL_CENTER, assessor: NO_EVAL_ASSESS, excellence_officer: ["/submissions", "/directory"], staff: NO_EVAL,
};
/** Cells that cannot be unticked, so the head can never lock himself out. */
export const CENTER_LOCKED = (role: string): boolean => role === "center_head";

// ───────── Club ─────────
export const CLUB_SECTIONS: AccessSection[] = [
  { key: "/portal/legacy/decl", label: "اظهارنامه" },
  { key: "/portal/legacy/eval", label: "ارزیابی میدانی" },
  { key: "/portal/legacy/home", label: "سرارزیاب" },
  { key: "/portal/legacy/impl", label: "پروژه‌های بهبود" },
  { key: "/portal/legacy/ana", label: "تحلیل" },
  { key: "/portal/legacy/evz", label: "ارزشیابی میدانی" },
  { key: "/portal/legacy/book", label: "کتابخانه" },
  { key: "/portal/legacy/out", label: "خروجی" },
  { key: "/portal/submit", label: "ارسال به مرکز تعالی" },
  { key: "/portal/users", label: "کاربران" },
  { key: "/portal/settings", label: "تنظیمات" },
];
export const CLUB_ROLES: AccessRole[] = [
  { key: "z", label: "تدوینگر اظهارنامه" },
  { key: "e", label: "ارزیاب" },
  { key: "h", label: "سرارزیاب (مدیر)" },
  { key: "m", label: "مسئول باشگاه تعالی" },
];
const ALL_CLUB = CLUB_SECTIONS.map((s) => s.key);
export const CLUB_DEFAULT: AccessMatrix = {
  z: ["/portal/legacy/decl", "/portal/legacy/book", "/portal/users", "/portal/settings"],
  e: ["/portal/legacy/decl", "/portal/legacy/eval", "/portal/legacy/impl", "/portal/legacy/evz", "/portal/legacy/book", "/portal/users", "/portal/settings"],
  h: ALL_CLUB, m: ALL_CLUB,
};
export const CLUB_LOCKED = (role: string, section: string): boolean => (role === "h" || role === "m") && (section === "/portal/users" || section === "/portal/settings");

/** Saved matrix merged over the defaults (unknown roles/sections are dropped). */
export function mergeMatrix(saved: unknown, defaults: AccessMatrix, sections: AccessSection[], locked: (r: string, s: string) => boolean): AccessMatrix {
  const keys = new Set(sections.map((s) => s.key));
  const out: AccessMatrix = {};
  for (const role of Object.keys(defaults)) {
    const have = saved && typeof saved === "object" ? (saved as AccessMatrix)[role] : undefined;
    const base = Array.isArray(have) ? have.filter((k) => keys.has(k)) : defaults[role]!;
    out[role] = sections.map((s) => s.key).filter((k) => base.includes(k) || locked(role, k));
  }
  return out;
}
/** A person with several roles may open what any of the roles may open. */
export const canOpen = (matrix: AccessMatrix, roles: string[], section: string): boolean => roles.some((r) => (matrix[r] ?? []).includes(section));
