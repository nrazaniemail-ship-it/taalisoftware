import { useEffect, useState } from "react";
import { Alert, Button, Card, Descriptions, Empty, Spin, Table, Tabs, Tag, Typography } from "antd";
import type { ColumnsType } from "antd/es/table";
import { ArrowRightOutlined } from "@ant-design/icons";
import { useNavigate, useParams } from "react-router";
import { useAuth } from "../auth/AuthProvider";
import { apiRequest } from "../lib/api";
import { useCenter } from "../components/layout/CenterContext";
import { EvaluationHistory, type EvalCard } from "../components/evaluation/AssessorEvaluation";
import LoginCalendar, { type LoginEvent } from "../components/common/LoginCalendar";

const { Title, Text } = Typography;

interface Person {
  id: string; userId: string; directoryCode: string; fullName: string; email: string | null; phone: string | null;
  directoryType: string; specialties: string[]; experienceYears: number | null; qualificationStatus: string; isActive: boolean; roles: string[];
}
interface ProjectLine { role: string; project: { id: string; code: string; title: string; status: string; organizationName: string; organizationLogo?: string | null } }
interface Profile { person: Person; officerOf: { id: string; displayName: string }[]; tasks: ProjectLine[]; history: ProjectLine[]; logins: LoginEvent[]; evaluations?: EvalCard[] }

const TYPE_LABELS: Record<string, string> = { assessor: "ارزیاب / سرارزیاب", center_staff: "کارشناس مرکز", excellence_officer: "مسئول تعالی سازمان" };
const STATUS_LABELS: Record<string, string> = {
  draft: "آماده شروع", statement_in_progress: "تدوین اظهارنامه", submitted: "اظهارنامه دریافت شد",
  assessment_in_progress: "در حال ارزیابی", consensus: "اجماع", completed: "تکمیل‌شده", cancelled: "لغو شده",
};

/** Profile of one directory user: details, current tasks, collaboration history and the sign-in/sign-out calendar. */
export default function PersonProfile() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { accessToken } = useAuth();
  const [data, setData] = useState<Profile | null>(null);
  const [error, setError] = useState("");
  const { isHead, user } = useCenter();

  useEffect(() => {
    let cancelled = false;
    setData(null); setError("");
    apiRequest<Profile>(`/center/directory/${id}/profile`, accessToken)
      .then(result => { if (!cancelled) setData(result); })
      .catch((reason: unknown) => { if (!cancelled) setError(reason instanceof Error ? reason.message : "بارگذاری پروفایل انجام نشد."); });
    return () => { cancelled = true; };
  }, [id, accessToken]);


  if (error) return <div className="page-stack"><Alert type="error" showIcon message={error} /><div><Button icon={<ArrowRightOutlined />} onClick={() => navigate("/directory")}>بازگشت به کاربران</Button></div></div>;
  if (!data) return <div className="data-state"><Spin size="large" /></div>;
  const { person } = data;

  const columns = (withStatus: boolean): ColumnsType<ProjectLine> => [
    { title: "پروژه", key: "title", render: (_: unknown, line) => <Button type="link" style={{ padding: 0 }} onClick={() => navigate(`/projects/${line.project.id}`)}>{line.project.title}</Button> },
    { title: "کد", key: "code", render: (_: unknown, line) => line.project.code },
    { title: "سازمان", key: "org", render: (_: unknown, line) => line.project.organizationName },
    { title: "وظیفه در پروژه", dataIndex: "role", render: (value: string) => <Tag color={value === "سرارزیاب" ? "purple" : value === "ارزیاب" ? "blue" : "green"}>{value}</Tag> },
    ...(withStatus ? [{ title: "وضعیت", key: "status", render: (_: unknown, line: ProjectLine) => STATUS_LABELS[line.project.status] ?? line.project.status }] : []),
  ];

  return (
    <div className="page-stack">
      <div className="page-heading">
        <div><Title level={2}>{person.fullName}</Title><Text type="secondary">{TYPE_LABELS[person.directoryType] ?? person.directoryType} · {person.directoryCode}</Text></div>
        <Button icon={<ArrowRightOutlined />} onClick={() => navigate("/directory")}>بازگشت به کاربران</Button>
      </div>
      <Card className="content-card">
        <Tabs defaultActiveKey="info" items={[
          { key: "info", label: "اطلاعات", children: (
            <Descriptions bordered column={{ xs: 1, sm: 2 }}>
              <Descriptions.Item label="نوع پروفایل">{TYPE_LABELS[person.directoryType] ?? person.directoryType}</Descriptions.Item>
              <Descriptions.Item label="وضعیت"><Tag color={person.isActive ? "success" : "default"}>{person.isActive ? "فعال" : "غیرفعال"}</Tag></Descriptions.Item>
              <Descriptions.Item label="ایمیل">{person.email ?? "—"}</Descriptions.Item>
              <Descriptions.Item label="تلفن">{person.phone ?? "—"}</Descriptions.Item>
              <Descriptions.Item label="حوزه‌های تخصصی">{person.specialties.join("، ") || "—"}</Descriptions.Item>
              <Descriptions.Item label="سابقه (سال)">{person.experienceYears ?? "—"}</Descriptions.Item>
              {data.officerOf.length > 0 && <Descriptions.Item label="مسئول تعالی سازمان" span={2}>{data.officerOf.map(o => <Button key={o.id} type="link" onClick={() => navigate(`/organizations/${o.id}`)}>{o.displayName}</Button>)}</Descriptions.Item>}
            </Descriptions>
          ) },
          { key: "tasks", label: `وظایف (${data.tasks.length})`, children: data.tasks.length
            ? <Table rowKey={line => line.project.id + line.role} columns={columns(true)} dataSource={data.tasks} pagination={false} scroll={{ x: 620 }} />
            : <Empty description="این کاربر در حال حاضر در هیچ پروژه‌ای مشغول نیست." /> },
          { key: "history", label: `سابقه همکاری (${data.history.length})`, children: data.history.length
            ? <Table rowKey={line => line.project.id + line.role} columns={columns(false)} dataSource={data.history} pagination={false} scroll={{ x: 560 }} />
            : <Empty description="هنوز پروژهٔ تکمیل‌شده‌ای در سابقه این کاربر نیست." /> },
          ...(person.roles.includes("lead_assessor") && (isHead || user?.id === person.id) ? [{ key: "evals", label: `سوابق ارزشیابی (${data.evaluations?.length ?? 0})`, children: <EvaluationHistory items={data.evaluations ?? []} viewerId={user?.id ?? ""} /> }] : []),
          { key: "logins", label: "تاریخچه ورود به برنامه", children: data.logins.length
            ? <LoginCalendar events={data.logins} />
            : <Empty description="هنوز ورود یا خروجی برای این کاربر ثبت نشده است." /> },
        ]} />
      </Card>
    </div>
  );
}
