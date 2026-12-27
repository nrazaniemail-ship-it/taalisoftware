import { useCallback, useEffect, useState } from "react";
import { Alert, Button, Card, Space, Table, Tag, message } from "antd";
import { DownloadOutlined, ReloadOutlined } from "@ant-design/icons";
import { useAuth } from "../../auth/AuthProvider";
import { apiRequest } from "../../lib/api";
import { toFa } from "../../modules/declarations";
import type { ReportDoc } from "../../lib/report/model";
import { openPdf } from "./DeclarationPanel";
import { projectsService } from "../../modules/projects";
import { COLORS } from "../../design-system/tokens";

interface Row {
  userId: string; fullName: string; role: string;
  received: boolean; sentAt: string | null; summary: { score: number; completion: number; award: string; level: string } | null; hasFeedbackDoc: boolean;
  evalApplies: boolean; evalReceived: boolean; evalSentAt: string | null;
}
const GREEN = { background: COLORS.success, borderColor: COLORS.success, color: "#fff" } as const;

/** On the main project card: one line per lead assessor / assessor showing whether the feedback report (and, for the lead, the evaluation report) was received. */
export default function ProjectReports({ projectId }: { projectId: string }) {
  const { accessToken } = useAuth();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [error, setError] = useState("");
  const [api, holder] = message.useMessage();
  const load = useCallback(() => { projectsService.assessorReports<Row>(accessToken, projectId).then(setRows).catch((e: unknown) => setError(e instanceof Error ? e.message : "بارگذاری انجام نشد.")); }, [projectId, accessToken]);
  useEffect(() => { load(); }, [load]);
  const got = rows?.filter((r) => r.received).length ?? 0;
  const open = (url: string) => void apiRequest<{ doc: ReportDoc }>(url, accessToken).then((f) => openPdf(f.doc)).catch(() => api.error("گزارش در دسترس نیست."));
  return (
    <Card className="content-card" title="گزارش ارزیابی ارزیابان و سرارزیاب" extra={<Space><Tag color={rows && got === rows.length ? "green" : "gold"}>{rows ? `${toFa(got)} از ${toFa(rows.length)} گزارش ارزیابی دریافت شده` : "…"}</Tag><Button size="small" icon={<ReloadOutlined />} aria-label="تازه‌سازی" onClick={load} /></Space>}>
      {holder}
      {error && <Alert type="error" showIcon message={error} />}
      <Table<Row> rowKey="userId" size="small" pagination={false} loading={!rows && !error} scroll={{ x: 820 }} dataSource={rows ?? []} columns={[
        { title: "نام", dataIndex: "fullName" },
        { title: "وظیفه", dataIndex: "role", render: (v: string) => (v === "lead_assessor" ? "سرارزیاب" : "ارزیاب") },
        { title: "گزارش ارزیابی", dataIndex: "received", render: (v: boolean) => (v ? <Tag color="green">دریافت شد</Tag> : <Tag color="red">دریافت نشده</Tag>) },
        { title: "گزارش ارزشیابی", key: "ev", render: (_: unknown, r) => (r.evalApplies ? (r.evalReceived ? <Tag color="green">دریافت شد</Tag> : <Tag color="red">دریافت نشده</Tag>) : "—") },
        { title: "تاریخ دریافت", dataIndex: "sentAt", render: (v: string | null) => (v ? new Date(v).toLocaleString("fa-IR") : "—") },
        { title: "امتیاز / تکمیل", key: "s", render: (_: unknown, r) => (r.summary ? `${toFa(r.summary.score)} · ${toFa(r.summary.completion)}٪${r.summary.award ? ` · ${r.summary.award}` : ""}` : "—") },
        { title: "فایل", key: "f", render: (_: unknown, r) => (
          <Space wrap>
            <Button size="small" icon={<DownloadOutlined />} style={r.hasFeedbackDoc ? GREEN : undefined} disabled={!r.hasFeedbackDoc} onClick={() => open(`/center/projects/${projectId}/assessor-reports/${r.userId}/feedback`)}>دریافت ارزیابی</Button>
            {r.evalApplies && <Button size="small" icon={<DownloadOutlined />} style={r.evalReceived ? GREEN : undefined} disabled={!r.evalReceived} onClick={() => open(`/center/projects/${projectId}/evaluation-report`)}>دریافت ارزشیابی</Button>}
          </Space>) },
      ]} />
    </Card>
  );
}
