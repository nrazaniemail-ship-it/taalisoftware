/**
 * National ID card reading (کارت ملی): image preprocessing, OCR (Tesseract.js loaded at run time from a CDN)
 * and extraction of first name / last name / national code from the recognised text.
 * The image never leaves the browser and is never stored.
 */

export interface CardResult { firstName: string; lastName: string; nationalId: string; idVerified: boolean; rawText: string }

const FA_DIGITS = "۰۱۲۳۴۵۶۷۸۹";
const AR_DIGITS = "٠١٢٣٤٥٦٧٨٩";

/** Persian/Arabic digits → 0-9, Arabic letter variants → Persian, strips bidi/zero-width marks. */
export function normalizeText(s: string): string {
  return s
    .replace(/[۰-۹]/g, (c) => String(FA_DIGITS.indexOf(c)))
    .replace(/[٠-٩]/g, (c) => String(AR_DIGITS.indexOf(c)))
    .replace(/ي/g, "ی").replace(/ك/g, "ک").replace(/ة/g, "ه")
    .replace(/\u200c|\u200d|[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, " ")
    .replace(/\r/g, "");
}

/** Iranian national code checksum. */
export function isValidNationalId(code: string): boolean {
  if (!/^\d{10}$/.test(code)) return false;
  if (/^(\d)\1{9}$/.test(code)) return false;
  let sum = 0;
  for (let i = 0; i < 9; i++) sum += Number(code[i]) * (10 - i);
  const r = sum % 11;
  const c = Number(code[9]);
  return (r < 2 && c === r) || (r >= 2 && c === 11 - r);
}

/** Finds the most plausible national code in OCR text. */
export function extractNationalId(text: string): { code: string; verified: boolean } | null {
  const t = normalizeText(text);
  const cands: string[] = [];
  for (const line of t.split("\n")) {
    // join digit groups that OCR split with spaces / dashes (e.g. "001 234567 8")
    const joined = line.replace(/(?<=\d)[\s\-.،,:]+(?=\d)/g, "");
    for (const m of joined.match(/\d{8,10}/g) ?? []) cands.push(m.length < 10 ? m.padStart(10, "0") : m);
    for (const m of line.match(/\d{8,10}/g) ?? []) cands.push(m.length < 10 ? m.padStart(10, "0") : m);
  }
  const uniq = [...new Set(cands)];
  const good = uniq.find(isValidNationalId);
  if (good) return { code: good, verified: true };
  const tenDigit = uniq.find((c) => !/^0/.test(c)) ?? uniq[0];
  return tenDigit ? { code: tenDigit, verified: false } : null;
}

const onlyPersian = (s: string) => s.replace(/[^\u0600-\u06FF\s]/g, " ").replace(/[\u0660-\u0669\u06F0-\u06F9\u060C\u061B\u061F\u066A-\u066D]/g, " ").replace(/\s+/g, " ").trim();
const LABEL_WORDS = /^(نام|خانوادگی|پدر|نام پدر|نام خانوادگی|کد|ملی|شماره|تاریخ|تولد|جمهوری|اسلامی|ایران|کارت|هوشمند|شناسه|ملی)$/;
const clean = (s: string) => onlyPersian(s).split(" ").filter((w) => w.length > 0 && !LABEL_WORDS.test(w)).join(" ");

/** Extracts first/last name using the printed labels «نام» and «نام خانوادگی». */
export function extractNames(text: string): { firstName: string; lastName: string } {
  const lines = normalizeText(text).split("\n").map((l) => l.trim()).filter(Boolean);
  let first = "", last = "";
  const take = (i: number, re: RegExp): string => {
    const m = lines[i].match(re);
    let v = m ? clean(lines[i].slice((m.index ?? 0) + m[0].length)) : "";
    if (!v) v = clean(lines[i + 1] ?? "");
    return v;
  };
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    if (!last && /نام\s*خانوادگی/.test(l)) last = take(i, /نام\s*خانوادگی\s*[:：]?/);
    else if (!first && /(^|\s)نام(?!\s*(پدر|خانوادگی))(\s|:|$)/.test(l) && !/نام\s*پدر/.test(l)) first = take(i, /(^|\s)نام(?!\s*(پدر|خانوادگی))\s*[:：]?/);
  }
  // OCR sometimes reads the label inverted ("خانوادگی نام")
  if (!last) for (let i = 0; i < lines.length; i++) if (/خانوادگی\s*نام/.test(lines[i])) { last = take(i, /خانوادگی\s*نام\s*[:：]?/); break; }
  return { firstName: first, lastName: last };
}

