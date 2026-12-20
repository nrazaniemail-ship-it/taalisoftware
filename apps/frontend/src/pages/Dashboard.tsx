import { useEffect, useState } from "react";
import { Alert, Card, Col, Row, Space, Statistic, Table, Tag, Typography } from "antd";
import { BankOutlined, CheckCircleOutlined, ClockCircleOutlined, FileTextOutlined, FolderOpenOutlined } from "@ant-design/icons";
import type { ColumnsType } from "antd/es/table";
import { useNavigate } from "react-router";
import { useAuth } from "../auth/AuthProvider";
import { apiRequest } from "../lib/api";

const { Title, Text } = Typography;

interface OrgRow { id: string; status: string }
interface ProjectRow { id: string; code: string; title: string; status: string; organizationName: string; team: unknown[] }
interface SubmissionRow {
  id: string; kind: "statement" | "assessment"; title: string; status: "pending" | "accepted" | "returned";
  organizationName: string; projectTitle: string; submittedAt: string;
}

const PROJECT_STATUS: Record<string, string> = {
  draft: "آماده شروع", statement_in_progress: "تدوین اظهارنامه", submitted: "اظهارنامه دریافت شد",
  assessment_in_progress: "در حال ارزیابی", consensus: "اجماع", completed: "تکمیل‌شده", cancelled: "لغو شده",
};
const KIND = { statement: "اظهارنامه", assessment: "گزارش ارزیابی" } as const;
const SUBMISSION_STATUS = { pending: "در انتظار بررسی", accepted: "پذیرفته‌شده", returned: "برگشت‌خورده" } as const;

const columns: ColumnsType<ProjectRow> = [
  { title: "نام پروژه", dataIndex: "title", key: "title", width: 200, render: (value: string, record) => <Space direction="vertical" size={0}><Text strong>{value}</Text><Text type="secondary" className="table-subtext">{record.code}</Text></Space> },
  { title: "سازمان", dataIndex: "organizationName", key: "organizationName", width: 180, responsive: ["xl"] },
  { title: "وضعیت", dataIndex: "status", key: "status", width: 140, responsive: ["md"], render: (value: string) => <Tag color={value === "draft" ? "default" : "processing"}>{PROJECT_STATUS[value] ?? value}</Tag> },
];

function formatMetric(value: number | string | undefined): string {
  return new Intl.NumberFormat("fa-IR").format(Number(value ?? 0));
}

function formatDate(value: string): string {
  try { return new Intl.DateTimeFormat("fa-IR", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Tehran" }).format(new Date(value)); }
  catch { return value; }
}

/** Live overview of the Center: organizations, projects and documents received from organization portals. */
export default function Dashboard() {
  const { accessToken } = useAuth();
  const navigate = useNavigate();
  const [orgs, setOrgs] = useState<OrgRow[]>([]);
  const [projects, setProjects] = useState<ProjectRow[]>([]);
  const [submissions, setSubmissions] = useState<SubmissionRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    Promise.all([
      apiRequest<OrgRow[]>("/center/organizations", accessToken),
      apiRequest<ProjectRow[]>("/center/projects", accessToken),
      apiRequest<SubmissionRow[]>("/center/submissions", accessToken),
    ]).then(([o, p, s]) => { if (active) { setOrgs(o); setProjects(p); setSubmissions(s); } })
      .catch((reason: unknown) => { if (active) setError(reason instanceof Error ? reason.message : "بارگذاری داشبورد انجام نشد."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [accessToken]);

  const open = projects.filter(item => item.status !== "cancelled" && item.status !== "completed");
  const pending = submissions.filter(item => item.status === "pending");
  const acceptedStatements = submissions.filter(item => item.kind === "statement" && item.status === "accepted").length;
  const acceptedAssessments = submissions.filter(item => item.kind === "assessment" && item.status === "accepted").length;
  const orgCount = orgs.filter(item => item.status === "active").length;

  return <div className="page-stack">
    <div className="page-heading"><div><Title level={2}>داشبورد</Title><Text type="secondary">نمای کلی سازمان‌ها، پروژه‌ها و اسناد دریافتی از درگاه سازمان‌ها</Text></div></div>
    {error && <Alert type="error" showIcon message={error} />}
    <Row gutter={[16, 16]}>
      <Col xs={24} sm={12} xl={6}><Card className="metric-card" loading={loading}><Statistic title="سازمان‌های ثبت‌شده" value={orgCount} formatter={formatMetric} prefix={<BankOutlined />} /></Card></Col>
      <Col xs={24} sm={12} xl={6}><Card className="metric-card" loading={loading}><Statistic title="پروژه‌های جاری" value={open.length} formatter={formatMetric} prefix={<FolderOpenOutlined />} /></Card></Col>
      <Col xs={24} sm={12} xl={6}><Card className="metric-card" loading={loading}><Statistic title="اسناد در انتظار بررسی" value={pending.length} formatter={formatMetric} prefix={<ClockCircleOutlined />} /><Text className="metric-note">{pending.length ? "نیازمند تصمیم کارشناس مرکز" : "موردی در صف نیست"}</Text></Card></Col>
      <Col xs={24} sm={12} xl={6}><Card className="metric-card" loading={loading}><Statistic title="اسناد پذیرفته‌شده" value={acceptedStatements + acceptedAssessments} formatter={formatMetric} prefix={<CheckCircleOutlined />} /><Text className="metric-note">{acceptedStatements} اظهارنامه · {acceptedAssessments} گزارش ارزیابی</Text></Card></Col>
    </Row>
    <Row gutter={[16, 16]}>
      <Col xs={24} xl={14}><Card title="پروژه‌های اخیر" extra={<Text type="secondary">{open.length} پروژه</Text>} className="content-card">
        <div className="table-scroll-region" role="region" aria-label="جدول پروژه‌های اخیر" tabIndex={0}>
          <Table rowKey="id" size="middle" loading={loading} columns={columns} dataSource={open.slice(0, 6)} pagination={false}
            locale={{ emptyText: "هنوز پروژه‌ای تعریف نشده است." }}
            onRow={record => ({ style: { cursor: "pointer" }, onClick: () => navigate(`/projects/${record.id}`) })} />
        </div>
      </Card></Col>
      <Col xs={24} xl={10}><Card title="آخرین اسناد دریافتی" className="content-card" loading={loading}>
        {submissions.length === 0 ? <Text type="secondary">هنوز سندی از سازمان‌ها دریافت نشده است.</Text> : <div className="activity-list">
          {submissions.slice(0, 6).map(item => <div className="activity-item" key={item.id}>
            <div className="activity-icon"><FileTextOutlined /></div>
            <div><Text strong>{KIND[item.kind]}: {item.title}</Text><div><Text type="secondary">{item.organizationName} · {SUBMISSION_STATUS[item.status]}</Text></div><Text type="secondary" className="table-subtext">{formatDate(item.submittedAt)}</Text></div>
          </div>)}
        </div>}
      </Card></Col>
    </Row>
    <Card className="welcome-strip" bordered={false}><div><Text strong>گام بعدی در مسیر تعالی</Text><div><Text type="secondary">سازمان‌ها و پروژه‌ها را تعریف کنید و اسناد رسیده از درگاه سازمان‌ها را بررسی نمایید.</Text></div></div></Card>
  </div>;
}
