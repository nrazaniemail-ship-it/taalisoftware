/** One neutral report model rendered as printable HTML (PDF), Word (.docx) and Excel (.xlsx). */
import type { Sheet } from "./xlsx";

export type Block =
  | { k: "h"; level: 1 | 2 | 3 | 4; text: string }
  | { k: "p"; text: string; bold?: boolean; muted?: boolean }
  | { k: "table"; head?: string[]; rows: string[][]; labelCol?: boolean; widths?: number[] }
  | { k: "band"; text: string; sub?: boolean }
  | { k: "bars"; rows: { name: string; value: number; max: number }[] }
  | { k: "img"; src: string; width: number }
  | { k: "grid"; cols: number; items: { title: string; accent?: boolean; src: string }[]; width: number }
  | { k: "cover"; lines: { text: string; size?: number; bold?: boolean; color?: string; gap?: number }[] }
  | { k: "pagebreak" };

export interface ReportDoc {
  /** Title shown in the header. */
  title: string;
  /** File name without extension. */
  file: string;
  blocks: Block[];
  /** Optional Excel sheets; when absent every table becomes a sheet row group on one sheet. */
  sheets?: Sheet[];
  /** Print orientation override (e.g. wide tables). */
  landscape?: boolean;
}

export const safeFileName = (title: string, code?: string, ext?: string): string =>
  ("Taali-" + title + (code ? "-" + code : "")).replace(/[^\p{L}\p{N} ._-]/gu, "").replace(/\s+/g, "_") + (ext ? "." + ext : "");

/** Fallback Excel content: every block flattened to rows on one sheet. */
export function blocksToRows(blocks: Block[]): (string | number)[][] {
  const out: (string | number)[][] = [];
  for (const b of blocks) {
    if (b.k === "h" || b.k === "band") out.push([], [b.text]);
    else if (b.k === "p") out.push([b.text]);
    else if (b.k === "table") { if (b.head) out.push(b.head); b.rows.forEach((r) => out.push(r)); out.push([]); }
    else if (b.k === "cover") b.lines.forEach((l) => out.push([l.text]));
    else if (b.k === "bars") b.rows.forEach((r) => out.push([r.name, r.value, r.max]));
  }
  return out;
}
