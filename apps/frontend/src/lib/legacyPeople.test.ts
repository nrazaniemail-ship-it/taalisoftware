import { beforeEach, describe, expect, it } from "vitest";
import * as store from "./legacyPeople";

describe("club head password", () => {
  beforeEach(() => { localStorage.clear(); sessionStorage.clear(); });
  it("gives a «مسئول باشگاه تعالی» the default password 1567 unless one is already set", () => {
    store.createFirstHead("سرارزیاب", "h@example.test", "9999");
    store.savePerson({ n: "مسئول باشگاه", r: "m", em: "m@example.test", de: 0, ee: 0 });
    const m = store.listPeople().find((x) => x.r === "m")!;
    expect(store.login(m.id, "1567")).toEqual({ ok: true });
    store.logout();
    store.setPassword(m.id, "4321");
    store.savePerson({ id: m.id, n: "مسئول باشگاه", r: "m", em: "m@example.test", de: 0, ee: 0 });
    expect(store.login(m.id, "1567").ok).toBe(false);
    expect(store.login(m.id, "4321")).toEqual({ ok: true });
  });
});
