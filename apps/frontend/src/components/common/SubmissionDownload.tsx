import { Button, Dropdown, message } from "antd";
import { useAuth } from "../../auth/AuthProvider";
import { runReport } from "../../lib/report/run";
import { payloadReport } from "../../lib/report/reports/centerReports";
import { saveUploadedFile, type UploadedFile } from "../../lib/submissionFile";
import { submissionsService } from "../../modules/submissions";

type Fmt = "json" | "docx" | "pdf" | "file";

/** «دریافت سند» of a received document: the user picks JSON, Word or PDF (an uploaded file can also be saved as it is). */
export default function SubmissionDownload({ id, hasFile, title, fileStem, meta, size = "small" }: { id: string; hasFile?: boolean; title: string; fileStem: string; meta: Record<string, string>; size?: "small" | "middle" }) {
  const { accessToken } = useAuth();
  const [api, holder] = message.useMessage();
  const get = async (format: Fmt) => {
    try {
      const full = await submissionsService.get<{ payload: unknown; file: UploadedFile | null }>(accessToken, id);
      if (format === "file") { if (full.file) saveUploadedFile(full.file); return; }
      if (format === "json") {
        const url = URL.createObjectURL(new Blob([JSON.stringify(full.payload, null, 2)], { type: "application/json" }));
        const a = document.createElement("a"); a.href = url; a.download = `${fileStem}.json`; a.click(); URL.revokeObjectURL(url);
        return;
      }
      await runReport(() => payloadReport(title, { مشخصات: meta, محتوا: full.payload ?? "" }), format);
    } catch (e) { api.error(e instanceof Error ? e.message : "دریافت انجام نشد."); }
  };
  return (
    <>
      {holder}
      <Dropdown trigger={["click"]} menu={{ items: [
        { key: "json", label: "JSON (داده‌ها)", onClick: () => void get("json") },
        { key: "docx", label: "Word", onClick: () => void get("docx") },
        { key: "pdf", label: "PDF", onClick: () => void get("pdf") },
        ...(hasFile ? [{ key: "file", label: "فایل اصلی ارسال‌شده", onClick: () => void get("file") }] : []),
      ] }}><Button size={size}>دریافت سند</Button></Dropdown>
    </>
  );
}
