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
describe("Application shell and routes", () => {
  it("renders the shell and dashboard by default", async () => {
    render(<App />);
    expect(await screen.findByText("سامانه جامع ارزیابی تعالی")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "داشبورد" })).toBeInTheDocument();
    expect(screen.getByRole("main")).toHaveAttribute("id", "main-content");
    expect(screen.getByRole("link", { name: "رفتن به محتوای اصلی" })).toHaveAttribute("href", "#main-content");
    expect(screen.getByRole("navigation", { name: "ناوبری اصلی موبایل" })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "حساب کاربری کارشناس تعالی" })).toBeInTheDocument();
  });
  it("navigates to organizations from the application menu", async () => {
    const user = userEvent.setup(); render(<App />);
    await user.click(screen.getByRole("menuitem", { name: /سازمان‌ها/ }));
    expect(await screen.findByRole("heading", { name: "سازمان‌ها" })).toBeInTheDocument();
  });
  it("opens organization details from a selectable table row", async () => {
    const user = userEvent.setup(); render(<App />);
    await user.click(screen.getByRole("menuitem", { name: /سازمان‌ها/ }));
    const row = await screen.findByRole("row", { name: "مشاهده جزئیات شرکت توسعه فناوری نجات" });
    await user.click(row);
    expect(await screen.findByRole("heading", { name: "شرکت توسعه فناوری نجات" })).toBeInTheDocument();
    expect(screen.getByText("ارزیابی تعالی سازمانی ۱۴۰۵")).toBeInTheDocument();
    expect(screen.getByText("اطلاعات سازمان")).toBeInTheDocument();
  });
  it("navigates to the project launcher", async () => {
    const user = userEvent.setup(); render(<App />);
    await user.click(screen.getByRole("menuitem", { name: /پروژه‌ها/ }));
    expect(await screen.findByRole("heading", { name: "مدیریت پروژه‌ها" })).toBeInTheDocument();
  });
});
