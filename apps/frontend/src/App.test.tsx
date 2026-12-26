import { render } from "@testing-library/react";
import { screen } from "@testing-library/dom";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("@refinedev/core", async () => {
  const actual = await vi.importActual<typeof import("@refinedev/core")>("@refinedev/core");
  return { ...actual, Refine: ({ children }: { children: React.ReactNode }) => children };
});
vi.mock("@refinedev/react-router", () => ({ default: {} }));
import App from "./App";

function useDesktopViewport() {
  vi.spyOn(window, "matchMedia").mockImplementation((query: string) => ({
    matches: query.includes("(min-width: 768px)"),
    media: query,
    onchange: null,
    addListener: () => undefined,
    removeListener: () => undefined,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    dispatchEvent: () => false,
  }));
}

describe("Application shell and routes", () => {
  beforeEach(() => {
    // the Center asks for a name + password first; the tests start already signed in
    sessionStorage.setItem("nejat.centerUser", JSON.stringify({ id: "p-1", fullName: "کارشناس نجات" }));
  });
  it("renders the shell and dashboard by default", async () => {
    render(<App />);
    expect((await screen.findAllByText("مرکز تعالی سازمانی")).length).toBeGreaterThan(0);
    expect(await screen.findByRole("heading", { name: "داشبورد" })).toBeInTheDocument();
    expect(screen.getByRole("main")).toHaveAttribute("id", "main-content");
    expect(screen.getByRole("link", { name: "رفتن به محتوای اصلی" })).toHaveAttribute("href", "#main-content");
    expect(screen.getByRole("navigation", { name: "ناوبری اصلی موبایل" })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "حساب کاربری کارشناس تعالی" })).toBeInTheDocument();
  });
  it("navigates to organizations from the application menu", async () => {
    useDesktopViewport();
    const user = userEvent.setup(); render(<App />);
    await user.click(screen.getByText("سازمان‌ها", { selector: ".ant-menu-title-content" }));
    expect(await screen.findByRole("heading", { name: "سازمان‌ها" })).toBeInTheDocument();
  });
  it("navigates to the project launcher page", async () => {
    useDesktopViewport();
    const user = userEvent.setup(); render(<App />);
    await user.click(screen.getByText("پروژه‌ها", { selector: ".ant-menu-title-content" }));
    expect(await screen.findByRole("heading", { name: "پروژه‌های ارزیابی تعالی" })).toBeInTheDocument();
  });
});
