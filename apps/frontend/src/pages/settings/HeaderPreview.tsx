/* eslint-disable @typescript-eslint/no-explicit-any */
import type { CSSProperties, ReactNode } from "react";
import { familyOf } from "../../lib/useUserFonts";
import type { UserFont } from "../../lib/legacyFonts";

const SIZES: Record<string, [number, number]> = { A4: [210, 297], A3: [297, 420], A5: [148, 210], Letter: [216, 279], Legal: [216, 356] };

function page(h: any) {
  let [w, t] = h.size === "custom" ? [Math.max(60, +h.w || 210), Math.max(60, +h.h || 297)] : (SIZES[h.size] ?? SIZES.A4!);
  if (h.ori === "landscape" && w < t) [w, t] = [t, w];
  if (h.ori !== "landscape" && w > t) [w, t] = [t, w];
  const cm = (k: string, d: number) => { const v = h[k]; return Math.min(60, Math.max(3, v === undefined || v === "" || v === null || isNaN(+v) ? d : +v * 10)); };
  return { w, h: t, mt: cm("mt", 25), mr: cm("mr", 35), mb: cm("mb", 12), ml: cm("ml", 25) };
}
const pageNo = (h: any) => {
  const fa = h.pnd !== "en", d = fa ? "۱" : "1", D = fa ? "۱۰" : "10";
  return ({ n: d, p: "صفحه " + d, pt: `صفحه ${d} از ${D}`, s: `${d} / ${D}`, d: `- ${d} -` } as Record<string, string>)[h.pnt] ?? "";
};
const dateText = (h: any) => {
  if (!+h.dt) return "";
  try {
    const d = new Date();
    return h.dtf === "l" ? d.toLocaleDateString("fa-IR", { year: "numeric", month: "long", day: "numeric" }) : d.toLocaleDateString("fa-IR", { year: "numeric", month: "2-digit", day: "2-digit" });
  } catch { return ""; }
};
const lum = (x: string) => {
  let s = String(x || "").replace("#", ""); if (s.length === 3) s = s.replace(/./g, "$&$&");
  const n = parseInt(s, 16); if (isNaN(n) || s.length !== 6) return 0.2;
  return (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
};
const Logo = ({ src }: { src?: string }) => (src ? <img src={src} alt="" style={{ maxHeight: 38, maxWidth: 90, objectFit: "contain" }} /> : <span style={{ width: 1 }} />);

function Header({ h, title }: { h: any; title: string }) {
  const c0 = h.col || "#1f3a8a", l = lum(c0), c = l > 0.85 ? "#8a94a6" : c0, tc = l > 0.6 ? "#000" : "#fff";
  const hasId = !!(h.co || h.logo || h.logo2);
  const L = hasId ? <Logo src={h.logo} /> : null;
  const R = <div style={{ textAlign: "left" }}>{hasId ? <Logo src={h.logo2} /> : null}{dateText(h) && <div style={{ fontSize: 10, color: "#555" }}>{dateText(h)}</div>}</div>;
  const row: CSSProperties = { display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 };
  if (h.tpl === "none") return <h1 style={{ textAlign: "center", fontSize: 20, margin: "0 0 12px", paddingBottom: 8, borderBottom: "1px solid #000" }}>{title}</h1>;
  if (h.tpl === "band") return (
    <>
      <div style={{ ...row, background: c0, color: tc, padding: "10px 14px", borderRadius: 8 }}>{L}<div style={{ flex: 1, textAlign: "center" }}><b style={{ fontSize: 13 }}>{h.co}</b><h1 style={{ color: tc, fontSize: 18, margin: "2px 0 0" }}>{title}</h1></div>{R}</div>
      <div style={{ borderBottom: `2px solid ${c}`, margin: "8px 0 12px" }} />
    </>
  );
  if (h.tpl === "center") return (
    <div style={{ textAlign: "center", borderBottom: `2px solid ${c}`, paddingBottom: 8, marginBottom: 12 }}>
      <div style={{ textAlign: "left", fontSize: 11 }}>{dateText(h)}</div>
      <div style={{ display: "flex", justifyContent: "center", gap: 12 }}>{L}{hasId && <Logo src={h.logo2} />}</div>
      <b style={{ fontSize: 14 }}>{h.co}</b><h1 style={{ fontSize: 19, margin: "4px 0 0" }}>{title}</h1>
    </div>
  );
  if (h.tpl === "minimal") return <div style={{ ...row, borderBottom: `1px solid ${c}`, paddingBottom: 6, marginBottom: 12 }}>{L}<span style={{ fontWeight: 700, fontSize: 12 }}>{h.co}</span><h1 style={{ fontSize: 14, margin: 0 }}>{title}</h1>{R}</div>;
  return (
    <div style={{ ...row, borderBottom: `2px solid ${c}`, paddingBottom: 8, marginBottom: 12 }}>
      {L}<h1 style={{ fontSize: 18, margin: 0, textAlign: "center", flex: 1 }}>{h.co && <small style={{ display: "block", fontSize: 12, color: "#555", fontWeight: 600 }}>{h.co}</small>}{title}</h1>{R}
    </div>
  );
}

/** Live preview of the report header and page, rebuilt from the same settings the old app prints with. */
export default function HeaderPreview({ h, fonts }: { h: any; fonts: UserFont[] }) {
  const g = page(h), mw = g.w > g.h ? 440 : 270, zoom = (mw / g.w / 3.78) * 0.9;
  const ff = (k: string): CSSProperties => { const f = familyOf(h[k], fonts); return f ? { fontFamily: `${f}, Tahoma` } : {}; };
  const cells: Record<"l" | "c" | "r", ReactNode> = { l: "", c: "", r: "" };
  const pos = (h.pnp || "c") as "l" | "c" | "r", pn = pageNo(h);
  if (pn) cells[pos] = pn;
  if (h.foot) cells[pos === "c" ? "r" : "c"] = h.foot;
  const ls = +h.ls || 0.9;
  return (
    <div style={{ position: "relative", background: "#fff", color: "#111", border: "1px solid #d9e0e8", boxShadow: "0 2px 10px rgb(0 0 0 / 8%)", margin: "0 auto", aspectRatio: `${g.w}/${g.h}`, maxWidth: mw, padding: `${(g.mt / g.w) * mw}px ${(g.mr / g.w) * mw}px ${(g.mb / g.w) * mw}px ${(g.ml / g.w) * mw}px`, direction: "rtl", overflow: "hidden" }}>
      <div style={{ zoom, transformOrigin: "top right" } as CSSProperties}>
        <Header h={h} title="عنوان گزارش نمونه" />
        <h3 style={{ ...ff("f1"), fontSize: `${+h.s1 || 15}pt`, margin: "8px 0" }}>عنوان بخش (هدلاین ۱)</h3>
        <h4 style={{ ...ff("f2"), fontSize: `${+h.s2 || 12.5}pt`, margin: "6px 0" }}>زیرعنوان (هدلاین ۲)</h4>
        <p style={{ ...ff("f3"), fontSize: `${+h.s3 || 11}pt`, lineHeight: ls, margin: "4px 0" }}>متن اصلی گزارش خروجی نمونه است و برای مشاهده اثر فونت و اندازه نوشته شده است.</p>
        <table style={{ fontSize: `${+h.s4 || 10}pt`, lineHeight: ls, borderCollapse: "collapse", width: "100%" }}><tbody><tr><td style={{ border: "1px solid #999", padding: 3 }}>جدول نمونه</td><td style={{ border: "1px solid #999", padding: 3 }}>۱۲۳</td></tr></tbody></table>
      </div>
      <div style={{ fontSize: 8, display: "grid", gridTemplateColumns: "1fr 1fr 1fr", marginTop: 6, color: "#555", direction: "ltr", position: "absolute", insetInline: 6, bottom: 4 }}>
        <span style={{ textAlign: "left" }}>{cells.l}</span><span style={{ textAlign: "center" }}>{cells.c}</span><span style={{ textAlign: "right" }}>{cells.r}</span>
      </div>
    </div>
  );
}
