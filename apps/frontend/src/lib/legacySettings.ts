/* eslint-disable @typescript-eslint/no-explicit-any */
/** Appearance / report-header / security settings of the old app, stored in its own browser storage («taali2»). */
import { mutateState, readState, STATE_KEY } from "./legacyPeople";

export const PALETTES: Record<string, [string, string]> = {
  fc: ["فیروزه‌ای (پیش‌فرض)", "#19d3a2"], ly: ["زرد کمرنگ", "#f7e08a"], lg: ["سبز کمرنگ", "#a8e0b9"], lp: ["گلی کمرنگ", "#f6b8d0"],
  lb: ["آبی کمرنگ", "#a9cdf4"], gold: ["طلایی", "#d4a843"], emerald: ["زمرد", "#2fb67c"], royal: ["سلطنتی", "#9b7bff"], graphite: ["گرافیت", "#9aa7b8"],
};
/** Built-in fonts: key → [label, css family]. */
export const FONTS: Record<string, [string, string]> = {
  vazir: ["وزیرمتن", '"Vazirmatn"'], naskh: ["نوتو نسخ", '"Noto Naskh Arabic"'], sans: ["نوتو سنس", '"Noto Sans Arabic"'], kufi: ["نوتو کوفی", '"Noto Kufi Arabic"'],
  cairo: ["کایرو", '"Cairo"'], tajawal: ["تجوال", '"Tajawal"'], tahoma: ["تاهوما (سیستم)", "Tahoma"],
  bnaz: ["بی نازنین (B Nazanin)", '"B Nazanin","B Roya",Tahoma'], broya: ["بی رویا (B Roya)", '"B Roya","B Nazanin",Tahoma'],
};
export const LAYERS: Record<string, string> = { crit: "امتیاز معیارها", done: "پیشرفت تکمیل", focus: "اولویت بهبود" };
export const HEADER_DEFAULTS = { f1: "bnaz", f2: "bnaz", f3: "bnaz", s1: 14, s2: 13, s3: 11, s4: 10, ls: 0.9, mt: 2.5, mr: 3.5, mb: 1.2, ml: 2.5, v20: 1 };

export function readP(): any {
  const p: any = readState().p ?? {};
  return {
    theme: "auto", pal: "fc", font: "vazir", px: 15, chips: "h", order: ["crit", "done", "focus"], ...p,
    fab: { book: 0, decl: 0, side: "l", ...(p.fab ?? {}) },
    lock: { on: 0, len: 4, pin: "", ...(p.lock ?? {}) },
    auto: { on: 0, min: 60, ...(p.auto ?? {}) },
    hd: { co: "", logo: "", logo2: "", tpl: "classic", size: "A4", ori: "portrait", w: 210, h: 297, col: "#1f3a8a", foot: "", pnt: "pt", pnp: "c", pnd: "fa", dt: 1, dtf: "s", asg: 1, ...HEADER_DEFAULTS, ...(p.hd ?? {}) },
  };
}
/** Sets p[path] where path is like "theme" or "hd.co" or "lock.on". */
export function setP(path: string, value: unknown): void {
  mutateState((s) => {
    const keys = path.split(".");
    let o: any = s.p;
    for (const k of keys.slice(0, -1)) { if (!o[k] || typeof o[k] !== "object") o[k] = {}; o = o[k]; }
    o[keys[keys.length - 1]] = value;
  });
}
export function resetHeaderDefaults(): void { mutateState((s) => { s.p.hd = Object.assign((s.p.hd as any) ?? {}, HEADER_DEFAULTS); }); }

/** Resize a logo like the old app (max 500px) and keep its size. */
export function saveLogo(key: "logo" | "logo2", file: File): Promise<void> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onerror = () => reject(new Error("فایل خوانده نشد."));
    r.onload = () => {
      const im = new Image();
      im.onerror = () => reject(new Error("فایل تصویر معتبر نیست."));
      im.onload = () => {
        const m = Math.min(1, 500 / Math.max(im.width, im.height)), c = document.createElement("canvas");
        c.width = Math.max(1, Math.round(im.width * m)); c.height = Math.max(1, Math.round(im.height * m));
        c.getContext("2d")?.drawImage(im, 0, 0, c.width, c.height);
        try { setP("hd." + key, c.toDataURL("image/png")); setP("hd." + key + "d", [c.width, c.height]); resolve(); } catch (e) { reject(e); }
      };
      im.src = String(r.result);
    };
    r.readAsDataURL(file);
  });
}
export function removeLogo(key: "logo" | "logo2"): void { setP("hd." + key, ""); setP("hd." + key + "d", undefined); }

// ---- backup / restore ----
const SNAP_KEY = "taali2s";
export function backupText(): string { return localStorage.getItem(STATE_KEY) ?? JSON.stringify(readState()); }
export function downloadBackup(): string {
  const d = new Date().toISOString().slice(0, 16).replace(/[-:T]/g, "");
  const name = `Taali-پشتیبان-${d}.json`;
  const url = URL.createObjectURL(new Blob([backupText()], { type: "application/json" }));
  const a = document.createElement("a"); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
  return name;
}
export function lastSnapshot(): { t: number } | null {
  try { const x = JSON.parse(localStorage.getItem(SNAP_KEY) || "null"); return x && x.s && Array.isArray(x.s.projects) ? { t: +x.t } : null; } catch { return null; }
}
/** Writes the snapshot now (same slot the old app uses for automatic backups). */
export function takeSnapshot(): void { try { localStorage.setItem(SNAP_KEY, JSON.stringify({ t: Date.now(), s: readState() })); } catch { /* storage full */ } }

function applyState(x: any): void {
  const cur = readState();
  const keepMe = cur.p?.me;
  const people: any[] = Array.isArray(x.people) ? x.people : [];
  // keep the signed-in person signed in when they exist in the restored data
  if (keepMe && people.some((q) => q && q.id === keepMe)) { x.p = x.p ?? {}; x.p.me = keepMe; }
  try { localStorage.setItem(STATE_KEY, JSON.stringify(x)); } catch { throw new Error("ذخیره‌سازی ناموفق بود (حافظه‌ی مرورگر پر است)."); }
}
export function restoreFromText(text: string): void {
  let x: any;
  try { x = JSON.parse(text.trim()); } catch { throw new Error("متن پشتیبان معتبر نیست."); }
  if (!x || typeof x !== "object" || !Array.isArray(x.projects)) throw new Error("متن پشتیبان معتبر نیست.");
  applyState(x);
}
export function restoreSnapshot(): void {
  let sn: any; try { sn = JSON.parse(localStorage.getItem(SNAP_KEY) || "null"); } catch { sn = null; }
  if (!sn || !sn.s || !Array.isArray(sn.s.projects)) throw new Error("نسخه خودکار معتبری یافت نشد.");
  applyState(sn.s);
}
