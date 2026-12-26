import { useEffect, useState } from "react";
import { Alert, Button, Card, Empty, Space, Table, message } from "antd";
import { DownloadOutlined, EyeOutlined } from "@ant-design/icons";
import { useAuth } from "../../auth/AuthProvider";
import { apiRequest } from "../../lib/api";
import { exportReport, type ReportDoc } from "../../lib/report";
import { payloadReport } from "../../lib/report/reports/centerReports";
import { saveUploadedFile, type UploadedFile } from "../../lib/submissionFile";

interface Sub { id: string; kind: string; title: string; status: string; submittedAt: string; submittedByName: string }
const SUB_STATUS: Record<string, string> = { pending: "در انتظار بررسی", accepted: "پذیرفته‌شده", returned: "برگشت‌خورده" };

/** Opens / saves a report document as PDF (the browser's print dialog → «Save as PDF»). */
export async function openPdf(doc: ReportDoc): Promise<void> { await exportReport(doc, "pdf"); }

/** The organisation's declaration file(s) of the project: view or download as PDF. */
export default function DeclarationPanel({ projectId }: { projectId: string }) {
  const { accessToken } = useAuth();
  const [subs, setSubs] = useState<Sub[] | null>(null);
  const [error, setError] = useState("");
  const [api, holder] = message.useMessage();
  useEffect(() => {
    let live = true;
    apiRequest<Sub[]>(`/center/submissions?projectId=${projectId}`, accessToken)
      .then((r) => { if (live) setSubs(r.filter((x) => x.kind === "statement" && x.status === "accepted")); })
      .catch((e: unknown) => { if (live) { setSubs([]); setError(e instanceof Error ? e.message : "بارگذاری انجام نشد."); } });
    return () => { live = false; };
  }, [projectId, accessToken]);
  const open = (s: Sub) => void apiRequest<{ payload: unknown; file: UploadedFile | null }>(`/center/submissions/${s.id}`, accessToken)
    .then((f) => (f.file ? saveUploadedFile(f.file) : openPdf(payloadReport(s.title, f.payload))))
    .catch(() => api.error("باز کردن اظهارنامه انجام نشد."));
  return (
    <Card className="content-card" size="small" title="📑 اظهارنامهٔ سازمان (منبع ارزیابی)">
      {holder}
      {error && <Alert type="error" showIcon message={error} />}
      {subs && subs.length === 0 && !error && <Empty description="اظهارنامه‌ی پذیرفته‌شده‌ای برای این پروژه وجود ندارد؛ ارزیابی پس از پذیرش اظهارنامه توسط مرکز آغاز می‌شود." />}
      {subs && subs.length > 0 && (
        <Table<Sub> rowKey="id" size="small" pagination={false} scroll={{ x: 520 }} dataSource={subs} columns={[
          { title: "عنوان", dataIndex: "title" }, { title: "ارسال‌کننده", dataIndex: "submittedByName" },
          { title: "تاریخ", dataIndex: "submittedAt", render: (v: string) => new Date(v).toLocaleDateString("fa-IR") },
          { title: "وضعیت", dataIndex: "status", render: (v: string) => SUB_STATUS[v] ?? v },
          { title: "فایل PDF", key: "f", render: (_: unknown, s) => (
            <Space>
              <Button size="small" icon={<EyeOutlined />} onClick={() => open(s)}>مشاهده</Button>
              <Button size="small" icon={<DownloadOutlined />} onClick={() => open(s)}>دانلود</Button>
            </Space>) },
        ]} />
      )}
    </Card>
  );
}
