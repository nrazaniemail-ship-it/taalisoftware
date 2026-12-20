import { useEffect, useState } from "react";
import { Alert, Card, Table, Tag, Typography } from "antd";
import { useAuth } from "../auth/AuthProvider";
import { apiRequest } from "../lib/api";
import { useOrg } from "../portal/OrgContext";

const { Title } = Typography;
export interface SubmissionRow {
  id: string; title: string; kind: string; status: string; projectTitle: string;
  submittedAt: string; reviewNote: string | null;
}
export const STATUS: Record<string, { text: string; color: string }> = {
  pending: { text: "در انتظار بررسی مرکز", color: "gold" },
  accepted: { text: "پذیرفته‌شده", color: "green" },
  returned: { text: "برگشت‌خورده", color: "red" },
};
export const KIND: Record<string, string> = { statement: "اظهارنامه", assessment: "ارزیابی" };

export default function OrgPortalHome() {
  const { accessToken } = useAuth();
  const { orgId, org } = useOrg();
  const [rows, setRows] = useState<SubmissionRow[]>([]);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    apiRequest<SubmissionRow[]>("/org/submissions", accessToken, { orgId })
      .then((d) => { if (active) setRows(d); })
      .catch((r: unknown) => { if (active) setError(r instanceof Error ? r.message : "بارگذاری انجام نشد."); });
    return () => { active = false; };
  }, [accessToken, orgId]);
  return (
    <div>
      <Title level={3}>{org?.displayName ?? org?.legalName}</Title>
      {error && <Alert type="error" showIcon message={error} style={{ marginBottom: 16 }} />}
      <Card title="اسناد ارسال‌شده به مرکز تعالی سازمانی">
        <Table<SubmissionRow> rowKey="id" dataSource={rows} pagination={{ pageSize: 8 }} scroll={{ x: 700 }} columns={[
          { title: "عنوان", dataIndex: "title" },
          { title: "نوع", dataIndex: "kind", render: (v: string) => KIND[v] ?? v },
          { title: "پروژه", dataIndex: "projectTitle" },
          { title: "وضعیت", dataIndex: "status", render: (v: string) => <Tag color={STATUS[v]?.color}>{STATUS[v]?.text ?? v}</Tag> },
          { title: "توضیح مرکز", dataIndex: "reviewNote" },
        ]} />
      </Card>
    </div>
  );
}
