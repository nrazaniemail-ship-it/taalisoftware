/** Block model → .docx (right-to-left, header table, footer with page numbers). */
import { zip } from "./zip";
import { wordFont, type HeaderConfig } from "./header";
import type { Block, ReportDoc } from "./model";

const stripCtl = (t: string) => Array.from(t).filter((ch) => { const c = ch.charCodeAt(0); return !(c <= 8 || c === 11 || c === 12 || (c >= 14 && c <= 31)); }).join("");
const xe = (s: unknown) => stripCtl(String(s ?? "")).replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]!);
const hex = (c: string) => c.replace("#", "").toUpperCase().padEnd(6, "0").slice(0, 6);
const dataUri = (s: string): { bytes: Uint8Array; ext: "png" | "jpeg" } | null => {
  const m = /^data:image\/(png|jpe?g|gif|webp);base64,(.*)$/i.exec(s); if (!m) return null;
  const ext = m[1]!.toLowerCase() === "png" ? "png" : "jpeg";
  if (!/^(png|jpe?g)$/i.test(m[1]!)) return null;
  const bin = atob(m[2]!), bytes = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return { bytes, ext };
};
/** PNG/JPEG pixel size from the file header (so images keep their ratio). */
function imageSize(b: Uint8Array, ext: string): [number, number] {
  try {
    if (ext === "png") return [(b[16]! << 24) | (b[17]! << 16) | (b[18]! << 8) | b[19]!, (b[20]! << 24) | (b[21]! << 16) | (b[22]! << 8) | b[23]!];
    let i = 2; while (i < b.length) { if (b[i] !== 0xff) { i++; continue; } const m = b[i + 1]!; if (m >= 0xc0 && m <= 0xc3) return [(b[i + 7]! << 8) | b[i + 8]!, (b[i + 5]! << 8) | b[i + 6]!]; i += 2 + ((b[i + 2]! << 8) | b[i + 3]!); }
  } catch { /* fall through */ }
  return [4, 3];
}

