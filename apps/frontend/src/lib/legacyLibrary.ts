/**
 * «کتابخانه من»: file metadata in `lib` of the «taali2» storage, file bytes in the old app's IndexedDB
 * (database `taali`, store `f`), so files uploaded in either version show up in both.
 */
import { persianDate } from "./legacyDecl";
import { mutateState, readState } from "./legacyPeople";

export interface LibFile { id: string; name: string; size: number; type: string; t: string }
type Raw = Record<string, unknown> & { lib?: LibFile[] };

const idb = <T,>(mode: "get" | "put" | "del", key: string, value?: Blob): Promise<T | undefined> => new Promise((ok, no) => {
  const q = indexedDB.open("taali", 1);
  q.onupgradeneeded = () => { q.result.createObjectStore("f"); };
  q.onerror = () => no(q.error);
  q.onsuccess = () => {
    const s = q.result.transaction("f", mode === "get" ? "readonly" : "readwrite").objectStore("f");
    const r = mode === "put" ? s.put(value as Blob, key) : mode === "get" ? s.get(key) : s.delete(key);
    r.onsuccess = () => ok(r.result as T | undefined);
    r.onerror = () => no(r.error);
  };
});

export const listLibrary = (): LibFile[] => { const l = (readState() as Raw).lib; return Array.isArray(l) ? l.filter((x) => x && typeof x === "object") : []; };
export async function addLibraryFile(f: File): Promise<void> {
  const id = "f" + Date.now() + Math.random().toString(36).slice(2, 6);
  await idb("put", id, f);
  mutateState((s) => { const r = s as unknown as Raw; r.lib = [{ id, name: f.name || "file", size: f.size, type: f.type || "", t: persianDate() }, ...(Array.isArray(r.lib) ? r.lib : [])]; });
}
export const readLibraryFile = (id: string): Promise<Blob | undefined> => idb<Blob>("get", id);
export async function removeLibraryFile(id: string): Promise<void> {
  try { await idb("del", id); } catch { /* the metadata is removed anyway */ }
  mutateState((s) => { const r = s as unknown as Raw; r.lib = (Array.isArray(r.lib) ? r.lib : []).filter((x) => x.id !== id); });
}
