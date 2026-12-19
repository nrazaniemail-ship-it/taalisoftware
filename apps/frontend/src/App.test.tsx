import { render } from "@testing-library/react";
import { screen } from "@testing-library/dom";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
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
  it("renders the shell and dashboard by default", async () => {
    render(<App />);
    expect(await screen.findByText("نرم‌افزار جامع ارزیابی تعالی")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "داشبورد" })).toBeInTheDocument();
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
  it("opens organization details from a selectable table row", async () => {
    useDesktopViewport();
    const user = userEvent.setup(); render(<App />);
    await user.click(screen.getByText("سازمان‌ها", { selector: ".ant-menu-title-content" }));
    const row = await screen.findByRole("row", { name: "مشاهده جزئیات شرکت توسعه فناوری نجات" });
    await user.click(row);
    expect(await screen.findByRole("heading", { name: "شرکت توسعه فناوری نجات" })).toBeInTheDocument();
    expect(screen.getByText("اطلاعات سازمان")).toBeInTheDocument();
  });
  it("navigates to the project launcher and opens a main project record", async () => {
    useDesktopViewport();
    const user = userEvent.setup(); render(<App />);
    await user.click(screen.getByText("پروژه‌ها", { selector: ".ant-menu-title-content" }));
    expect(await screen.findByRole("heading", { name: "پروژه‌های ارزیابی تعالی" })).toBeInTheDocument();
    await user.click(screen.getAllByRole("button", { name: /مشاهده پرونده/ })[0]);
    expect(await screen.findByRole("heading", { name: "ارزیابی تعالی سازمانی ۱۴۰۵" })).toBeInTheDocument();
    expect(screen.getByText("گردش کار هشت‌مرحله‌ای مرکز تعالی")).toBeInTheDocument();
  });
});
