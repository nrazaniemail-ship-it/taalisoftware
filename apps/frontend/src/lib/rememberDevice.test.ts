import { beforeEach, describe, expect, it } from "vitest";
import { demoRequest } from "./demoApi";
import * as store from "./legacyPeople";
import { forgetRemembered, getRemembered, newDeviceToken, saveRemembered } from "./rememberDevice";

interface Gate { id: string; deviceToken?: string }

describe("ورود خودکار (به‌خاطر سپردن دستگاه)", () => {
  beforeEach(() => { localStorage.clear(); sessionStorage.clear(); });
  it("device storage keeps only the id and the token", () => {
    expect(newDeviceToken().length >= 32).toBe(true);
    saveRemembered("club", { personId: "x", token: "t" });
    expect(getRemembered("club")).toEqual({ personId: "x", token: "t" });
    expect(getRemembered("center")).toBe(null);
    forgetRemembered("club");
    expect(getRemembered("club")).toBe(null);
  });
  it("Club: token signs in, is refused when revoked or after a password change", () => {
    store.createFirstHead("سرارزیاب", "h@example.test", "9999");
    const h = store.listPeople().find((x) => x.r === "h")!;
    expect(store.login(h.id, "9999")).toEqual({ ok: true });
    const t = store.issueDeviceToken(h.id);
    store.logout();
    expect(store.loginWithToken(h.id, "wrong")).toBe(false);
    expect(store.loginWithToken(h.id, t)).toBe(true);
    expect(store.currentUser()?.id).toBe(h.id);
    store.logout();
    store.revokeDeviceToken(h.id, t);
    expect(store.loginWithToken(h.id, t)).toBe(false);
    const t2 = store.issueDeviceToken(h.id);
    store.setPassword(h.id, "8888");
    expect(store.loginWithToken(h.id, t2)).toBe(false);
  });
  it("Center: remember token resumes; password change and logout revoke it", async () => {
    const a = await demoRequest<Gate>("/center/directory", { method: "POST", body: { fullName: "ارزیاب خودکار", email: "auto@example.test", directoryType: "assessor" } });
    const issued = await demoRequest<{ code: string }>(`/center/directory/${a.id}/credentials/issue`, { method: "POST", body: {} });
    const plain = await demoRequest<Gate>("/center/gate/login", { method: "POST", body: { personId: a.id, password: issued.code } });
    expect(plain.deviceToken).toBe(undefined);
    const r = await demoRequest<Gate>("/center/gate/login", { method: "POST", body: { personId: a.id, password: issued.code, remember: true } });
    expect(typeof r.deviceToken).toBe("string");
    const back = await demoRequest<Gate>("/center/gate/resume", { method: "POST", body: { personId: a.id, token: r.deviceToken } });
    expect(back.id).toBe(a.id);
    await expect(demoRequest("/center/gate/resume", { method: "POST", body: { personId: a.id, token: "nope" } })).rejects.toThrow();
    await demoRequest("/center/gate/logout", { method: "POST", body: { personId: a.id, token: r.deviceToken } });
    await expect(demoRequest("/center/gate/resume", { method: "POST", body: { personId: a.id, token: r.deviceToken } })).rejects.toThrow();
    const r2 = await demoRequest<Gate>("/center/gate/login", { method: "POST", body: { personId: a.id, password: issued.code, remember: true } });
    await demoRequest("/center/gate/password", { method: "POST", body: { personId: a.id, oldPassword: issued.code, newPassword: "7777" } });
    await expect(demoRequest("/center/gate/resume", { method: "POST", body: { personId: a.id, token: r2.deviceToken } })).rejects.toThrow();
  });
});
