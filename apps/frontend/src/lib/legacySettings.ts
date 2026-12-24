/* eslint-disable @typescript-eslint/no-explicit-any */
/** Appearance / report-header / security settings of the old app, stored in its own browser storage («taali2»). */
import { mutateState, readState, STATE_KEY } from "./legacyPeople";
import { idb } from "./legacyFonts";

export const PALETTES: Record<string, [string, string]> = {
  fc: ["آبی مرکز (پیش‌فرض)", "#1677ff"], ly: ["زرد کمرنگ", "#f7e08a"], lg: ["سبز کمرنگ", "#a8e0b9"], lp: ["گلی کمرنگ", "#f6b8d0"],
  lb: ["آبی کمرنگ", "#a9cdf4"], gold: ["طلایی", "#d4a843"], emerald: ["زمرد", "#2fb67c"], royal: ["سلطنتی", "#9b7bff"], graphite: ["گرافیت", "#9aa7b8"],
};
/** Built-in fonts: key → [label, css family]. */
export const FONT_SPECS: Record<string, string> = {
  vazir: "Vazirmatn:wght@400;600;800", naskh: "Noto+Naskh+Arabic:wght@400;600;700", sans: "Noto+Sans+Arabic:wght@400;600;800", kufi: "Noto+Kufi+Arabic:wght@400;600;800", cairo: "Cairo:wght@400;600;800", tajawal: "Tajawal:wght@400;500;800",
  lalezar: "Lalezar", harmattan: "Harmattan:wght@400;700", mada: "Mada:wght@400;600;800", markazi: "Markazi+Text:wght@400;600;700", amiri: "Amiri:wght@400;700", scheherazade: "Scheherazade+New:wght@400;700",
  ibmplex: "IBM+Plex+Sans+Arabic:wght@400;600;700", almarai: "Almarai:wght@400;700;800", elmessiri: "El+Messiri:wght@400;600;700", changa: "Changa:wght@400;600;800", readex: "Readex+Pro:wght@400;600;700",
  lemonada: "Lemonada:wght@400;600;700", kufam: "Kufam:wght@400;600;700", alexandria: "Alexandria:wght@400;600;700", zain: "Zain:wght@400;700", reem: "Reem+Kufi:wght@400;600;700", lateef: "Lateef:wght@400;700",
  arefr: "Aref+Ruqaa:wght@400;700", nastaliq: "Noto+Nastaliq+Urdu:wght@400;700",
};
export const FONTS: Record<string, [string, string]> = {
  lalezar: ["لالزار", '"Lalezar"'], harmattan: ["هارماتان", '"Harmattan"'], mada: ["مدی", '"Mada"'], markazi: ["مرکزی تکست", '"Markazi Text"'], amiri: ["امیری", '"Amiri"'], scheherazade: ["شهرزاد نو", '"Scheherazade New"'],
  ibmplex: ["آی‌بی‌ام پلکس عربی", '"IBM Plex Sans Arabic"'], almarai: ["المرعی", '"Almarai"'], elmessiri: ["المسیری", '"El Messiri"'], changa: ["چانگا", '"Changa"'], readex: ["ریدکس پرو", '"Readex Pro"'],
  lemonada: ["لمونادا", '"Lemonada"'], kufam: ["کوفام", '"Kufam"'], alexandria: ["اسکندریه", '"Alexandria"'], zain: ["زین", '"Zain"'], reem: ["ریم کوفی", '"Reem Kufi"'], lateef: ["لطیف", '"Lateef"'],
  arefr: ["عارف رقعه", '"Aref Ruqaa"'], nastaliq: ["نوتو نستعلیق", '"Noto Nastaliq Urdu"'],
  vazir: ["وزیرمتن", '"Vazirmatn"'], naskh: ["نوتو نسخ", '"Noto Naskh Arabic"'], sans: ["نوتو سنس", '"Noto Sans Arabic"'], kufi: ["نوتو کوفی", '"Noto Kufi Arabic"'],
  cairo: ["کایرو", '"Cairo"'], tajawal: ["تجوال", '"Tajawal"'], tahoma: ["تاهوما (سیستم)", "Tahoma"],
  bnaz: ["بی نازنین (B Nazanin)", '"B Nazanin","B Roya",Tahoma'], broya: ["بی رویا (B Roya)", '"B Roya","B Nazanin",Tahoma'],
};
export const LAYERS: Record<string, string> = { crit: "امتیاز معیارها", done: "پیشرفت تکمیل", focus: "اولویت بهبود" };
export const HEADER_DEFAULTS = { f1: "bnaz", f2: "bnaz", f3: "bnaz", s1: 14, s2: 13, s3: 11, s4: 10, ls: 0.9, mt: 2.5, mr: 3.5, mb: 1.2, ml: 2.5, v20: 1 };

