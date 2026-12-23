/** Block model → printable HTML (for «PDF» via the browser's print dialog). */
import { cssFont, type HeaderConfig } from "./header";
import type { Block, ReportDoc } from "./model";

const esc = (s: unknown) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
const nl = (s: string) => esc(s).replace(/\n/g, "<br>");
const lum = (x: string) => { let s = x.replace("#", ""); if (s.length === 3) s = s.replace(/./g, "$&$&"); const n = parseInt(s, 16); return isNaN(n) || s.length !== 6 ? 0.2 : (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255; };

function headerHtml(cfg: HeaderConfig, title: string): string {
  const c0 = cfg.color, l = lum(c0), c = l > 0.85 ? "#8a94a6" : c0, tc = l > 0.6 ? "#000" : "#fff", T = esc(title), co = esc(cfg.co);
  const L = cfg.logoL ? `<img src="${cfg.logoL}" alt="">` : "", R = `${cfg.logoR ? `<img src="${cfg.logoR}" alt="">` : ""}${cfg.date ? `<div class="dt">${esc(cfg.date)}</div>` : ""}`;
  if (cfg.tpl === "none") return `<h1 style="text-align:center;font-size:20px;margin:0 0 12px;padding-bottom:8px;border-bottom:1px solid #000">${T}</h1>`;
  if (cfg.tpl === "band") return `<div class="ph" style="background:${c0};color:${tc};border:0;padding:10px 14px;border-radius:8px"><div class="hl">${L}</div><div style="flex:1;text-align:center"><b style="font-size:13px">${co}</b><h1 style="color:${tc};font-size:18px;margin:2px 0 0">${T}</h1></div><div class="hl">${R}</div></div><div style="border-bottom:2px solid ${c};margin:8px 0 12px"></div>`;
  if (cfg.tpl === "center") return `<div style="text-align:center;border-bottom:2px solid ${c};padding-bottom:8px;margin-bottom:12px"><div style="text-align:left;font-size:11px">${esc(cfg.date)}</div><div class="hl" style="justify-content:center">${L}${cfg.logoR ? `<img src="${cfg.logoR}" alt="">` : ""}</div><b style="font-size:14px">${co}</b><h1 style="font-size:19px;margin:4px 0 0">${T}</h1></div>`;
  if (cfg.tpl === "minimal") return `<div class="ph" style="border-bottom:1px solid ${c}"><div class="hl">${L}</div><span style="font-weight:700;font-size:12px">${co}</span><h1 style="font-size:14px;margin:0">${T}</h1><div class="hl">${R}</div></div>`;
  return `<div class="ph" style="border-bottom:2px solid ${c}"><div class="hl">${L}</div><h1 style="flex:1;text-align:center;margin:0;font-size:18px">${co ? `<small style="display:block;font-size:12px;color:#555;font-weight:600">${co}</small>` : ""}${T}</h1><div class="hl">${R}</div></div>`;
}

function blockHtml(b: Block, cfg: HeaderConfig): string {
  switch (b.k) {
    case "h": return `<h${b.level + 1} class="h${b.level}">${esc(b.text)}</h${b.level + 1}>`;
    case "p": return `<p style="${b.bold ? "font-weight:700;" : ""}${b.muted ? "color:#666" : ""}">${nl(b.text)}</p>`;
    case "band": return `<div class="band${b.sub ? " sub" : ""}" style="${b.sub ? "" : `background:${cfg.color}`}">${esc(b.text)}</div>`;
    case "grid": return `<div style="display:grid;grid-template-columns:repeat(${b.cols},1fr);gap:8px;margin:6px 0">${b.items.map((x) => `<div style="break-inside:avoid;border:1px solid #999"><div style="padding:3px 6px;font-weight:700;font-size:9pt;background:${x.accent ? "#f9ab62" : "#b7c5df"}">${esc(x.title)}</div><div style="text-align:center"><img src="${x.src}" alt="" style="max-width:100%"></div></div>`).join("")}</div>`;
    case "cover": return `<div style="break-after:page;text-align:center;padding-top:30%">${b.lines.map((l) => `<p style="font-size:${l.size ?? 14}pt;${l.bold ? "font-weight:700;" : ""}${l.color ? `color:${l.color};` : ""}margin-top:${l.gap ?? 6}px">${esc(l.text)}</p>`).join("")}</div>`;
    case "pagebreak": return `<div style="break-after:page"></div>`;
    case "img": return `<p style="text-align:center"><img src="${b.src}" alt="" style="max-width:100%;width:${b.width}px"></p>`;
    case "bars": return `<div class="bars">${b.rows.map((r) => `<div class="br"><span>${esc(r.name)}</span><span class="bt"><i style="width:${r.max ? Math.min(100, (r.value / r.max) * 100) : 0}%"></i></span><b>${Math.round(r.value * 10) / 10}<small>/${r.max}</small></b></div>`).join("")}</div>`;
    case "table": {
      const w = b.widths, sum = w ? w.reduce((a, c) => a + c, 0) : 0;
      return `<table class="rt">${w ? `<colgroup>${w.map((x) => `<col style="width:${(x / sum) * 100}%">`).join("")}</colgroup>` : ""}${b.head ? `<thead><tr>${b.head.map((h) => `<th>${esc(h)}</th>`).join("")}</tr></thead>` : ""}<tbody>${b.rows.map((r) => `<tr>${r.map((c, i) => `<td${b.labelCol && i === 0 ? ' class="lb"' : ""}>${nl(c)}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
    }
  }
}

export function buildHtml(doc: ReportDoc, cfg: HeaderConfig): string {
  const m = cfg.marginCm, f = (l: 1 | 2 | 3) => cssFont(cfg.font(l));
  return `<!doctype html><html lang="fa" dir="rtl"><head><meta charset="utf-8"><title>${esc(doc.file)}</title><style>
@page{size:${cfg.pageMm.w}mm ${cfg.pageMm.h}mm;margin:${m.t}cm ${m.r}cm ${m.b}cm ${m.l}cm;${cfg.h.pg === 0 || cfg.h.pnt === "none" ? "" : `@bottom-center{content:"${cfg.footer ? cfg.footer.replace(/"/g, "'") + " · " : ""}" counter(page);font-size:9pt}`}}
*{box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact}
body{font-family:${f(3)};font-size:${cfg.size(3)}pt;line-height:${cfg.lineSpacing + 0.45};color:#111;margin:0}
h1,h2,.h1,.h2{font-family:${f(1)}}h3,h4,h5,.h3,.h4{font-family:${f(2)}}
h2{font-size:${cfg.size(1)}pt;margin:14px 0 6px}h3{font-size:${cfg.size(2)}pt;margin:12px 0 4px}h4,h5{font-size:${cfg.size(3)}pt;margin:8px 0 3px}
p{margin:4px 0;white-space:normal}
.ph{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:0 0 8px;margin-bottom:12px}.hl{display:flex;align-items:center;gap:8px}.hl img,.ph img{height:40px;width:auto}.dt{font-size:10px;color:#555}
.rt{width:100%;border-collapse:collapse;margin:6px 0 10px;font-size:${cfg.size(4)}pt}.rt th,.rt td{border:1px solid #555;padding:3px 6px;vertical-align:top;text-align:right}.rt th{background:#e8ecf5;text-align:center}.rt td.lb{background:#f1f3f8;font-weight:700;width:28%}
.rt tr{break-inside:avoid}
.band{color:#fff;font-weight:700;padding:5px 10px;margin:12px 0 4px;break-after:avoid}.band.sub{background:#dbe4f5;color:#000}
.bars .br{display:flex;align-items:center;gap:8px;margin:3px 0}.bars .br>span:first-child{width:30%}.bt{flex:1;height:10px;background:#fbeea0;border-radius:5px;overflow:hidden}.bt i{display:block;height:100%;background:#22c55e}
</style></head><body>${headerHtml(cfg, doc.title)}${doc.blocks.map((b) => blockHtml(b, cfg)).join("")}</body></html>`;
}

/** Opens the print dialog (user chooses «Save as PDF») on a hidden frame. */
export function printHtml(html: string, name: string): Promise<void> {
  return new Promise((ok) => {
    const f = document.createElement("iframe");
    f.setAttribute("aria-hidden", "true"); f.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0";
    document.body.appendChild(f);
    const w = f.contentWindow!, d = w.document;
    d.open(); d.write(html); d.close();
    const prev = document.title; document.title = name;
    const done = () => { document.title = prev; setTimeout(() => { f.remove(); ok(); }, 500); };
    w.addEventListener("afterprint", done, { once: true });
    setTimeout(() => { try { w.focus(); w.print(); } catch { done(); } }, 400);
  });
}
