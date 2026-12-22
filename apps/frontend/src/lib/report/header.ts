/* eslint-disable @typescript-eslint/no-explicit-any */
/** Header design (settings → «طراحی سربرگ») in a form usable by every renderer. */
import { FONTS, readP } from "../legacySettings";

const SIZES: Record<string, [number, number]> = { A4: [210, 297], A3: [297, 420], A5: [148, 210], Letter: [216, 279], Legal: [216, 356] };
export interface HeaderConfig {
  h: any; co: string; color: string; tpl: string; logoL: string; logoR: string; date: string; footer: string;
  pageMm: { w: number; h: number }; marginCm: { t: number; r: number; b: number; l: number };
  font: (level: 1 | 2 | 3) => string; size: (level: 1 | 2 | 3 | 4) => number; lineSpacing: number;
}
const wordFont = (k: string | undefined) => (k && FONTS[k] ? FONTS[k]![1].split(",")[0]!.replace(/"/g, "").trim() : "Tahoma");
const cssFont = (k: string | undefined) => (k && FONTS[k] ? FONTS[k]![1] : "Tahoma");
export { wordFont, cssFont };

export async function headerConfig(landscape?: boolean): Promise<HeaderConfig> {
  const h = readP().hd, hasId = !!(h.co || h.logo || h.logo2);
  let logoL = h.logo || "", logoR = h.logo2 || "";
  if (!hasId) { const d = await import("../../assets/defaultLogos"); logoL = d.LOGO_LEFT; logoR = d.LOGO_RIGHT; }
  let [w, t] = h.size === "custom" ? [Math.max(60, +h.w || 210), Math.max(60, +h.h || 297)] : (SIZES[h.size] ?? SIZES.A4!);
  const land = landscape || h.ori === "landscape";
  if (land && w < t) [w, t] = [t, w]; if (!land && w > t) [w, t] = [t, w];
  const cm = (k: string, d: number) => { const v = h[k]; return v === undefined || v === "" || v === null || isNaN(+v) ? d : Math.min(6, Math.max(0.3, +v)); };
  let date = "";
  if (+h.dt) { try { const d = new Date(); date = h.dtf === "l" ? d.toLocaleDateString("fa-IR", { year: "numeric", month: "long", day: "numeric" }) : d.toLocaleDateString("fa-IR", { year: "numeric", month: "2-digit", day: "2-digit" }); } catch { /* no date */ } }
  return {
    h, co: h.co || "", color: h.col || "#1f3a8a", tpl: h.tpl || "classic", logoL, logoR, date, footer: h.foot || "",
    pageMm: { w, h: t }, marginCm: { t: cm("mt", 2.5), r: cm("mr", 3.5), b: cm("mb", 1.2), l: cm("ml", 2.5) },
    font: (l) => h["f" + l] || "bnaz", size: (l) => +h["s" + l] || ({ 1: 14, 2: 13, 3: 11, 4: 10 } as const)[l], lineSpacing: Math.min(2, Math.max(0.7, +h.ls || 0.9)),
  };
}
