/** Public entry point: `exportReport(doc, "pdf" | "docx" | "xlsx")`. */
import { buildDocx } from "./docx";
import { headerConfig } from "./header";
import { buildHtml, printHtml } from "./html";
import { blocksToRows, safeFileName, type ReportDoc } from "./model";
import { buildXlsx } from "./xlsx";

export * from "./model";
export type { Sheet, Cell } from "./xlsx";
export type ExportKind = "pdf" | "docx" | "xlsx";

export function saveBlob(blob: Blob, name: string): void {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
const MIME = { docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" } as const;

/** SVG data URI → PNG data URI through a canvas (Word cannot embed SVG reliably). */
export function svgToPng(src: string, w = 900, h = 540): Promise<string> {
  return new Promise((ok) => {
    const im = new Image();
    im.onload = () => { const c = document.createElement("canvas"); c.width = w; c.height = h; const x = c.getContext("2d"); if (!x) return ok(""); x.fillStyle = "#fff"; x.fillRect(0, 0, w, h); x.drawImage(im, 0, 0, w, h); ok(c.toDataURL("image/png")); };
    im.onerror = () => ok("");
    im.src = src;
  });
}
const isSvg = (s: string) => s.startsWith("data:image/svg");
async function rasterize(doc: ReportDoc): Promise<ReportDoc> {
  const fix = async (s: string) => (isSvg(s) ? svgToPng(s) : s);
  const blocks = await Promise.all(doc.blocks.map(async (b) => {
    if (b.k === "img") return { ...b, src: await fix(b.src) };
    if (b.k === "grid") return { ...b, items: await Promise.all(b.items.map(async (x) => ({ ...x, src: await fix(x.src) }))) };
    return b;
  }));
  return { ...doc, blocks };
}

export async function renderReport(doc: ReportDoc, kind: ExportKind): Promise<{ name: string; bytes?: Uint8Array; html?: string }> {
  const cfg = await headerConfig(doc.landscape), name = safeFileName(doc.file, undefined, kind === "pdf" ? undefined : kind);
  if (kind === "pdf") return { name, html: buildHtml(doc, cfg) };
  if (kind === "docx") return { name, bytes: await buildDocx(typeof document === "undefined" ? doc : await rasterize(doc), cfg) };
  return { name, bytes: buildXlsx(doc.sheets ?? [{ name: doc.title, rows: blocksToRows(doc.blocks), widths: [38, 18, 18, 18, 18] }]) };
}
export async function exportReport(doc: ReportDoc, kind: ExportKind): Promise<void> {
  const r = await renderReport(doc, kind);
  if (kind === "pdf") await printHtml(r.html!, r.name);
  else saveBlob(new Blob([r.bytes! as unknown as BlobPart], { type: MIME[kind] }), r.name);
}
