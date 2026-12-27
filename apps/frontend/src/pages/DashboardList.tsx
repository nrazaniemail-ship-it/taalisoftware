import { useEffect, useMemo, useState } from "react";
import { Alert, Avatar, Button, Card, Progress, Table, Tag, Typography } from "antd";
import { ArrowRightOutlined, BankOutlined } from "@ant-design/icons";
import type { ColumnsType } from "antd/es/table";
import { useNavigate, useParams } from "react-router";
import { useAuth } from "../auth/AuthProvider";
import YearButtons from "../components/common/YearButtons";
import { faYear, jalaliYear, yearsOf } from "../lib/years";
import { KIND, STATUS } from "./OrgPortalHome";
import ActiveStatusTag from "../design-system/ActiveStatusTag";
import { projectsService } from "../modules/projects";
import { organizationsService } from "../modules/organizations";
import { submissionsService } from "../modules/submissions";
import { clickableRow } from "../design-system/clickableRow";

const { Title, Text } = Typography;
const fa = (n: number | string) => String(n).replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[Number(d)]!);
const SIZE: Record<string, string> = { small: "کوچک", medium: "متوسط", large: "بزرگ" };
const PROJECT_STATUS: Record<string, string> = {
  draft: "آماده شروع", statement_in_progress: "تدوین اظهارنامه", submitted: "اظهارنامه دریافت شد",
  assessment_in_progress: "در حال ارزیابی", consensus: "اجماع", completed: "تکمیل‌شده", cancelled: "لغو شده",
};
interface OrgRow { id: string; code: string; displayName: string; status: string; industry?: string | null; sizeCategory?: string | null; logo?: string | null; projectCount: number; registeredYear?: number; excellenceOfficer?: { fullName: string } | null }
interface ProjectRow { id: string; code: string; title: string; status: string; organizationName: string; progress?: number; team: { role: string; fullName: string }[] }
interface SubRow { id: string; kind: string; title: string; status: string; organizationName: string; projectId: string; projectTitle: string; submittedAt: string; submittedByName: string }

