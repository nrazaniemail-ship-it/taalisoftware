/* eslint-disable @typescript-eslint/no-explicit-any */
/** Declarations (اظهارنامه) and evaluation projects (ارزیابی) defined in the old app, and the JSON documents built from them. */
import { readState } from "./legacyPeople";

export type DocKind = "statement" | "assessment";
export interface DocChoice { id: string; name: string; code: string }

export function listDocs(kind: DocKind): DocChoice[] {
  const s: any = readState();
  const list: any[] = (kind === "statement" ? s.decl : s.projects) ?? [];
  return list.filter((x) => x && x.id).map((x) => ({ id: String(x.id), name: String(x.name ?? "بدون عنوان"), code: String(x.code ?? "") }));
}

/** The same shape the old app exports, so the Center can read it. */
export function buildDoc(kind: DocKind, id: string): { fileName: string; payload: object } | null {
  const s: any = readState();
  if (kind === "statement") {
    const decl = (s.decl ?? []).find((x: any) => x && String(x.id) === id);
    if (!decl) return null;
    return { fileName: `اظهارنامه-${decl.code || id}.json`, payload: { taaliDeclaration: 1, declaration: decl, data: (s.dd ?? {})[id] ?? {} } };
  }
  const p = (s.projects ?? []).find((x: any) => x && String(x.id) === id);
  if (!p) return null;
  const ib = (s.ib ?? []).filter((b: any) => b && b.ev === id).map((b: any) => ({ b, d: (s.ibd ?? {})[b.id] }));
  return { fileName: `ارزیابی-${p.code || id}.json`, payload: { taaliProject: 1, project: p, data: (s.d ?? {})[id] ?? {}, ib } };
}
