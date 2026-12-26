import { useCallback, useEffect, useState } from "react";
import { Alert, Button, Card, Space, Table, Tag, message } from "antd";
import { DownloadOutlined, ReloadOutlined } from "@ant-design/icons";
import { useAuth } from "../../auth/AuthProvider";
import { apiRequest } from "../../lib/api";
import { toFa } from "../../lib/legacyDecl";

export function downloadText(name: string, text: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: "application/json" }));
  const a = document.createElement("a"); a.href = url; a.download = name; a.click(); URL.revokeObjectURL(url);
}
interface Row { userId: string; fullName: string; role: string; received: boolean; sentAt: string | null; summary: { score: number; completion: number; award: string; level: string } | null; hasBackup: boolean }

/** On the main project card: one line per lead assessor / assessor showing whether the evaluation report has been received. */
export default function ProjectReports({ projectId }: { projectId: string }) {
  const { accessToken } = useAuth();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [error, setError] = useState("");
  const [api, holder] = message.useMessage();
  const load = useCallback(() => { apiRequest<Row[]>(`/center/projects/${projectId}/assessor-reports`, accessToken).then(setRows).catch((e: unknown) => setError(e instanceof Error ? e.message : "بارگذاری انجام نشد.")); }, [projectId, accessToken]);
  useEffect(() => { load(); }, [load]);
  const got = rows?.filter((r) => r.received).length ?? 0;
  const get = (r: Row) => void apiRequest<{ name: string; text: string }>(`/center/projects/${projectId}/assessor-reports/${r.userId}/backup`, accessToken).then((f) => downloadText(f.name, f.text)).catch(() => api.error("فایل گزارش در دسترس نیست."));
  return (
    <Card className="content-card" title="گزارش ارزیابی ارزیابان و سرارزیاب" extra={<Space><Tag color={rows && got === rows.length ? "green" : "gold"}>{rows ? `${toFa(got)} از ${toFa(rows.length)} دریافت شده` : "…"}</Tag><Button size="small" icon={<ReloadOutlined />} aria-label="تازه‌سازی" onClick={load} /></Space>}>
      {holder}
      {error && <Alert type="error" showIcon message={error} />}
      <Table<Row> rowKey="userId" size="small" pagination={false} loading={!rows && !error} scroll={{ x: 640 }} dataSource={rows ?? []} columns={[
        { title: "نام", dataIndex: "fullName" },
        { title: "وظیفه", dataIndex: "role", render: (v: string) => (v === "lead_assessor" ? "سرارزیاب" : "ارزیاب") },
        { title: "گزارش", dataIndex: "received", render: (v: boolean) => (v ? <Tag color="green">دریافت شد</Tag> : <Tag color="red">دریافت نشده</Tag>) },
        { title: "تاریخ دریافت", dataIndex: "sentAt", render: (v: string | null) => (v ? new Date(v).toLocaleString("fa-IR") : "—") },
        { title: "امتیاز / تکمیل", key: "s", render: (_: unknown, r) => (r.summary ? `${toFa(r.summary.score)} · ${toFa(r.summary.completion)}٪${r.summary.award ? ` · ${r.summary.award}` : ""}` : "—") },
        { title: "فایل", key: "f", render: (_: unknown, r) => <Button size="small" icon={<DownloadOutlined />} disabled={!r.hasBackup} onClick={() => get(r)}>دریافت</Button> },
      ]} />
    </Card>
  );
}