const fmtDate = (v: string) => { try { return new Intl.DateTimeFormat("fa-IR", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Tehran" }).format(new Date(v)); } catch { return v; } };

const META = {
  organizations: { title: "سازمان‌های ثبت‌شده", sub: "سازمان‌های ثبت‌شده در مرکز تعالی سازمانی، با سابقهٔ سال‌های گذشته" },
  projects: { title: "پروژه‌های جاری", sub: "پروژه‌های ارزیابی که هنوز تکمیل یا لغو نشده‌اند" },
  pending: { title: "اسناد در انتظار بررسی", sub: "اسنادی که از سازمان‌ها رسیده و منتظر تصمیم مسئول یا کارشناس مرکز است" },
  accepted: { title: "اسناد پذیرفته‌شده", sub: "اسناد پذیرفته‌شده در پروژه‌های سازمان‌ها" },
} as const;
type Kind = keyof typeof META;

function OrganizationsView({ rows }: { rows: OrgRow[] }) {
  const navigate = useNavigate();
  const [year, setYear] = useState(0);
  const years = useMemo(() => yearsOf(rows.map((r) => r.registeredYear ?? jalaliYear())), [rows]);
  const counts = useMemo(() => { const c: Record<number, number> = {}; for (const r of rows) { const y = r.registeredYear ?? jalaliYear(); c[y] = (c[y] ?? 0) + 1; } return c; }, [rows]);
  const shown = year === 0 ? rows : rows.filter((r) => (r.registeredYear ?? jalaliYear()) === year);
  const columns: ColumnsType<OrgRow> = [
    { title: "آرم", dataIndex: "logo", key: "logo", width: 64, responsive: ["md"], render: (v?: string | null) => (v ? <Avatar shape="square" src={v} alt="" /> : <Avatar shape="square" icon={<BankOutlined />} />) },
    { title: "نام سازمان", dataIndex: "displayName", key: "n", render: (v: string, r) => <><Text strong>{v}</Text><br /><Text type="secondary" className="table-subtext">{r.code}</Text></> },
    { title: "صنعت", dataIndex: "industry", key: "i", responsive: ["md"], render: (v?: string | null) => v || "—" },
    { title: "اندازه", dataIndex: "sizeCategory", key: "s", responsive: ["lg"], render: (v?: string | null) => (v && SIZE[v]) || "—" },
    { title: "مسئول تعالی", key: "o", responsive: ["lg"], render: (_: unknown, r) => r.excellenceOfficer?.fullName ?? "—" },
    { title: "پروژه‌ها", dataIndex: "projectCount", key: "p", align: "center", render: (v: number) => fa(v) },
    { title: "سال ثبت", dataIndex: "registeredYear", key: "y", responsive: ["md"], render: (v?: number) => fa(v ?? jalaliYear()) },
    { title: "وضعیت", dataIndex: "status", key: "st", render: (v: string) => <ActiveStatusTag status={v} /> },
  ];
  return (
    <>
      <Card className="content-card" size="small" title="سابقهٔ سال‌ها">
        <YearButtons withAll years={years} value={year} onChange={setYear} counts={counts} />
        <Text type="secondary" className="table-subtext" style={{ display: "block", marginTop: 8 }}>{year === 0 ? "همهٔ سازمان‌های ثبت‌شده." : `سازمان‌های ثبت‌شده در سال ${faYear(year)}.`} برای دیدن هر سال روی دکمهٔ آن بزنید.</Text>
      </Card>
      <Card className="content-card" title={`${fa(shown.length)} سازمان`}>
        <Table<OrgRow> rowKey="id" columns={columns} dataSource={shown} pagination={{ pageSize: 10, showSizeChanger: false }} locale={{ emptyText: "سازمانی در این سال ثبت نشده است." }}
          onRow={(r) => clickableRow(`مشاهده جزئیات ${r.displayName}`, () => navigate(`/organizations/${r.id}`))} />
      </Card>
    </>
  );
}

function ProjectsView({ rows }: { rows: ProjectRow[] }) {
  const navigate = useNavigate();
  const columns: ColumnsType<ProjectRow> = [
    { title: "پروژه", dataIndex: "title", key: "t", render: (v: string, r) => <><Text strong>{v}</Text><br /><Text type="secondary" className="table-subtext">{r.code}</Text></> },
    { title: "سازمان", dataIndex: "organizationName", key: "o", responsive: ["md"] },
    { title: "سرارزیاب", key: "l", responsive: ["lg"], render: (_: unknown, r) => r.team.find((m) => m.role === "lead_assessor")?.fullName ?? "—" },
    { title: "وضعیت", dataIndex: "status", key: "s", render: (v: string) => <Tag color={v === "draft" ? "default" : "processing"}>{PROJECT_STATUS[v] ?? v}</Tag> },
    { title: "پیشرفت", dataIndex: "progress", key: "p", width: 160, render: (v?: number) => <Progress percent={v ?? 0} size="small" format={(x) => `${fa(x ?? 0)}٪`} /> },
    { title: "", key: "a", width: 90, render: (_: unknown, r) => <Button size="small" type="primary" onClick={(e) => { e.stopPropagation(); navigate(`/projects/${r.id}`); }}>ورود</Button> },
  ];
  return <Card className="content-card" title={`${fa(rows.length)} پروژه`}><Table<ProjectRow> rowKey="id" columns={columns} dataSource={rows} pagination={{ pageSize: 10, showSizeChanger: false }} locale={{ emptyText: "پروژهٔ جاری وجود ندارد." }} onRow={(r) => clickableRow(`مشاهده پروژه ${r.title}`, () => navigate(`/projects/${r.id}`))} /></Card>;
}

function DocsView({ rows, pending }: { rows: SubRow[]; pending: boolean }) {
  const navigate = useNavigate();
  const columns: ColumnsType<SubRow> = [
    { title: "سازمان", dataIndex: "organizationName", key: "o" },
    { title: "پروژه", dataIndex: "projectTitle", key: "p", responsive: ["lg"] },
    { title: "نوع", dataIndex: "kind", key: "k", render: (v: string) => KIND[v] ?? v },
    { title: "عنوان", dataIndex: "title", key: "t", responsive: ["md"] },
    { title: "ارسال‌کننده", dataIndex: "submittedByName", key: "b", responsive: ["lg"] },
    { title: "تاریخ", dataIndex: "submittedAt", key: "d", responsive: ["md"], render: (v: string) => fmtDate(v) },
    { title: "وضعیت", dataIndex: "status", key: "s", render: (v: string) => <Tag color={STATUS[v]?.color}>{STATUS[v]?.text ?? v}</Tag> },
    { title: "", key: "a", width: 130, render: (_: unknown, r) => <Button size="small" type={pending ? "primary" : "default"} onClick={(e) => { e.stopPropagation(); navigate(`/projects/${r.projectId}`); }}>{pending ? "بررسی در پرونده" : "پرونده پروژه"}</Button> },
  ];
  return (
    <Card className="content-card" title={`${fa(rows.length)} سند`} extra={<Button type="link" onClick={() => navigate("/submissions")}>همهٔ اسناد دریافتی</Button>}>
      <Table<SubRow> rowKey="id" columns={columns} dataSource={rows} pagination={{ pageSize: 10, showSizeChanger: false }} locale={{ emptyText: pending ? "سندی در صف بررسی نیست." : "هنوز سندی پذیرفته نشده است." }} />
    </Card>
  );
}

/** What each dashboard card counts: organizations (with yearly history), running projects, documents waiting for review and accepted documents. */
export default function DashboardList() {
  const { kind } = useParams();
  const { accessToken } = useAuth();
  const navigate = useNavigate();
  const [orgs, setOrgs] = useState<OrgRow[]>([]);
  const [projects, setProjects] = useState<ProjectRow[]>([]);
  const [subs, setSubs] = useState<SubRow[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const k = (kind && kind in META ? kind : "organizations") as Kind;

  useEffect(() => {
    let live = true;
    setLoading(true);
    const job = k === "organizations" ? organizationsService.listAs<OrgRow>(accessToken).then((r) => { if (live) setOrgs(r); })
      : k === "projects" ? projectsService.list<ProjectRow>(accessToken).then((r) => { if (live) setProjects(r); })
      : submissionsService.list<SubRow>(accessToken).then((r) => { if (live) setSubs(r); });
    job.then(() => { if (live) setError(""); }).catch((e: unknown) => { if (live) setError(e instanceof Error ? e.message : "بارگذاری انجام نشد."); }).finally(() => { if (live) setLoading(false); });
    return () => { live = false; };
  }, [k, accessToken]);

  const meta = META[k];
  return (
    <div className="page-stack">
      <div className="page-heading">
        <div><Title level={2}>{meta.title}</Title><Text type="secondary">{meta.sub}</Text></div>
        <Button icon={<ArrowRightOutlined />} onClick={() => navigate("/")}>بازگشت به داشبورد</Button>
      </div>
      {error && <Alert type="error" showIcon message={error} />}
      {loading ? <Card className="content-card" loading /> : k === "organizations" ? <OrganizationsView rows={orgs} />
        : k === "projects" ? <ProjectsView rows={projects.filter((p) => p.status !== "cancelled" && p.status !== "completed")} />
        : <DocsView pending={k === "pending"} rows={subs.filter((s) => s.status === (k === "pending" ? "pending" : "accepted"))} />}
    </div>
  );
}