export function parseCardText(text: string): CardResult {
  const id = extractNationalId(text);
  const nm = extractNames(text);
  return { ...nm, nationalId: id?.code ?? "", idVerified: !!id?.verified, rawText: text };
}

/** Downscale, grayscale and contrast-stretch the photo to help OCR. */
export async function preprocessImage(blob: Blob, maxSide = 1800): Promise<HTMLCanvasElement> {
  const url = URL.createObjectURL(blob);
  try {
    const img = await new Promise<HTMLImageElement>((ok, bad) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => bad(new Error("تصویر خوانده نشد.")); i.src = url; });
    const k = Math.min(2, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
    const w = Math.max(1, Math.round(img.naturalWidth * k)), h = Math.max(1, Math.round(img.naturalHeight * k));
    const cv = document.createElement("canvas"); cv.width = w; cv.height = h;
    const cx = cv.getContext("2d", { willReadFrequently: true });
    if (!cx) throw new Error("پردازش تصویر در این مرورگر ممکن نیست.");
    cx.drawImage(img, 0, 0, w, h);
    const d = cx.getImageData(0, 0, w, h); const px = d.data;
    const hist = new Array<number>(256).fill(0);
    for (let i = 0; i < px.length; i += 4) { const g = Math.round(0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2]); px[i] = g; hist[g]++; }
    const total = w * h; let acc = 0, lo = 0, hi = 255;
    for (let v = 0; v < 256; v++) { acc += hist[v]; if (acc >= total * 0.02) { lo = v; break; } }
    acc = 0; for (let v = 255; v >= 0; v--) { acc += hist[v]; if (acc >= total * 0.02) { hi = v; break; } }
    const span = Math.max(1, hi - lo);
    for (let i = 0; i < px.length; i += 4) { const g = Math.max(0, Math.min(255, Math.round(((px[i] - lo) * 255) / span))); px[i] = px[i + 1] = px[i + 2] = g; px[i + 3] = 255; }
    cx.putImageData(d, 0, 0);
    return cv;
  } finally { URL.revokeObjectURL(url); }
}

// ---- Tesseract (runtime CDN load; not a bundled dependency) ----
const TESS_SRC = "https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js";
const LANG_PATH = "https://cdn.jsdelivr.net/npm/@tesseract.js-data/fas/4.0.0_best_int";
interface TessWorker { recognize(img: HTMLCanvasElement): Promise<{ data: { text: string } }>; terminate(): Promise<unknown> }
interface TessGlobal { createWorker(lang: string, oem: number, opts: Record<string, unknown>): Promise<TessWorker> }

function loadScript(): Promise<TessGlobal> {
  const w = window as unknown as { Tesseract?: TessGlobal };
  if (w.Tesseract) return Promise.resolve(w.Tesseract);
  return new Promise((ok, bad) => {
    const s = document.createElement("script"); s.src = TESS_SRC; s.async = true;
    s.onload = () => (w.Tesseract ? ok(w.Tesseract) : bad(new Error("کتابخانه‌ی تشخیص متن بارگذاری نشد.")));
    s.onerror = () => bad(new Error("برای نخستین بار به اینترنت نیاز است؛ کتابخانه‌ی تشخیص متن بارگذاری نشد."));
    document.head.appendChild(s);
  });
}

export async function readNationalCard(blob: Blob, onProgress?: (msg: string, pct?: number) => void): Promise<CardResult> {
  onProgress?.("در حال آماده‌سازی تصویر…", 5);
  const cv = await preprocessImage(blob);
  onProgress?.("در حال بارگذاری موتور تشخیص متن…", 15);
  const T = await loadScript();
  const worker = await T.createWorker("fas", 1, {
    langPath: LANG_PATH,
    logger: (m: { status?: string; progress?: number }) => { if (m.status === "recognizing text" && typeof m.progress === "number") onProgress?.("در حال خواندن کارت…", 40 + Math.round(m.progress * 55)); },
  });
  try {
    const r = await worker.recognize(cv);
    onProgress?.("پایان", 100);
    return parseCardText(r.data.text ?? "");
  } finally { void worker.terminate(); }
}
