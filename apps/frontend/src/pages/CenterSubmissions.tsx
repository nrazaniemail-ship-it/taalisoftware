import { useCallback, useEffect, useState } from "react";
import { Alert, Button, Input, Modal, Space, Table, Tag, Typography, message } from "antd";
import { useAuth } from "../auth/AuthProvider";
import { apiRequest } from "../lib/api";
import { useCenter } from "../components/layout/CenterContext";
import { KIND, STATUS, type SubmissionRow } from "./OrgPortalHome";

const { Title } = Typography;
type Row = SubmissionRow & { organizationName: string; projectCode: string; submittedByName: string; payloadSha256: string };

/** Center = supervising body: receives, reviews and accepts/returns organization documents. */
export default function CenterSubmissions() {
  const { accessToken } = useAuth();
  const { activeOrgId } = useCenter();
  const [rows, setRows] = useState<Row[]>([]);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const [returning, setReturning] = useState<Row | null>(null);
  const [api, holder] = message.useMessage();

  const load = useCallback(async () => {
    try { setRows(await apiRequest<Row[]>("/center/submissions", accessToken)); setError(""); }
    catch (r) { setError(r instanceof Error ? r.message : "بارگذاری انجام نشد."); }
  }, [accessToken]);
  useEffect(() => { void load(); }, [load]);

  const review = async (row: Row, decision: "accept" | "return", text?: string) => {
    try {
      await apiRequest(`/center/submissions/${row.id}/review`, accessToken, { method: "POST", body: { decision, note: text ?? null } });
      api.success(decision === "accept" ? "سند پذیرفته شد." : "سند برگردانده شد.");
      setReturning(null); setNote(""); await load();
    } catch (r) { api.error(r instanceof Error ? r.message : "ثبت بررسی انجام نشد."); }
  };

  const download = async (row: Row) => {
    try {
      const full = await apiRequest<{ payload: unknown }>(`/center/submissions/${row.id}`, accessToken);
      const url = URL.createObjectURL(new Blob([JSON.stringify(full.payload, null, 2)], { type: "application/json" }));
      const a = document.createElement("a"); a.href = url; a.download = `submission-${row.id}.json`; a.click(); URL.revokeObjectURL(url);
    } catch (r) { api.error(r instanceof Error ? r.message : "دریافت انجام نشد."); }
  };

  return (
    <div>
      {holder}
      <Title level={3}>اسناد دریافتی از سازمان‌ها</Title>
      {error && <Alert type="error" showIcon message={error} style={{ marginBottom: 16 }} />}
      <Table<Row> rowKey="id" dataSource={activeOrgId ? rows.filter((r) => (r as unknown as { organizationId?: string }).organizationId === activeOrgId) : rows} scroll={{ x: 900 }} columns={[
        { title: "سازمان", dataIndex: "organizationName" },
        { title: "پروژه", dataIndex: "projectTitle" },
        { title: "عنوان", dataIndex: "title" },
        { title: "نوع", dataIndex: "kind", render: (v: string) => KIND[v] ?? v },
        { title: "ارسال‌کننده", dataIndex: "submittedByName" },
        { title: "وضعیت", dataIndex: "status", render: (v: string) => <Tag color={STATUS[v]?.color}>{STATUS[v]?.text}</Tag> },
        { title: "عملیات", key: "a", render: (_: unknown, r) => (
          <Space>
            <Button size="small" onClick={() => void download(r)}>دریافت سند</Button>
            {r.status === "pending" && <Button size="small" type="primary" onClick={() => void review(r, "accept")}>پذیرش</Button>}
            {r.status === "pending" && <Button size="small" danger onClick={() => setReturning(r)}>برگشت</Button>}
          </Space>) },
      ]} />
      <Modal open={returning !== null} title="برگشت سند به سازمان" okText="ثبت برگشت" cancelText="انصراف" okButtonProps={{ disabled: !note.trim() }} onOk={() => returning && void review(returning, "return", note)} onCancel={() => setReturning(null)}>
        <Input.TextArea rows={4} value={note} onChange={(e) => setNote(e.target.value)} placeholder="دلیل برگشت را بنویسید" maxLength={1000} />
      </Modal>
    </div>
  );
}
