/**
 * Club history («تاریخچه») of each person: sign-ins, sign-outs and edits, kept under its own key so that the old modules'
 * state («taali2») stays untouched. Edits are noted by section (declaration, evaluation, …) at most once a minute per section.
 */
const KEY = "nejat.clubhist";
const CAP = 600;
export interface ClubLogin { personId: string; at: string; kind: "login" | "logout" }
export interface ClubEdit { personId: string; at: string; section: string; href: string }
interface Hist { events: ClubLogin[]; edits: ClubEdit[] }

const read = (): Hist => {
  try {
    const x = JSON.parse(localStorage.getItem(KEY) || "null") as Partial<Hist> | null;
    return { events: Array.isArray(x?.events) ? x!.events! : [], edits: Array.isArray(x?.edits) ? x!.edits! : [] };
  } catch { return { events: [], edits: [] }; }
};
const write = (h: Hist) => { try { localStorage.setItem(KEY, JSON.stringify({ events: h.events.slice(-CAP), edits: h.edits.slice(-CAP) })); } catch { /* storage full: history is best-effort */ } };

export function noteClubLogin(personId: string, kind: "login" | "logout", at = new Date().toISOString()): void {
  const h = read(); h.events.push({ personId, at, kind }); write(h);
}

/** Portal sections of the Club by address, with their Persian names. */
const SECTIONS: [RegExp, string][] = [
  [/\/legacy\/(decl|dform)/, "اظهارنامه"], [/\/legacy\/book/, "کتاب اظهارنامه"], [/\/legacy\/eval/, "ارزیابی"], [/\/legacy\/evz/, "ارزشیابی"],
  [/\/legacy\/impl/, "پروژه‌های بهبود"], [/\/legacy\/ana/, "تحلیل"], [/\/legacy\/out/, "خروجی‌ها"], [/\/users/, "کاربران"], [/\/settings/, "تنظیمات"],
];
export function sectionOf(path: string): { section: string; href: string } {
  for (const [re, section] of SECTIONS) {
    const m = path.match(re);
    if (m) return { section, href: path.slice(0, path.indexOf(m[0]) + m[0].length) };
  }
  return { section: "باشگاه تعالی", href: "/portal" };
}

/** Notes that the person edited something in the section he or she is looking at (once a minute per section). */
export function noteClubEdit(personId: string, path: string, at = new Date()): void {
  const { section, href } = sectionOf(path);
  const h = read();
  const last = [...h.edits].reverse().find((e) => e.personId === personId && e.section === section);
  if (last && at.getTime() - new Date(last.at).getTime() < 60_000) return;
  h.edits.push({ personId, at: at.toISOString(), section, href }); write(h);
}

export function clubHistoryOf(personId: string): { events: ClubLogin[]; edits: ClubEdit[] } {
  const h = read();
  return { events: h.events.filter((e) => e.personId === personId).slice().reverse(), edits: h.edits.filter((e) => e.personId === personId).slice().reverse() };
}
export function removeClubHistory(personId: string): void {
  const h = read(); write({ events: h.events.filter((e) => e.personId !== personId), edits: h.edits.filter((e) => e.personId !== personId) });
}
