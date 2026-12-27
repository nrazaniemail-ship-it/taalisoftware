import { useEffect, useState } from "react";
import { Alert, Card, Col, Row, Statistic, Table, Tag, Typography } from "antd";
import { CheckCircleOutlined, ClockCircleOutlined, FileTextOutlined, RollbackOutlined, SendOutlined } from "@ant-design/icons";
import { useAuth } from "../auth/AuthProvider";
import { apiRequest } from "../lib/api";
import { listDocs } from "../lib/legacyDocs";
import { taskCount } from "../lib/legacyPeople";
import PageHeading from "../components/PageHeading";
import { useOrg } from "../portal/OrgContext";
import { usePortalUser } from "../portal/PortalUser";

const { Text } = Typography;
export interface SubmissionRow {
  id: string; title: string; kind: string; status: string; projectTitle: string;
  submittedAt: string; reviewNote: string | null;
}
export const STATUS: Record<string, { text: string; color: string }> = {
  pending: { text: "در انتظار بررسی مرکز", color: "gold" },
  accepted: { text: "پذیرفته‌شده", color: "green" },
  returned: { text: "برگشت‌خورده", color: "red" },
};
export const KIND: Record<string, string> = { statement: "اظهارنامه", assessment: "گزارش ارزیابی میدانی" };

export default function OrgPortalHome() {
  const { accessToken } = useAuth();
  const { orgId, org } = useOrg();
  const { me } = usePortalUser();
  const [rows, setRows] = useState<SubmissionRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    setLoading(true);
    apiRequest<SubmissionRow[]>("/org/submissions", accessToken, { orgId })
      .then((d) => { if (active) { setRows(d); setError(""); } })
      .catch((r: unknown) => { if (active) setError(r instanceof Error ? r.message : "بارگذاری انجام نشد."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [accessToken, orgId]);

  const count = (s: string) => rows.filter((r) => r.status === s).length;
  const declarations = listDocs("statement").length;
  const projects = listDocs("assessment").length;
  const mine = me ? taskCount(me.id) : 0;

  return (
    <div className="page-stack">
      <PageHeading title={org?.displayName ?? org?.legalName ?? "باشگاه تعالی سازمان‌ها"} subtitle="نمای کلی اسناد ارسال‌شده به مرکز تعالی سازمانی و کارهای در دست اقدام" />
      {error && <Alert type="error" showIcon message={error} />}
      <Row gutter={[16, 16]}>
        <Col xs={24} sm={12} xl={6}><Card className="metric-card" loading={loading}><Statistic title="ارسال‌شده به مرکز" value={rows.length} prefix={<SendOutlined />} /></Card></Col>
        <Col xs={24} sm={12} xl={6}><Card className="metric-card" loading={loading}><Statistic title="در انتظار بررسی" value={count("pending")} prefix={<ClockCircleOutlined />} /><Text className="metric-note">{count("pending") ? "منتظر تصمیم کارشناس مرکز" : "موردی در صف نیست"}</Text></Card></Col>
        <Col xs={24} sm={12} xl={6}><Card className="metric-card" loading={loading}><Statistic title="پذیرفته‌شده" value={count("accepted")} prefix={<CheckCircleOutlined />} /></Card></Col>
        <Col xs={24} sm={12} xl={6}><Card className="metric-card" loading={loading}><Statistic title="برگشت‌خورده" value={count("returned")} prefix={<RollbackOutlined />} /><Text className="metric-note">{count("returned") ? "نیازمند اصلاح و ارسال دوباره" : "موردی برگشت نخورده است"}</Text></Card></Col>
      </Row>
      <Row gutter={[16, 16]}>
        <Col xs={24} xl={16}>
          <Card title="اسناد ارسال‌شده به مرکز تعالی سازمانی" className="content-card" extra={<Text type="secondary">{rows.length} سند</Text>}>
            <div className="table-scroll-region" role="region" aria-label="جدول اسناد ارسال‌شده" tabIndex={0}>
              <Table<SubmissionRow> rowKey="id" size="middle" loading={loading} dataSource={rows} pagination={{ pageSize: 8, hideOnSinglePage: true }} scroll={{ x: 700 }}
                locale={{ emptyText: "هنوز سندی به مرکز ارسال نشده است." }} columns={[
                  { title: "عنوان", dataIndex: "title" },
                  { title: "نوع", dataIndex: "kind", render: (v: string) => KIND[v] ?? v },
                  { title: "پروژه", dataIndex: "projectTitle" },
                  { title: "وضعیت", dataIndex: "status", render: (v: string) => <Tag color={STATUS[v]?.color}>{STATUS[v]?.text ?? v}</Tag> },
                  { title: "توضیح مرکز", dataIndex: "reviewNote" },
                ]} />
            </div>
          </Card>
        </Col>
        <Col xs={24} xl={8}>
          <Card title="کارهای من" className="content-card">
            <div className="activity-list">
              <div className="activity-item"><div className="activity-icon"><FileTextOutlined /></div><div><Text strong>اظهارنامه‌های تعریف‌شده</Text><div><Text type="secondary">{declarations} مورد</Text></div></div></div>
              <div className="activity-item"><div className="activity-icon"><FileTextOutlined /></div><div><Text strong>پروژه‌های ارزیابی</Text><div><Text type="secondary">{projects} مورد</Text></div></div></div>
              <div className="activity-item"><div className="activity-icon"><CheckCircleOutlined /></div><div><Text strong>وظایف محول‌شده به شما</Text><div><Text type="secondary">{mine} مورد</Text></div></div></div>
            </div>
          </Card>
        </Col>
      </Row>
      <Card className="welcome-strip" bordered={false}><div><Text strong>گام بعدی در مسیر تعالی</Text><div><Text type="secondary">اظهارنامه و ارزیابی را تکمیل کنید و سند نهایی را از بخش «ارسال به مرکز تعالی» برای مرکز بفرستید.</Text></div></div></Card>
    </div>
  );
}