export function readP(): any {
  const p: any = readState().p ?? {};
  return {
    theme: "auto", navw: "r", pal: "fc", font: "tahoma", px: 15, ...p,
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
  try { window.dispatchEvent(new Event("nejat-prefs")); } catch { /* ignore */ }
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

// ---- backup folder (File System Access API; the old app reads the same saved handle) ----
export const folderSupported = () => typeof (window as any).showDirectoryPicker === "function";
export async function pickBackupFolder(): Promise<string> {
  const h = await (window as any).showDirectoryPicker({ id: "taali", mode: "readwrite", startIn: "documents" });
  await idb("put", "dir", h); setP("bkp", h.name);
  return h.name as string;
}
export async function resetBackupFolder(): Promise<void> { try { await idb("del", "dir"); } catch { /* ignore */ } setP("bkp", ""); }

// ---- backup / restore ----
const SNAP_KEY = "taali2s";
export function backupText(): string { return localStorage.getItem(STATE_KEY) ?? JSON.stringify(readState()); }
/** Saves the backup into the chosen folder («Taali» inside it) or, when none is set / allowed, downloads it. */
export async function saveBackup(): Promise<string> {
  const stamp = new Date().toISOString().slice(0, 16).replace(/[-:T]/g, "");
  const name = `Taali-پشتیبان-${stamp}.json`;
  try {
    const h: any = folderSupported() ? await idb("get", "dir") : null;
    if (h) {
      let q = await h.queryPermission({ mode: "readwrite" });
      if (q !== "granted") q = await h.requestPermission({ mode: "readwrite" });
      if (q === "granted") {
        const d = h.name === "Taali" ? h : await h.getDirectoryHandle("Taali", { create: true });
        const w = await (await d.getFileHandle(name, { create: true })).createWritable();
        await w.write(backupText()); await w.close();
        markBackup();
        return `در پوشه «${h.name === "Taali" ? "Taali" : h.name + "/Taali"}» ذخیره شد: ${name}`;
      }
    }
  } catch { /* fall back to a download */ }
  return `فایل ${downloadBackup()} دانلود شد.`;
}
/** Automatic backups: when a folder was chosen and the browser still allows writing there without a prompt, keep one rolling file in it. */
export async function saveAutoBackupToFolder(): Promise<boolean> {
  try {
    if (!folderSupported()) return false;
    const h: any = await idb("get", "dir");
    if (!h || (await h.queryPermission({ mode: "readwrite" })) !== "granted") return false;
    const d = h.name === "Taali" ? h : await h.getDirectoryHandle("Taali", { create: true });
    const w = await (await d.getFileHandle("Taali-پشتیبان-خودکار.json", { create: true })).createWritable();
    await w.write(backupText()); await w.close();
    markBackup();
    return true;
  } catch { return false; }
}
export const lastBackupAt = (): number => { try { return +(localStorage.getItem("nejat.lastBackup") || 0); } catch { return 0; } };
const markBackup = () => { try { localStorage.setItem("nejat.lastBackup", String(Date.now())); } catch { /* ignore */ } };

export function downloadBackup(): string {
  const d = new Date().toISOString().slice(0, 16).replace(/[-:T]/g, "");
  const name = `Taali-پشتیبان-${d}.json`;
  const url = URL.createObjectURL(new Blob([backupText()], { type: "application/json" }));
  const a = document.createElement("a"); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
  markBackup();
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
