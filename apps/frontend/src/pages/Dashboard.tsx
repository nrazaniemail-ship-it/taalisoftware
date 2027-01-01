import { useEffect, useState, type ReactNode } from "react";
import { Alert, Card, Col, Row, Space, Statistic, Table, Tag, Typography } from "antd";
import { ApartmentOutlined, InboxOutlined, ProjectOutlined, BankOutlined, CheckCircleOutlined, ClockCircleOutlined, FileTextOutlined, FolderOpenOutlined, TrophyOutlined } from "@ant-design/icons";
import type { ColumnsType } from "antd/es/table";
import { useNavigate } from "react-router";
import { useAuth } from "../auth/AuthProvider";
import { projectsService } from "../modules/projects";
import { organizationsService } from "../modules/organizations";
import { submissionsService } from "../modules/submissions";
import { clickableRow } from "../design-system/clickableRow";
import { useDashboardStyle } from "../lib/useDashboardStyle";
import { dashboardLayout } from "../lib/dashboardStyle";
import { HeroBanner, ProcessRoadmap, QuickActions, StatusDonut } from "../components/dashboard/DashboardWidgets";

const faNum = (v: unknown) => Number(v).toLocaleString("fa-IR");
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

function formatDate(value: string): string {
  try { return new Intl.DateTimeFormat("fa-IR", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Tehran" }).format(new Date(value)); }
  catch { return value; }
}

/** A statistic card that opens the page showing what it counts. */
function StatLink({ to, label, loading, children }: { to: string; label: string; loading: boolean; children: ReactNode }) {
  const navigate = useNavigate();
  return (
    <Card className="metric-card metric-link" loading={loading} hoverable role="link" tabIndex={0} aria-label={label}
      onClick={() => navigate(to)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); navigate(to); } }}>
      {children}
    </Card>
  );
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
      organizationsService.listAs<OrgRow>(accessToken),
      projectsService.list<ProjectRow>(accessToken),
      submissionsService.list<SubmissionRow>(accessToken),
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
  const finished = projects.filter(item => item.status === "completed").length;

  const dashStyle = useDashboardStyle();
  const ds = dashboardLayout(dashStyle);
  const countBy = (...st: string[]) => projects.filter((p) => st.includes(p.status)).length;
  const stages = [
    { label: "آماده شروع", count: countBy("draft") }, { label: "تدوین اظهارنامه", count: countBy("statement_in_progress", "submitted") },
    { label: "ارزیابی", count: countBy("assessment_in_progress") }, { label: "اجماع", count: countBy("consensus") }, { label: "نتیجه", count: finished, done: true },
  ];
  const inProgress = projects.filter((p) => p.status !== "cancelled" && p.status !== "completed" && p.status !== "draft").length;
  const notStarted = countBy("draft");

  return <div className={`page-stack dash-skin dash-skin-${dashStyle}`}>
    {ds === "b" && <HeroBanner title="مسیر تعالی، با نجات" subtitle="مدیریت چرخهٔ ارزیابی تعالی سازمان‌ها؛ از دریافت اظهارنامه تا اعلام نتیجه" actions={[
      { label: "پروژه‌ها", to: "/projects", primary: true }, { label: "اسناد دریافتی", to: "/submissions" }, { label: "مسیر تعالی", to: "/rules" }]} />}
    <div className="page-heading"><div><Title level={2}>داشبورد</Title><Text type="secondary">نمای کلی سازمان‌ها، پروژه‌ها و اسناد دریافتی از باشگاه سازمان‌ها</Text></div></div>
    {error && <Alert type="error" showIcon message={error} />}
    <Row gutter={[16, 16]}>
      <Col xs={24} sm={12} xl={{ flex: "1 1 20%" }}><StatLink to="/dash/organizations" label="سازمان‌های ثبت‌شده؛ مشاهدهٔ فهرست سازمان‌ها" loading={loading}><Statistic formatter={faNum} title="سازمان‌های ثبت‌شده" value={orgCount} prefix={<BankOutlined />} /><Text className="metric-note">مشاهدهٔ سازمان‌ها و سابقه سال‌ها ←</Text></StatLink></Col>
      <Col xs={24} sm={12} xl={{ flex: "1 1 20%" }}><StatLink to="/dash/projects" label="پروژه‌های جاری؛ مشاهدهٔ فهرست" loading={loading}><Statistic formatter={faNum} title="پروژه‌های جاری" value={open.length} prefix={<FolderOpenOutlined />} /><Text className="metric-note">مشاهدهٔ پروژه‌های جاری ←</Text></StatLink></Col>
      <Col xs={24} sm={12} xl={{ flex: "1 1 20%" }}><StatLink to="/dash/pending" label="اسناد در انتظار بررسی؛ مشاهدهٔ فهرست" loading={loading}><Statistic formatter={faNum} title="اسناد در انتظار بررسی" value={pending.length} prefix={<ClockCircleOutlined />} /><Text className="metric-note">{pending.length ? "نیازمند تصمیم کارشناس مرکز" : "موردی در صف نیست"}</Text></StatLink></Col>
      <Col xs={24} sm={12} xl={{ flex: "1 1 20%" }}><StatLink to="/dash/accepted" label="اسناد پذیرفته‌شده؛ مشاهدهٔ فهرست" loading={loading}><Statistic formatter={faNum} title="اسناد پذیرفته‌شده" value={acceptedStatements + acceptedAssessments} prefix={<CheckCircleOutlined />} /><Text className="metric-note">{faNum(acceptedStatements)} اظهارنامه · {faNum(acceptedAssessments)} گزارش ارزیابی</Text></StatLink></Col>
      <Col xs={24} sm={24} xl={{ flex: "1 1 20%" }}>
        <Card className="metric-card metric-link" loading={loading} hoverable role="link" tabIndex={0} aria-label="پروژه‌های ارزیابی تکمیل‌شده؛ مشاهدهٔ سازمان‌ها به تفکیک سطح"
          onClick={() => navigate("/completed")} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); navigate("/completed"); } }}>
          <Statistic formatter={faNum} title="پروژه‌های ارزیابی تکمیل‌شده" value={finished} prefix={<TrophyOutlined />} /><Text className="metric-note">مشاهدهٔ نمودار سطوح ←</Text>
        </Card>
      </Col>
    </Row>
    {ds !== "a" && <Row gutter={[16, 16]}>
      {ds === "b" && <Col xs={24} xl={14}><ProcessRoadmap title="نقشهٔ راه فرایند در پروژه‌ها" stages={stages} /></Col>}
      <Col xs={24} xl={ds === "b" ? 10 : 8}><StatusDonut title="وضعیت پیشرفت پروژه‌ها" caption="تکمیل‌شده" parts={[
        { label: "تکمیل‌شده", value: finished, color: "#2fa36b" }, { label: "در حال انجام", value: inProgress, color: "#1d4ed8" }, { label: "آمادهٔ شروع", value: notStarted, color: "#c3ccd6" }]} /></Col>
      {ds === "c" && <Col xs={24} xl={16}><QuickActions title="دسترسی سریع" items={[
      { label: "سازمان‌ها", to: "/organizations", icon: <ApartmentOutlined /> }, { label: "پروژه‌ها", to: "/projects", icon: <ProjectOutlined /> },
      { label: "اسناد دریافتی", to: "/submissions", icon: <InboxOutlined /> }, { label: "ارزشیابی", to: "/evaluation", icon: <CheckCircleOutlined /> }]} /></Col>}
    </Row>}
    {ds === "b" && <QuickActions title="دسترسی سریع" items={[
      { label: "سازمان‌ها", to: "/organizations", icon: <ApartmentOutlined /> }, { label: "پروژه‌ها", to: "/projects", icon: <ProjectOutlined /> },
      { label: "اسناد دریافتی", to: "/submissions", icon: <InboxOutlined /> }, { label: "ارزشیابی", to: "/evaluation", icon: <CheckCircleOutlined /> }]} />}
    <Row gutter={[16, 16]}>
      <Col xs={24} xl={14}><Card title="پروژه‌های اخیر" extra={<Text type="secondary">{faNum(open.length)} پروژه</Text>} className="content-card">
        <div className="table-scroll-region" role="region" aria-label="جدول پروژه‌های اخیر" tabIndex={0}>
          <Table rowKey="id" size="middle" loading={loading} columns={columns} dataSource={open.slice(0, 6)} pagination={false}
            locale={{ emptyText: "هنوز پروژه‌ای تعریف نشده است." }}
            onRow={record => clickableRow(`مشاهده پروژه ${record.title}`, () => navigate(`/projects/${record.id}`))} />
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
    <Card className="welcome-strip" bordered={false}><div><Text strong>گام بعدی در مسیر تعالی</Text><div><Text type="secondary">سازمان‌ها و پروژه‌ها را تعریف کنید و اسناد رسیده از باشگاه سازمان‌ها را بررسی نمایید.</Text></div></div></Card>
  </div>;
}
