/**
 * Declaration files: reading approaches out of an uploaded Word (.docx) declaration (old `parseDocx`)
 * and attaching an uploaded declaration file to an evaluation project (old `#fu` handlers).
 */
import { unzip } from "./report/zip";
import { mutateState, readState } from "./legacyPeople";

export interface ParsedApproach { c: number; s: number; t: string; x: string[] }
const W = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";
const LR = [/^شرح[\s\u200c]*رویکرد[\s\u200c]*و[\s\u200c]*جاری[\s\u200c]*سازی[\s\u200c]*[:：]\s*/, /^ارزیابی[\s\u200c]*و[\s\u200c]*اصلاح[\s\u200c]*[:：]\s*/, /^شواهد[\s\u200c]*تکمیلی[\s\u200c]*[:：]\s*/, /^ارتباطات[\s\u200c]*و[\s\u200c]*نتایج[\s\u200c]*کلیدی[\s\u200c]*[:：]\s*/];
const RC = /^کد[\s\u200c]*\/?[\s\u200c]*عنوان[\s\u200c]*رویکرد[\s\u200c]*[:：]\s*(\d+)\s*-\s*(\d+)\s*-\s*(\d+)\s*-?\s*([\s\S]*)$/;
const normalize = (s: string) => s.replace(/[۰-۹]/g, (c) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(c))).replace(/[٠-٩]/g, (c) => String("٠١٢٣٤٥٦٧٨٩".indexOf(c))).replace(/ي/g, "ی").replace(/ك/g, "ک");
/** Text of a paragraph or of all paragraphs inside a row (the element itself counts). */
const text = (el: Element) => {
  const ps = el.localName === "p" ? [el] : Array.from(el.getElementsByTagNameNS(W, "p"));
  return normalize(ps.map((p) => Array.from(p.getElementsByTagNameNS(W, "t")).map((t) => t.textContent ?? "").join("")).join("\n").trim());
};

export function parseDocumentXml(xml: string): ParsedApproach[] {
  const doc = new DOMParser().parseFromString(xml, "application/xml"), body = doc.getElementsByTagNameNS(W, "body")[0];
  if (!body) throw new Error("ساختار فایل Word معتبر نیست.");
  const out: ParsedApproach[] = [];
  let ctx = -1, cur: ParsedApproach | null = null;
  for (const ch of Array.from(body.children)) {
    if (ch.localName === "p") { const m = text(ch).match(/^معیار\s*(\d)/); if (m) ctx = +m[1]! - 1; }
    else if (ch.localName === "tbl") {
      for (const tr of Array.from(ch.getElementsByTagNameNS(W, "tr"))) {
        const s = text(tr), m = s.match(RC);
        if (m) { const cc = +m[3]! - 1; cur = { c: cc >= 0 && cc < 6 ? cc : ctx, s: +m[2]! - 1, t: m[4]!.trim().replace(/\s+/g, " "), x: ["", "", "", ""] }; out.push(cur); }
        else if (cur) { const c2 = cur; LR.forEach((re, j) => { if (re.test(s)) c2.x[j] = s.replace(re, "").trim(); }); }
      }
    }
  }
  return out;
}
export async function parseDocx(buf: ArrayBuffer): Promise<ParsedApproach[]> {
  const files = await unzip(buf), f = files["word/document.xml"];
  if (!f) throw new Error("ساختار فایل Word معتبر نیست.");
  return parseDocumentXml(new TextDecoder().decode(f));
}
export const isDocx = (f: File) => /\.docx$/i.test(f.name) || (f.type || "").includes("wordprocessingml");

/* ---------- uploaded declaration of an evaluation project ---------- */
export interface ProjectFile { name: string; size: number; data?: string }
export interface UploadSummary { n: number; c: number[] }
interface Proj { id: string; file?: ProjectFile; ups?: UploadSummary | null }
const projects = (s: unknown) => ((s as { projects?: Proj[] }).projects ?? []);
export const getProjectFile = (id: string): { file: ProjectFile | null; ups: UploadSummary | null } => { const p = projects(readState()).find((x) => x.id === id); return { file: p?.file ?? null, ups: p?.ups ?? null }; };
const dataUrl = (f: File) => new Promise<string>((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result)); r.onerror = () => no(r.error); r.readAsDataURL(f); });

/** Stores the file (data kept only up to 1.2 MB) and counts approaches when it is a .docx. Returns a note for the user. */
export async function attachProjectFile(id: string, f: File): Promise<string> {
  const meta: ProjectFile = { name: f.name, size: f.size };
  let note = "";
  if (f.size <= 1.2e6) meta.data = await dataUrl(f); else note = "فایل بزرگ است؛ فقط نام و مشخصات آن ثبت شد.";
  let ups: UploadSummary | null = null;
  try {
    if (/\.docx$/i.test(f.name)) { const it = await parseDocx(await f.arrayBuffer()), c = [0, 0, 0, 0, 0, 0]; it.forEach((a) => { if (a.c >= 0 && a.c < 6) c[a.c]!++; }); ups = { n: it.length, c }; }
  } catch { ups = null; }
  mutateState((s) => { const p = projects(s).find((x) => x.id === id); if (p) { p.file = meta; p.ups = ups; } });
  return note;
}
