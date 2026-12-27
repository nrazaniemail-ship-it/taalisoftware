import { render } from "@testing-library/react";
import { screen, within } from "@testing-library/dom";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";
import CompletedProjects from "./CompletedProjects";

const apiRequest = vi.fn();
vi.mock("../lib/api", () => ({ apiRequest: (...args: unknown[]) => apiRequest(...args) }));
vi.mock("../auth/AuthProvider", () => ({ useAuth: () => ({ accessToken: "token" }) }));

const project = (id: string, org: string, status: string, result?: object) => ({ id, code: id, title: `ارزیابی ${org}`, status, organizationName: org, ...(result ? { result } : {}) });
const data = [
  project("a", "سازمان زرین", "completed", { level: "m", score: 742, enablers: 380, results: 362, kpPct: 58 }),
  project("b", "سازمان سیمین", "completed", { level: "m", score: 655, enablers: 330, results: 325, kpPct: 46 }),
  project("c", "سازمان ستاره", "completed", { level: "m", score: 462, enablers: 240, results: 222, kpPct: 40 }),
  project("d", "سازمان گواهی", "completed", { level: "c", score: 72 }),
  project("e", "سازمان جاری", "assessment_in_progress"),
];
const renderPage = () => render(<MemoryRouter initialEntries={["/completed"]}><Routes><Route path="/completed" element={<CompletedProjects />} /><Route path="/projects/:id" element={<div>پرونده پروژه</div>} /><Route path="/" element={<div>داشبورد</div>} /></Routes></MemoryRouter>);

describe("CompletedProjects", () => {
  beforeEach(() => { apiRequest.mockReset(); apiRequest.mockResolvedValue(data); });

  it("groups finished projects by the level reached and leaves running ones out", async () => {
    renderPage();
    const gold = await screen.findByRole("region", { name: "تندیس زرین" });
    expect(within(gold).getByText("سازمان زرین")).toBeInTheDocument();
    expect(within(screen.getByRole("region", { name: "تندیس سیمین" })).getByText("سازمان سیمین")).toBeInTheDocument();
    expect(within(screen.getByRole("region", { name: "تقدیرنامه ۵ ستاره" })).getByText("سازمان ستاره")).toBeInTheDocument();
    expect(within(screen.getByRole("region", { name: "گواهینامه تعهد به تعالی" })).getByText("سازمان گواهی")).toBeInTheDocument();
    expect(screen.queryByText("سازمان جاری")).not.toBeInTheDocument();
  });

  it("shows the current year first and each earlier year on its own button", async () => {
    const user = userEvent.setup();
    apiRequest.mockResolvedValue([
      { ...project("PRJ-1405-001", "سازمان امسال", "completed", { level: "m", score: 742, enablers: 380, results: 362, kpPct: 58 }) },
      { ...project("PRJ-1404-002", "سازمان پارسال", "completed", { level: "m", score: 655, enablers: 330, results: 325, kpPct: 46 }) },
    ]);
    renderPage();
    expect(await screen.findByText("سازمان امسال")).toBeInTheDocument();
    expect(screen.queryByText("سازمان پارسال")).not.toBeInTheDocument();
    await user.click(screen.getByText(/۱۴۰۴/, { selector: ".ant-radio-button-wrapper span" }));
    expect(await screen.findByText("سازمان پارسال")).toBeInTheDocument();
    expect(screen.queryByText("سازمان امسال")).not.toBeInTheDocument();
  });

  it("counts statue and star organizations and opens the project on click", async () => {
    const user = userEvent.setup();
    renderPage();
    const metric = async (title: string) => (await screen.findByText(title)).closest(".metric-card") as HTMLElement;
    expect(await metric("سازمان‌های تندیس‌گیر")).toHaveTextContent("۲");
    expect(await metric("سازمان‌های ستاره‌گیر (تقدیرنامه)")).toHaveTextContent("۱");
    await user.click(screen.getByRole("button", { name: /سازمان زرین/ }));
    expect(await screen.findByText("پرونده پروژه")).toBeInTheDocument();
  });
});
