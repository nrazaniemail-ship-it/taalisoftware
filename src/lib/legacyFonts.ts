/** User-added fonts, kept in the same IndexedDB («taali») the old app uses, so both always see the same fonts. */
export interface UserFont { id: string; label: string }
const DB = "taali", STORE = "f";

export function idb<T = unknown>(mode: "get" | "put" | "del", key: string, value?: unknown): Promise<T> {
  return new Promise((resolve, reject) => {
    const q = indexedDB.open(DB, 1);
    q.onupgradeneeded = () => q.result.createObjectStore(STORE);
    q.onerror = () => reject(q.error);
    q.onsuccess = () => {
      const s = q.result.transaction(STORE, mode === "get" ? "readonly" : "readwrite").objectStore(STORE);
      const r = mode === "put" ? s.put(value, key) : mode === "get" ? s.get(key) : s.delete(key);
      r.onsuccess = () => resolve(r.result as T);
      r.onerror = () => reject(r.error);
    };
  });
}

const FONT_FILE = /\.(ttf|otf|woff2?)$/i;
export const fontKey = (id: string) => "u_" + id;
export const fontFamily = (id: string) => `"UF${id}"`;

async function register(id: string, buf: ArrayBuffer): Promise<void> {
  const f = new FontFace("UF" + id, buf);
  await f.load();
  document.fonts.add(f);
}

export async function listUserFonts(): Promise<UserFont[]> {
  try { return ((await idb<UserFont[] | undefined>("get", "fontlist")) ?? []).filter((x) => x && x.id); } catch { return []; }
}
/** Registers every saved font in this page so previews can use it. */
export async function registerUserFonts(): Promise<UserFont[]> {
  const list = await listUserFonts();
  for (const x of list) {
    try { const buf = await idb<ArrayBuffer | undefined>("get", "font:" + x.id); if (buf) await register(x.id, buf.slice(0)); } catch { /* skip a broken font */ }
  }
  return list;
}

/** Minimal zip reader (stored / deflate) so font zips work without any library or network. */
export async function unzipFonts(buf: ArrayBuffer): Promise<{ name: string; data: ArrayBuffer }[]> {
  const v = new DataView(buf), u8 = new Uint8Array(buf), out: { name: string; data: ArrayBuffer }[] = [];
  let eocd = -1;
  for (let i = u8.length - 22; i >= Math.max(0, u8.length - 65557); i--) if (v.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new Error("فایل zip معتبر نیست.");
  const count = v.getUint16(eocd + 10, true);
  let p = v.getUint32(eocd + 16, true);
  const dec = new TextDecoder();
  for (let n = 0; n < count; n++) {
    if (v.getUint32(p, true) !== 0x02014b50) break;
    const method = v.getUint16(p + 10, true), csize = v.getUint32(p + 20, true);
    const nlen = v.getUint16(p + 28, true), elen = v.getUint16(p + 30, true), clen = v.getUint16(p + 32, true), off = v.getUint32(p + 42, true);
    const name = dec.decode(u8.subarray(p + 46, p + 46 + nlen));
    p += 46 + nlen + elen + clen;
    if (name.endsWith("/") || /__MACOSX|\/\./.test(name) || !FONT_FILE.test(name)) continue;
    const lnlen = v.getUint16(off + 26, true), lelen = v.getUint16(off + 28, true), start = off + 30 + lnlen + lelen;
    const raw = u8.subarray(start, start + csize);
    let data: ArrayBuffer;
    if (method === 0) data = raw.slice().buffer;
    else if (method === 8) {
      const ds = new DecompressionStream("deflate-raw");
      data = await new Response(new Blob([raw]).stream().pipeThrough(ds)).arrayBuffer();
    } else continue;
    out.push({ name: name.split("/").pop() ?? name, data });
  }
  return out;
}

/** Adds fonts from .ttf/.otf/.woff/.woff2 files or a .zip of them. Returns the number added. */
export async function importFonts(files: File[]): Promise<number> {
  const items: { name: string; data: ArrayBuffer }[] = [];
  for (const f of files) {
    if (/\.zip$/i.test(f.name)) items.push(...(await unzipFonts(await f.arrayBuffer())));
    else if (FONT_FILE.test(f.name)) items.push({ name: f.name, data: await f.arrayBuffer() });
  }
  let added = 0;
  const list = await listUserFonts();
  for (const it of items) {
    const label = it.name.replace(/\.[^.]+$/, "").replace(/_+/g, " ").trim();
    const id = Date.now().toString(36) + Math.floor(Math.random() * 999);
    try {
      await register(id, it.data.slice(0));
      await idb("put", "font:" + id, it.data);
      list.push({ id, label }); added++;
    } catch { /* not a usable font */ }
  }
  if (added) await idb("put", "fontlist", list);
  return added;
}

export async function deleteUserFont(id: string, clearUses: (key: string) => void): Promise<void> {
  const list = (await listUserFonts()).filter((x) => x.id !== id);
  await idb("put", "fontlist", list);
  await idb("del", "font:" + id);
  clearUses(fontKey(id));
}

/** Loads a Google font stylesheet once (only works online). */
export function ensureGoogleFont(key: string, spec?: string): void {
  if (!spec || document.getElementById("fnt-" + key)) return;
  const l = document.createElement("link");
  l.id = "fnt-" + key; l.rel = "stylesheet"; l.href = "https://fonts.googleapis.com/css2?family=" + spec + "&display=swap";
  document.head.appendChild(l);
}
