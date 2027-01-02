/**
 * Role-based user codes («کدینگ کاربران»): the prefix says what the person is, the number is unique inside that prefix.
 * Center: HD رئیس مرکز · LA سرارزیاب · AS ارزیاب · EO مسئول تعالی سازمان · ST کارشناس مرکز · DR سایر
 * Club:   CH مسئول باشگاه · LA سرارزیاب · AS ارزیاب · DC تدوینگر اظهارنامه
 */
export const CODE_PREFIX_LABEL: Record<string, string> = {
  HD: "مسئول مرکز تعالی", LA: "سرارزیاب", AS: "ارزیاب", EO: "مسئول تعالی سازمان", ST: "کارشناس مرکز", DR: "سایر", JU: "داور",
  CH: "مسئول باشگاه تعالی", DC: "تدوینگر اظهارنامه",
};

/** Prefix for a Center directory person (highest duty wins). */
export function centerPrefix(roles: string[], directoryType: string): string {
  if (roles.includes("center_head")) return "HD";
  if (roles.includes("lead_assessor")) return "LA";
  if (roles.includes("assessor")) return "AS";
  if (roles.includes("excellence_officer") || directoryType === "excellence_officer") return "EO";
  if (roles.includes("juror") && !roles.includes("nejat_expert")) return "JU";
  if (roles.includes("nejat_expert") || directoryType === "center_staff") return "ST";
  if (directoryType === "assessor") return "AS";
  return "DR";
}

/** Prefix for a Club person (legacy role letters z/e/h/m). */
export function clubPrefix(role: string): string {
  return role === "m" ? "CH" : role === "h" ? "LA" : role === "e" ? "AS" : role === "d" ? "DJ" : "DC";
}

export const codePrefixOf = (code: string | null | undefined): string => (code ?? "").split("-")[0] ?? "";

/** Next free code «PP-001» for a prefix, given every code already in use. */
export function nextCode(prefix: string, used: Iterable<string | null | undefined>): string {
  let max = 0;
  const taken = new Set<string>();
  for (const c of used) {
    if (!c) continue;
    taken.add(c);
    const m = c.match(/^([A-Z]+)-(\d+)$/);
    if (m && m[1] === prefix) max = Math.max(max, Number(m[2]));
  }
  let n = max + 1;
  let out = `${prefix}-${String(n).padStart(3, "0")}`;
  while (taken.has(out)) { n += 1; out = `${prefix}-${String(n).padStart(3, "0")}`; }
  return out;
}

/** Keeps the current code while its prefix still matches the role; otherwise issues a new one. */
export function reissueCode(current: string | null | undefined, prefix: string, used: Iterable<string | null | undefined>): string {
  return current && codePrefixOf(current) === prefix ? current : nextCode(prefix, used);
}
