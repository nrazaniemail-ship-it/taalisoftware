import { message } from "antd";
import { exportReport, saveBlob, type ExportKind, type ReportDoc } from "./index";
import { evaluationBooklet, evaluationReport, projectBackup } from "./reports/evaluation";

/** Builds and saves/prints a report, showing a short progress / error message. */
export async function runReport(build: () => ReportDoc | null | Promise<ReportDoc | null>, kind: ExportKind): Promise<void> {
  const key = "report-export";
  try {
    const doc = await build();
    if (!doc) { void message.error("پروژه پیدا نشد."); return; }
    void message.loading({ content: kind === "pdf" ? "آماده‌سازی چاپ…" : "در حال ساخت فایل…", key, duration: 0 });
    await exportReport(doc, kind);
    void message.success({ content: kind === "pdf" ? "پنجرهٔ چاپ باز شد؛ «ذخیره به‌صورت PDF» را انتخاب کنید." : "فایل ساخته شد.", key, duration: 3 });
  } catch (e) {
    void message.error({ content: e instanceof Error ? e.message : "ساخت خروجی انجام نشد.", key, duration: 5 });
  }
}

export type EvalExport = "xl" | "pdf" | "rdoc" | "pbk";
export async function runEvalExport(kind: EvalExport, id: string): Promise<void> {
  if (kind === "pbk") {
    const b = projectBackup(id);
    if (!b) { void message.error("پروژه پیدا نشد."); return; }
    saveBlob(new Blob([b.text], { type: "application/json" }), b.name);
    return;
  }
  await runReport(() => (kind === "rdoc" ? evaluationBooklet(id) : evaluationReport(id)), kind === "xl" ? "xlsx" : kind === "pdf" ? "pdf" : "docx");
}
