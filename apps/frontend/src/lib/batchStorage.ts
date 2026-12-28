/**
 * Long sample runs write the whole saved state hundreds of times. Doing that to the browser's storage each time
 * freezes a phone and can crash the tab. While a batch is open, writes to the given keys are held in memory and
 * written for real on `flush()` (once per cycle) and when the batch stops.
 */
export interface Batch { flush(): void; stop(): void }

export function startBatch(keys: string[]): Batch {
  const proto = Storage.prototype;
  const origGet = proto.getItem, origSet = proto.setItem, origRemove = proto.removeItem;
  const mem = new Map<string, string | null>();
  const dirty = new Set<string>();
  const mine = (k: string) => keys.includes(k);
  proto.getItem = function (this: Storage, k: string) { return mine(k) && mem.has(k) ? mem.get(k)! : origGet.call(this, k); };
  proto.setItem = function (this: Storage, k: string, v: string) { if (mine(k)) { mem.set(k, String(v)); dirty.add(k); } else origSet.call(this, k, v); };
  proto.removeItem = function (this: Storage, k: string) { if (mine(k)) { mem.set(k, null); dirty.add(k); } else origRemove.call(this, k); };
  const store = () => globalThis.localStorage;
  const flush = () => {
    for (const k of [...dirty]) {
      const v = mem.get(k);
      try { if (v === null || v === undefined) origRemove.call(store(), k); else origSet.call(store(), k, v); }
      catch { throw new Error("ذخیره‌سازی ناموفق بود (حافظهٔ مرورگر پر است)؛ تعداد سال یا شرکت را کمتر کنید یا نمونه‌کارهای قبلی را حذف کنید."); }
      dirty.delete(k);
    }
  };
  return {
    flush,
    stop() {
      try { flush(); }
      finally { proto.getItem = origGet; proto.setItem = origSet; proto.removeItem = origRemove; mem.clear(); }
    },
  };
}
