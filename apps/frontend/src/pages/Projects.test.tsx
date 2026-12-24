import { render } from "@testing-library/react";
import { screen, waitFor, within } from "@testing-library/dom";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter, Route, Routes } from "react-router";
import Projects from "./Projects";

const apiRequest = vi.fn();
vi.mock("../lib/api", () => ({ apiRequest: (...args: unknown[]) => apiRequest(...args) }));
vi.mock("../auth/AuthProvider", () => ({ useAuth: () => ({ accessToken: "token" }) }));

const project = {
  id: "p1", code: "PRJ-AAAAA", title: "ارزیابی تعالی سازمان الف", status: "draft",
  organizationId: "o1", organizationName: "سازمان الف", modelTitle: "الگوی تعالی", modelVersion: "1",
  team: [
    { userId: "u1", fullName: "سرارزیاب یک", role: "lead_assessor" },
    { userId: "u2", fullName: "ارزیاب دو", role: "assessor" },
  ],
};

function mockApi() {
  apiRequest.mockImplementation((path: string, _token: string, init?: { method?: string }) => {
    if (path === "/center/projects" && !init?.method) return Promise.resolve([project]);
    if (path === "/center/organizations") return Promise.resolve([{ id: "o1", code: "A", displayName: "سازمان الف", status: "active" }]);
    if (path === "/center/directory") return Promise.resolve([]);
    return Promise.resolve({});
  });
}

describe("Project Launcher (real API)", () => {
  beforeEach(() => { apiRequest.mockReset(); mockApi(); });

  it("renders projects returned by the Center API with their teams", async () => {
    render(<MemoryRouter><Projects /></MemoryRouter>);
    expect(await screen.findByText("ارزیابی تعالی سازمان الف")).toBeInTheDocument();
    expect(screen.getByText("پروژه‌های در دسترس")).toBeInTheDocument();
    expect(screen.getByText(/سرارزیاب یک/)).toBeInTheDocument();
    expect(apiRequest).toHaveBeenCalledWith("/center/projects", "token");
  });

  it("shows an error when the API fails", async () => {
    apiRequest.mockImplementation(() => Promise.reject(new Error("دسترسی ندارید")));
    render(<MemoryRouter><Projects /></MemoryRouter>);
    expect(await screen.findByText("دسترسی ندارید")).toBeInTheDocument();
  });

  it("opens project creation", async () => {
    const user = userEvent.setup();
    render(<MemoryRouter><Projects /></MemoryRouter>);
    await screen.findByText("ارزیابی تعالی سازمان الف");
    await user.click(screen.getByRole("button", { name: /ایجاد پروژه جدید/ }));
    expect(screen.getByRole("dialog")).toHaveTextContent("ایجاد پروژه ارزیابی تعالی");
  });

  it("renames a project through PATCH", async () => {
    const user = userEvent.setup();
    render(<MemoryRouter><Projects /></MemoryRouter>);
    await screen.findByText("ارزیابی تعالی سازمان الف");
    await user.click(screen.getByRole("button", { name: "ویرایش" }));
    const title = screen.getByLabelText("عنوان پروژه");
    expect(title).toHaveValue("ارزیابی تعالی سازمان الف");
    await user.clear(title);
    await user.type(title, "عنوان جدید");
    await user.click(screen.getByRole("button", { name: "ذخیره" }));
    await waitFor(() => expect(apiRequest).toHaveBeenCalledWith(
      "/center/projects/p1", "token", { method: "PATCH", body: { title: "عنوان جدید" } }));
  });

  it("cancels a draft project only after confirmation", async () => {
    const user = userEvent.setup();
    render(<MemoryRouter><Projects /></MemoryRouter>);
    const card = (await screen.findByText("ارزیابی تعالی سازمان الف")).closest(".project-card") as HTMLElement;
    await user.click(within(card).getByRole("button", { name: "لغو" }));
    expect(apiRequest).not.toHaveBeenCalledWith("/center/projects/p1/cancel", expect.anything(), expect.anything());
    await user.click(screen.getByRole("button", { name: "لغو پروژه" }));
    await waitFor(() => expect(apiRequest).toHaveBeenCalledWith(
      "/center/projects/p1/cancel", "token", { method: "POST", body: {} }));
  });

  it("shows the organization's logo and excellence officer on the card and opens a person's profile from a name", async () => {
    const user = userEvent.setup();
    apiRequest.mockImplementation((path: string, _token: string, init?: { method?: string }) => {
      if (path === "/center/projects" && !init?.method) return Promise.resolve([{ ...project, organizationLogo: "data:image/png;base64,iVBORw0KGgo=", officer: { userId: "u9", fullName: "رضا مرادی" } }]);
      if (path === "/center/organizations") return Promise.resolve([{ id: "o1", code: "A", displayName: "سازمان الف", status: "active" }]);
      return Promise.resolve([]);
    });
    render(
      <MemoryRouter initialEntries={["/"]}>
        <Routes><Route path="/" element={<Projects />} /><Route path="/directory/:id" element={<p>صفحه پروفایل</p>} /></Routes>
      </MemoryRouter>,
    );
    const card = (await screen.findByText("ارزیابی تعالی سازمان الف")).closest(".project-card") as HTMLElement;
    expect(within(card).getByAltText("آرم سازمان الف")).toBeInTheDocument();
    await user.click(within(card).getByRole("link", { name: /پروفایل مسئول تعالی: رضا مرادی/ }));
    expect(await screen.findByText("صفحه پروفایل")).toBeInTheDocument();
  });

  it("offers per-card and whole-list exports as icons", async () => {
    render(<MemoryRouter><Projects /></MemoryRouter>);
    const card = (await screen.findByText("ارزیابی تعالی سازمان الف")).closest(".project-card") as HTMLElement;
    expect(within(card).getByRole("button", { name: "خروجی PDF" })).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "خروجی Excel" }).length).toBeGreaterThanOrEqual(2);
  });
});