export async function buildDocx(doc: ReportDoc, cfg: HeaderConfig): Promise<Uint8Array> {
  const imgs: { n: number; ext: string; bytes: Uint8Array; part: "doc" | "hdr" }[] = [];
  const bodyFont = wordFont(cfg.font(3)), headFont = wordFont(cfg.font(1)), subFont = wordFont(cfg.font(2));
  const fontOf = (l: 1 | 2 | 3) => (l === 1 ? headFont : l === 2 ? subFont : bodyFont);
  const run = (t: string, o: { b?: boolean; c?: string; l?: 1 | 2 | 3; sz?: number } = {}) => {
    const f = fontOf(o.l ?? 3), sz = o.sz ?? Math.round(cfg.size(o.l ?? 3) * 2);
    return `<w:r><w:rPr><w:rFonts w:ascii="${f}" w:hAnsi="${f}" w:cs="${f}"/>${o.b ? "<w:b/><w:bCs/>" : ""}${o.c ? `<w:color w:val="${o.c}"/>` : ""}<w:sz w:val="${sz}"/><w:szCs w:val="${sz}"/><w:rtl/></w:rPr><w:t xml:space="preserve">${xe(t)}</w:t></w:r>`;
  };
  const lines = (t: string, o?: Parameters<typeof run>[1]) => String(t ?? "").split("\n").map((l, i) => (i ? "<w:r><w:br/></w:r>" : "") + run(l, o)).join("");
  const spacing = Math.round(240 * cfg.lineSpacing);
  const par = (r: string, o: { fill?: string; j?: string; pb?: boolean; keep?: boolean } = {}) => `<w:p><w:pPr><w:bidi/>${o.keep ? "<w:keepNext/>" : ""}${o.pb ? "<w:pageBreakBefore/>" : ""}${o.fill ? `<w:shd w:val="clear" w:color="auto" w:fill="${o.fill}"/>` : ""}<w:spacing w:before="60" w:after="60" w:line="${spacing}" w:lineRule="auto"/>${o.j ? `<w:jc w:val="${o.j}"/>` : ""}</w:pPr>${r}</w:p>`;
  const cell = (w: number, inner: string, fill?: string) => `<w:tc><w:tcPr><w:tcW w:w="${w}" w:type="dxa"/>${fill ? `<w:shd w:val="clear" w:color="auto" w:fill="${fill}"/>` : ""}</w:tcPr>${inner}</w:tc>`;
  const tbl = (ws: number[], rows: string[], borders = true) => `<w:tbl><w:tblPr><w:tblW w:w="${ws.reduce((a, b) => a + b, 0)}" w:type="dxa"/><w:bidiVisual/>${borders ? `<w:tblBorders>${["top", "left", "bottom", "right", "insideH", "insideV"].map((s) => `<w:${s} w:val="single" w:sz="4" w:space="0" w:color="555555"/>`).join("")}</w:tblBorders>` : ""}<w:tblLayout w:type="fixed"/></w:tblPr><w:tblGrid>${ws.map((w) => `<w:gridCol w:w="${w}"/>`).join("")}</w:tblGrid>${rows.map((r) => `<w:tr>${r}</w:tr>`).join("")}</w:tbl><w:p/>`;
  const pic = (src: string, widthPx: number, part: "doc" | "hdr" = "doc") => {
    const d = dataUri(src); if (!d) return "";
    const n = imgs.length + 1; imgs.push({ n, ext: d.ext, bytes: d.bytes, part });
    const [iw, ih] = imageSize(d.bytes, d.ext), cx = Math.round(widthPx * 9525), cy = Math.round((cx * ih) / Math.max(1, iw));
    return `<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${cx}" cy="${cy}"/><wp:docPr id="${n}" name="img${n}"/><a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="${n}" name="img${n}"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="rI${n}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>`;
  };

  const pageW = Math.round(cfg.pageMm.w * 56.7), pageH = Math.round(cfg.pageMm.h * 56.7), m = cfg.marginCm, tw = (cm: number) => Math.round(cm * 567);
  const textW = pageW - tw(m.l) - tw(m.r);
  const col = hex(cfg.color);

  /* body title; the logos/company/date go to the page header (repeated on every page) like the old Word export */
  let body = cfg.tpl === "none" ? par(run(doc.title, { b: true, l: 1, sz: 40 }), { j: "center" }) : par(run(doc.title, { b: true, l: 1, sz: 34 }), { j: "center" });
  const hasHeader = cfg.tpl !== "none" && !!(cfg.h.co || cfg.h.logo || cfg.h.logo2 || +cfg.h.dt);

  const blockXml = (b: Block): string => {
    switch (b.k) {
      case "h": return par(run(b.text, { b: true, l: b.level <= 2 ? 1 : 2, sz: b.level === 1 ? 30 : b.level === 2 ? 26 : undefined }), { keep: true });
      case "p": return par(lines(b.text, { b: b.bold, c: b.muted ? "666666" : undefined }));
      case "band": return par(run(b.text, { b: true, c: b.sub ? "000000" : "FFFFFF", l: 1 }), { fill: b.sub ? "DBE4F5" : col, keep: true });
      case "grid": {
        const w = Math.floor(textW / b.cols), rows: string[] = [];
        const cells = b.items.map((x) => cell(w, par(run(x.title, { b: true, sz: 17 }), { fill: x.accent ? "F9AB62" : "B7C5DF" }) + par(pic(x.src, b.width) || run("—"), { j: "center" })));
        for (let k = 0; k < cells.length; k += b.cols) rows.push(Array.from({ length: b.cols }, (_, j) => cells[k + j] ?? cell(w, "<w:p/>")).join(""));
        return rows.length ? tbl(Array.from({ length: b.cols }, () => w), rows) : "";
      }
      case "cover": return b.lines.map((l, i) => par(run(l.text, { b: l.bold, c: l.color, sz: Math.round((l.size ?? 14) * 2) }), { j: "center", ...(i === 0 ? { pb: false } : {}) })).join("").replace("<w:spacing w:before=\"60\"", "<w:spacing w:before=\"1600\"") + `<w:p><w:r><w:br w:type="page"/></w:r></w:p>`;
      case "pagebreak": return `<w:p><w:r><w:br w:type="page"/></w:r></w:p>`;
      case "img": return par(pic(b.src, b.width), { j: "center" });
      case "bars": {
        const ws = [Math.round(textW * 0.5), Math.round(textW * 0.25), Math.round(textW * 0.25)];
        return tbl(ws, b.rows.map((r) => cell(ws[0]!, par(run(r.name))) + cell(ws[1]!, par(run(String(Math.round(r.value * 10) / 10)), { j: "center" })) + cell(ws[2]!, par(run(String(r.max)), { j: "center" }))));
      }
      case "table": {
        const n = Math.max(b.head?.length ?? 0, ...b.rows.map((r) => r.length), 1);
        const fr = b.widths && b.widths.length === n ? b.widths : Array.from({ length: n }, () => 1), sum = fr.reduce((a, c) => a + c, 0);
        const ws = fr.map((f) => Math.max(500, Math.round((textW * f) / sum)));
        const head = b.head ? [b.head.map((t, i) => cell(ws[i]!, par(run(t, { b: true }), { j: "center" }), "E8ECF5")).join("")] : [];
        const rows = b.rows.map((r) => Array.from({ length: n }, (_, i) => cell(ws[i]!, par(lines(r[i] ?? "", { b: !!b.labelCol && i === 0 })), b.labelCol && i === 0 ? "F1F3F8" : undefined)).join(""));
        return tbl(ws, [...head, ...rows]);
      }
    }
  };
  body += doc.blocks.map(blockXml).join("");

  const hd = cfg.h, T = hd.pnt ?? "pt", hasFooter = !!(hd.foot || (T && T !== "none"));
  const fld = (ins: string) => `<w:fldSimple w:instr=" ${ins} "><w:r><w:rPr><w:sz w:val="18"/></w:rPr><w:t>1</w:t></w:r></w:fldSimple>`, P1 = fld("PAGE"), P2 = fld("NUMPAGES");
  const pnum = ({ n: P1, p: run("صفحه ", { sz: 18 }) + P1, pt: run("صفحه ", { sz: 18 }) + P1 + run(" از ", { sz: 18 }) + P2, s: P1 + run(" / ", { sz: 18 }) + P2, d: run("- ", { sz: 18 }) + P1 + run(" -", { sz: 18 }) } as Record<string, string>)[T] ?? "";
  const jc = (q: string) => ({ r: "left", c: "center", l: "right" } as Record<string, string>)[q] ?? "center", pp = hd.pnp || "c", fp = pp === "c" ? "r" : "c";
  const fpar = (q: string, c: string) => `<w:p><w:pPr><w:bidi/><w:jc w:val="${jc(q)}"/></w:pPr>${c}</w:p>`;
  const NS = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"';
  const footer = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:ftr ${NS}>${hd.foot ? fpar(fp, run(hd.foot, { sz: 18 })) : ""}${pnum ? fpar(pp, pnum) : ""}${hd.foot || pnum ? "" : "<w:p/>"}</w:ftr>`;
  let header = "";
  if (hasHeader) {
    const half = Math.floor(textW / 2), tc = (c: string) => `<w:tc><w:tcPr><w:tcW w:w="${half}" w:type="dxa"/></w:tcPr>${c}</w:tc>`;
    header = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:hdr ${NS}><w:tbl><w:tblPr><w:tblW w:w="${2 * half}" w:type="dxa"/><w:bidiVisual/><w:tblLayout w:type="fixed"/></w:tblPr><w:tblGrid><w:gridCol w:w="${half}"/><w:gridCol w:w="${half}"/></w:tblGrid><w:tr>${tc(`<w:p><w:pPr><w:bidi/></w:pPr>${cfg.h.logo ? pic(cfg.h.logo, 48, "hdr") : ""}${cfg.co ? run("  " + cfg.co, { b: true, c: col, sz: 24 }) : ""}</w:p>`)}${tc(`<w:p><w:pPr><w:bidi/><w:jc w:val="right"/></w:pPr>${cfg.h.logo2 ? pic(cfg.h.logo2, 48, "hdr") : ""}</w:p><w:p><w:pPr><w:bidi/><w:jc w:val="right"/></w:pPr>${cfg.date ? run(cfg.date, { sz: 18 }) : ""}</w:p>`)}</w:tr></w:tbl><w:p><w:pPr><w:pBdr><w:bottom w:val="single" w:sz="8" w:space="4" w:color="${col}"/></w:pBdr><w:bidi/></w:pPr></w:p></w:hdr>`;
  }
  const land = cfg.pageMm.w > cfg.pageMm.h;
  const sect = `<w:sectPr>${hasHeader ? '<w:headerReference w:type="default" r:id="rHd"/>' : ""}${hasFooter ? '<w:footerReference w:type="default" r:id="rFt"/>' : ""}<w:pgSz w:w="${pageW}" w:h="${pageH}"${land ? ' w:orient="landscape"' : ""}/><w:pgMar w:top="${tw(m.t)}" w:right="${tw(m.r)}" w:bottom="${tw(m.b)}" w:left="${tw(m.l)}" w:header="400" w:footer="400" w:gutter="0"/><w:bidi/></w:sectPr>`;
  const document = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"><w:body>${body}${sect}</w:body></w:document>`;
  const exts = [...new Set(imgs.map((i) => i.ext))];
  const imgRels = (part: "doc" | "hdr") => imgs.filter((i) => i.part === part).map((i) => `<Relationship Id="rI${i.n}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/i${i.n}.${i.ext}"/>`).join("");
  const REL = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">';
  return zip([
    { name: "[Content_Types].xml", data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>${exts.map((e) => `<Default Extension="${e}" ContentType="image/${e}"/>`).join("")}<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>${hasFooter ? '<Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/>' : ""}${hasHeader ? '<Override PartName="/word/header1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.header+xml"/>' : ""}</Types>` },
    { name: "_rels/.rels", data: `${REL}<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>` },
    { name: "word/document.xml", data: document },
    ...(hasFooter ? [{ name: "word/footer1.xml", data: footer }] : []),
    ...(hasHeader ? [{ name: "word/header1.xml", data: header }, { name: "word/_rels/header1.xml.rels", data: `${REL}${imgRels("hdr")}</Relationships>` }] : []),
    { name: "word/_rels/document.xml.rels", data: `${REL}${hasFooter ? '<Relationship Id="rFt" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer1.xml"/>' : ""}${hasHeader ? '<Relationship Id="rHd" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/header" Target="header1.xml"/>' : ""}${imgRels("doc")}</Relationships>` },
    ...imgs.map((i) => ({ name: `word/media/i${i.n}.${i.ext}`, data: i.bytes })),
  ]);
}
