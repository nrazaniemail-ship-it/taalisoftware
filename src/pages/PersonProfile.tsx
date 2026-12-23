import { useEffect, useMemo, useState } from "react";
import { Alert, Button, Card, Descriptions, Empty, List, Space, Spin, Table, Tabs, Tag, Typography } from "antd";
import type { ColumnsType } from "antd/es/table";
import { ArrowRightOutlined, LoginOutlined, LogoutOutlined } from "@ant-design/icons";
import { useNavigate, useParams } from "react-router";
import { useAuth } from "../auth/AuthProvider";
import { apiRequest } from "../lib/api";

const { Title, Text } = Typography;

interface Person {
  id: string; userId: string; directoryCode: string; fullName: string; email: string | null; phone: string | null;
  directoryType: string; specialties: string[]; experienceYears: number | null; qualificationStatus: string; isActive: boolean; roles: string[];
}
interface ProjectLine { role: string; project: { id: string; code: string; title: string; status: string; organizationName: string; organizationLogo?: string | null } }
interface LoginEvent { at: string; kind: "login" | "logout" }
interface Profile { person: Person; officerOf: { id: string; displayName: string }[]; tasks: ProjectLine[]; history: ProjectLine[]; logins: LoginEvent[] }

const TYPE_LABELS: Record<string, string> = { assessor: "ارزیاب / سرارزیاب", center_staff: "کارشناس مرکز", excellence_officer: "مسئول تعالی سازمان" };
const STATUS_LABELS: Record<string, string> = {
  draft: "آماده شروع", statement_in_progress: "تدوین اظهارنامه", submitted: "اظهارنامه دریافت شد",
  assessment_in_progress: "در حال ارزیابی", consensus: "اجماع", completed: "تکمیل‌شده", cancelled: "لغو شده",
};
const dayFmt = new Intl.DateTimeFormat("fa-IR", { weekday: "long", year: "numeric", month: "long", day: "numeric" });
const timeFmt = new Intl.DateTimeFormat("fa-IR", { hour: "2-digit", minute: "2-digit" });

/** Profile of one directory user: details, current tasks, collaboration history and the sign-in/sign-out calendar. */
export default function PersonProfile() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { accessToken } = useAuth();
  const [data, setData] = useState<Profile | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    setData(null); setError("");
    apiRequest<Profile>(`/center/directory/${id}/profile`, accessToken)
      .then(result => { if (!cancelled) setData(result); })
      .catch((reason: unknown) => { if (!cancelled) setError(reason instanceof Error ? reason.message : "بارگذاری پروفایل انجام نشد."); });
    return () => { cancelled = true; };
  }, [id, accessToken]);

  const days = useMemo(() => {
    const groups = new Map<string, { label: string; events: LoginEvent[] }>();
    for (const event of data?.logins ?? []) {
      const date = new Date(event.at), key = `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
      const group = groups.get(key) ?? { label: dayFmt.format(date), events: [] };
      group.events.push(event); groups.set(key, group);
    }
    return [...groups.values()];
  }, [data]);

  if (error) return <div className="page-stack"><Alert type="error" showIcon message={error} /><div><Button icon={<ArrowRightOutlined />} onClick={() => navigate("/directory")}>بازگشت به دایرکتوری</Button></div></div>;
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
        <Button icon={<ArrowRightOutlined />} onClick={() => navigate("/directory")}>بازگشت به دایرکتوری</Button>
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
          { key: "logins", label: "تاریخچه ورود به برنامه", children: days.length
            ? <List dataSource={days} renderItem={day => (
                <List.Item>
                  <List.Item.Meta title={day.label} description={<Space wrap>{day.events.map(e => (
                    <Tag key={e.at + e.kind} icon={e.kind === "login" ? <LoginOutlined /> : <LogoutOutlined />} color={e.kind === "login" ? "green" : "default"}>{e.kind === "login" ? "ورود" : "خروج"} {timeFmt.format(new Date(e.at))}</Tag>
                  ))}</Space>} />
                </List.Item>
              )} />
            : <Empty description="هنوز ورود یا خروجی برای این کاربر ثبت نشده است." /> },
        ]} />
      </Card>
    </div>
  );
}
