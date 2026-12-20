import { render } from "@testing-library/react";
import { screen, waitFor } from "@testing-library/dom";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";
import Organizations from "./Organizations";

const apiRequest = vi.fn();
vi.mock("../lib/api", () => ({ apiRequest: (...args: unknown[]) => apiRequest(...args) }));
vi.mock("../auth/AuthProvider", () => ({ useAuth: () => ({ accessToken: "token" }) }));

const orgs = [
  { id: "o1", code: "ORG-1", legalName: "شرکت توسعه فناوری نجات", displayName: "شرکت توسعه فناوری نجات", status: "active", projectCount: 2, industry: "فناوری اطلاعات", sizeCategory: "medium" },
  { id: "o2", code: "ORG-2", legalName: "گروه صنعتی پارس", displayName: "گروه صنعتی پارس", status: "active", projectCount: 0 },
];
const renderOrganizations = () => render(<MemoryRouter><Organizations /></MemoryRouter>);

describe("Organizations (real API)", () => {
  beforeEach(() => {
    apiRequest.mockReset();
    apiRequest.mockImplementation((_path: string, _token: string, init?: { method?: string }) => Promise.resolve(init?.method === "POST" ? {} : orgs));
  });

  it("renders the organizations returned by the Center API", async () => {
    // wide-screen columns (industry, size) are only rendered at the lg breakpoint
    const wide = vi.spyOn(window, "matchMedia").mockImplementation((query: string) => ({
      matches: query.includes("min-width"), media: query, onchange: null,
      addListener: () => undefined, removeListener: () => undefined,
      addEventListener: () => undefined, removeEventListener: () => undefined, dispatchEvent: () => false,
    }));
    renderOrganizations();
    expect(await screen.findByText("گروه صنعتی پارس")).toBeInTheDocument();
    expect(screen.getByText("شرکت توسعه فناوری نجات")).toBeInTheDocument();
    expect(screen.getByText("فناوری اطلاعات")).toBeInTheDocument();
    expect(screen.getByText("متوسط")).toBeInTheDocument();
    expect(apiRequest).toHaveBeenCalledWith("/center/organizations", "token");
    wide.mockRestore();
  });

  it("preserves native keyboard-selectable table row semantics", async () => {
    renderOrganizations();
    const row = await screen.findByRole("row", { name: "مشاهده جزئیات شرکت توسعه فناوری نجات" });
    expect(row).toHaveAttribute("tabindex", "0");
    expect(row).not.toHaveAttribute("role", "link");
  });

  it("filters by name and normalizes Arabic Yeh and Kaf", async () => {
    const user = userEvent.setup(); renderOrganizations();
    await screen.findByText("گروه صنعتی پارس");
    await user.type(screen.getByRole("textbox", { name: "جست‌وجو در سازمان‌ها" }), "پارس");
    expect(screen.queryByText("شرکت توسعه فناوری نجات")).not.toBeInTheDocument();
    await user.clear(screen.getByRole("textbox", { name: "جست‌وجو در سازمان‌ها" }));
    await user.type(screen.getByRole("textbox", { name: "جست‌وجو در سازمان‌ها" }), "فناوري");
    expect(screen.getByText("شرکت توسعه فناوری نجات")).toBeInTheDocument();
  });

  it("shows an error when loading fails", async () => {
    apiRequest.mockImplementation(() => Promise.reject(new Error("دسترسی ندارید")));
    renderOrganizations();
    expect(await screen.findByText("دسترسی ندارید")).toBeInTheDocument();
  });

  it("creates an organization through POST", async () => {
    const user = userEvent.setup(); renderOrganizations();
    await screen.findByText("گروه صنعتی پارس");
    await user.click(screen.getByRole("button", { name: /تعریف سازمان جدید/ }));
    await user.type(screen.getByLabelText("نام سازمان"), "سازمان جدید");
    await user.type(screen.getByLabelText("شناسه (کد) سازمان"), "ORG-9");
    await user.click(screen.getByRole("button", { name: "ثبت سازمان" }));
    await waitFor(() => expect(apiRequest).toHaveBeenCalledWith("/center/organizations", "token", {
      method: "POST", body: { code: "ORG-9", displayName: "سازمان جدید", legalName: undefined },
    }));
  });
});
