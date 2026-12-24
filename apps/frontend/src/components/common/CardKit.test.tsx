import { render } from "@testing-library/react";
import { screen } from "@testing-library/dom";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { CardIconActions, ExportIcons } from "./CardKit";

describe("project card controls", () => {
  it("renders exports as labelled icon buttons and calls the matching handler", async () => {
    const user = userEvent.setup();
    const onPdf = vi.fn(), onWord = vi.fn(), onExcel = vi.fn();
    render(<ExportIcons onPdf={onPdf} onWord={onWord} onExcel={onExcel} />);
    await user.click(screen.getByRole("button", { name: "خروجی PDF" }));
    await user.click(screen.getByRole("button", { name: "خروجی Word" }));
    await user.click(screen.getByRole("button", { name: "خروجی Excel" }));
    expect(onPdf).toHaveBeenCalledTimes(1);
    expect(onWord).toHaveBeenCalledTimes(1);
    expect(onExcel).toHaveBeenCalledTimes(1);
  });

  it("only shows the exports that were given", () => {
    render(<ExportIcons onPdf={() => undefined} />);
    expect(screen.getByRole("button", { name: "خروجی PDF" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "خروجی Word" })).toBeNull();
  });

  it("edits directly but deletes only after confirmation", async () => {
    const user = userEvent.setup();
    const onEdit = vi.fn(), onDelete = vi.fn();
    render(<CardIconActions onEdit={onEdit} onDelete={onDelete} okText="تأیید حذف" deleteTitle="حذف شود؟" />);
    await user.click(screen.getByRole("button", { name: "ویرایش" }));
    expect(onEdit).toHaveBeenCalledTimes(1);
    await user.click(screen.getByRole("button", { name: "حذف" }));
    expect(onDelete).not.toHaveBeenCalled();
    await user.click(await screen.findByRole("button", { name: "تأیید حذف" }));
    expect(onDelete).toHaveBeenCalledTimes(1);
  });

  it("can hide the delete icon", () => {
    render(<CardIconActions onEdit={() => undefined} onDelete={() => undefined} hideDelete />);
    expect(screen.queryByRole("button", { name: "حذف" })).toBeNull();
  });
});
