import { describe, expect, it } from "vitest";
import { appLink, invitationEmail, invitationMailto } from "./invitation";

describe("invitation e-mail", () => {
  it("includes the app link and the password in a short invitation", () => {
    const m = invitationEmail({ name: "سارا احمدی", code: "123456", portal: "club", roleLabel: "ارزیاب", link: "https://x.example/taalisoftware/" });
    expect(m.body).toContain("https://x.example/taalisoftware/");
    expect(m.body).toContain("123456");
    expect(m.body).toContain("باشگاه تعالی سازمان‌ها");
    expect(m.body).toContain("(ارزیاب)");
    expect(m.body.split("\n").length < 12).toBe(true);
  });
  it("names the Center for center invitations and builds a mailto link", () => {
    const m = invitationEmail({ name: "علی", code: "654321", portal: "center", link: "https://x.example/" });
    expect(m.subject).toContain("مرکز تعالی سازمانی");
    const url = invitationMailto("a@b.test", { name: "علی", code: "654321", portal: "center", link: "https://x.example/" });
    expect(url.startsWith("mailto:a%40b.test?subject=")).toBe(true);
    expect(decodeURIComponent(url)).toContain("https://x.example/");
  });
  it("keeps the deployment base path in the link", () => {
    expect(appLink("https://u.github.io", "/taalisoftware/")).toBe("https://u.github.io/taalisoftware/");
  });
});
