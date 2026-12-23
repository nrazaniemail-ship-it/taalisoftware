/** Export of the project cards shown in the Center («پروژه‌های ارزیابی تعالی») — Excel / PDF / Word. */
import { toFa } from "../../legacyDecl";
import type { ReportDoc } from "../model";

export interface ProjectExportRow {
  code: string; title: string; organizationName: string; status: string; officerName: string;
  leadName: string; assessorNames: string[];
}

export function centerProjectsReport(rows: ProjectExportRow[], scope: string): ReportDoc {
  const head = ["ردیف", "کد", "عنوان پروژه", "سازمان", "وضعیت", "سرارزیاب", "ارزیابان", "مسئول تعالی سازمان"];
  return {
    title: "پروژه‌های ارزیابی تعالی", file: "پروژه-های-ارزیابی-تعالی", landscape: true,
    blocks: [
      { k: "h", level: 2, text: "پروژه‌های ارزیابی تعالی" },
      { k: "p", muted: true, text: `${scope} · ${toFa(rows.length)} پروژه` },
      { k: "table", head, widths: [0.5, 1.4, 3, 2, 1.5, 1.6, 3, 1.6], rows: rows.map((r, i) => [toFa(i + 1), r.code, r.title, r.organizationName, r.status, r.leadName || "—", r.assessorNames.join("، ") || "—", r.officerName || "—"]) },
    ],
  };
}
