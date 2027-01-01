import { useEffect, useState } from "react";
import { Alert, Button, Card, Descriptions, Empty, Form, Input, Spin, Table, Tabs, Tag, Typography, message } from "antd";
import type { ColumnsType } from "antd/es/table";
import { ArrowRightOutlined } from "@ant-design/icons";
import { useNavigate, useParams } from "react-router";
import { useAuth } from "../auth/AuthProvider";
import { orgLabel, useCenter } from "../components/layout/CenterContext";
import { PersonActions, CREDENTIAL_LABELS, QUALIFICATION_LABELS, ROLE_LABELS, type DirectoryPerson } from "../components/directory/PersonAdmin";
import LoginCalendar, { type CalendarEdit, type LoginEvent } from "../components/common/LoginCalendar";
import { PROJECT_STEP_TITLES } from "../lib/projectSteps";
import { directoryService } from "../modules/directory";
import { identityService } from "../modules/identity";
import PersonName from "../components/common/PersonName";

const { Title, Text } = Typography;

type Person = DirectoryPerson;
interface ProjectLine { role: string; project: { id: string; code: string; title: string; status: string; organizationName: string; organizationLogo?: string | null } }
interface RankLine { cycleId: string; cycleName: string; year: number; role: "lead_assessor" | "assessor"; rank: number | null; award: string; score: number; projectTitle: string }
interface EditLine { at: string; projectId: string; projectTitle: string; step: number | null; text: string }
interface Profile { person: Person; officerOf: { id: string; displayName: string }[]; tasks: ProjectLine[]; history: ProjectLine[]; logins: LoginEvent[]; evalTasks?: string[]; rankHistory?: RankLine[]; edits?: EditLine[] }
/** One row of «وظایف»: the assessment task of a project, and next to it its evaluation task while a form is still open. */
interface TaskRow { key: string; kind: "ارزیابی" | "ارزشیابی" | "مسئول تعالی"; line: ProjectLine; to: string }

const TYPE_LABELS: Record<string, string> = { assessor: "ارزیاب / سرارزیاب", center_staff: "کارشناس مرکز", excellence_officer: "مسئول تعالی سازمان" };
const STATUS_LABELS: Record<string, string> = {
  draft: "آماده شروع", statement_in_progress: "تدوین اظهارنامه", submitted: "اظهارنامه دریافت شد",
  assessment_in_progress: "در حال ارزیابی", consensus: "اجماع", completed: "تکمیل‌شده", cancelled: "لغو شده",
};

/** Profile of one directory user: details, current tasks, collaboration history and the sign-in/sign-out calendar. */
/** A user changes his or her own password here (the settings page of the Center has no users tab). */
function ChangePasswordCard({ personId }: { personId: string }) {
  const { accessToken } = useAuth();
  const [form] = Form.useForm<{ oldPw: string; newPw: string; newPw2: string }>();
  const [api, holder] = message.useMessage();
  const change = async () => {
    const v = await form.validateFields();
    try {
      await identityService.changePassword(accessToken, { personId, oldPassword: v.oldPw, newPassword: v.newPw });
      form.resetFields(); void api.success("رمز تغییر کرد.");
    } catch (e) { void api.error(e instanceof Error ? e.message : "انجام نشد."); }
  };
  return (
    <Card size="small" title="تغییر رمز من" style={{ marginTop: 16, maxWidth: 480 }}>
      {holder}
      <Form form={form} layout="vertical">
        <Form.Item name="oldPw" label="رمز فعلی" rules={[{ required: true, message: "رمز فعلی را وارد کنید." }]}><Input.Password autoComplete="current-password" /></Form.Item>
        <Form.Item name="newPw" label="رمز جدید (حداقل ۴ نویسه)" rules={[{ required: true, min: 4, message: "رمز باید دست‌کم ۴ نویسه باشد." }]}><Input.Password autoComplete="new-password" /></Form.Item>
        <Form.Item name="newPw2" label="تکرار رمز جدید" dependencies={["newPw"]} rules={[{ required: true, message: "تکرار رمز را وارد کنید." }, ({ getFieldValue }) => ({ validator: (_, v) => (!v || v === getFieldValue("newPw") ? Promise.resolve() : Promise.reject(new Error("تکرار رمز یکسان نیست."))) })]}><Input.Password autoComplete="new-password" /></Form.Item>
        <Button type="primary" onClick={() => void change()}>تغییر رمز</Button>
      </Form>
    </Card>
  );
}

export default function PersonProfile() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { accessToken } = useAuth();
  const [data, setData] = useState<Profile | null>(null);
  const [error, setError] = useState("");
  const [tick, setTick] = useState(0);
  const { isHead, user, orgs } = useCenter();

  useEffect(() => {
    let cancelled = false;
    setData(null); setError("");
    directoryService.profile<Profile>(accessToken, id ?? "")
      .then(result => { if (!cancelled) setData(result); })
      .catch((reason: unknown) => { if (!cancelled) setError(reason instanceof Error ? reason.message : "بارگذاری پروفایل انجام نشد."); });
    return () => { cancelled = true; };
  }, [id, accessToken, tick]);


  if (error) return <div className="page-stack"><Alert type="error" showIcon message={error} /><div><Button icon={<ArrowRightOutlined />} onClick={() => navigate("/directory")}>بازگشت به کاربران</Button></div></div>;
  if (!data) return <div className="data-state"><Spin size="large" /></div>;
  const { person } = data;
  const evalOpen = new Set(data.evalTasks ?? []);
  const taskRows: TaskRow[] = data.tasks.flatMap((line): TaskRow[] => {
    if (line.role === "مسئول تعالی سازمان") return [{ key: line.project.id + line.role, kind: "مسئول تعالی", line, to: isHead ? `/projects/${line.project.id}` : `/assess/${line.project.id}` }];
    const rows: TaskRow[] = [{ key: line.project.id + "a", kind: "ارزیابی", line, to: `/assess/${line.project.id}` }];
    if (evalOpen.has(line.project.id)) rows.push({ key: line.project.id + "e", kind: "ارزشیابی", line, to: `/evaluation/${line.project.id}` });
    return rows;
  });
  const calEdits: CalendarEdit[] = (data.edits ?? []).map((e) => {
    const n = e.step === null ? null : e.step + 1;
    const base = isHead ? `/projects/${e.projectId}` : e.step === 8 ? `/evaluation/${e.projectId}` : `/assess/${e.projectId}`;
    return { at: e.at, title: e.projectTitle, href: base, text: e.text, ...(n === null ? {} : { chip: { label: `گام ${n.toLocaleString("fa-IR")}: ${PROJECT_STEP_TITLES[e.step!] ?? ""}`, href: isHead ? `/projects/${e.projectId}/steps/${n}` : base } }) };
  });

  const columns = (withStatus: boolean): ColumnsType<ProjectLine> => [
    { title: "پروژه", key: "title", render: (_: unknown, line) => <Button type="link" style={{ padding: 0 }} onClick={() => navigate(isHead ? `/projects/${line.project.id}` : `/assess/${line.project.id}`)}>{line.project.title}</Button> },
    { title: "کد", key: "code", render: (_: unknown, line) => line.project.code },
    { title: "سازمان", key: "org", render: (_: unknown, line) => line.project.organizationName },
    { title: "وظیفه در پروژه", dataIndex: "role", render: (value: string) => <Tag color={value === "سرارزیاب" ? "purple" : value === "ارزیاب" ? "blue" : "green"}>{value}</Tag> },
    ...(withStatus ? [{ title: "وضعیت", key: "status", render: (_: unknown, line: ProjectLine) => STATUS_LABELS[line.project.status] ?? line.project.status }] : []),
  ];

  return (
    <div className="page-stack">
      <div className="page-heading">
        <div><Title level={2}><PersonName userId={person.userId} name={person.fullName} rankable={person.roles.includes("assessor") || person.roles.includes("lead_assessor")} /></Title><Text type="secondary">{TYPE_LABELS[person.directoryType] ?? person.directoryType} · {person.directoryCode}</Text></div>
        {isHead && <Button icon={<ArrowRightOutlined />} onClick={() => navigate("/directory")}>بازگشت به کاربران</Button>}
      </div>
      <Card className="content-card">
        <Tabs defaultActiveKey="info" items={[
          { key: "info", label: "اطلاعات", children: (
            <>
            <Descriptions bordered column={{ xs: 1, sm: 1, md: 1, lg: 2 }}>
              <Descriptions.Item label="کد کاربر"><span dir="ltr">{person.directoryCode}</span></Descriptions.Item>
              <Descriptions.Item label="نام و نام خانوادگی">{person.fullName}</Descriptions.Item>
              <Descriptions.Item label="نوع پروفایل">{TYPE_LABELS[person.directoryType] ?? person.directoryType}</Descriptions.Item>
              <Descriptions.Item label="نقش‌ها">{person.roles.length ? person.roles.map((r) => <Tag key={r} color="blue">{ROLE_LABELS[r] ?? r}</Tag>) : "—"}</Descriptions.Item>
              <Descriptions.Item label="وضعیت"><Tag color={person.isActive ? "success" : "default"}>{person.isActive ? "فعال" : "غیرفعال"}</Tag></Descriptions.Item>
              <Descriptions.Item label="وضعیت صلاحیت">{QUALIFICATION_LABELS[person.qualificationStatus] ?? person.qualificationStatus}</Descriptions.Item>
              <Descriptions.Item label="ایمیل (نام کاربری)"><span dir="ltr">{person.email ?? "—"}</span></Descriptions.Item>
              <Descriptions.Item label="تلفن"><span dir="ltr">{person.phone ?? "—"}</span></Descriptions.Item>
              <Descriptions.Item label="سازمان مربوطه">{(() => { const o = orgs.find((x) => x.id === person.organizationId); return o ? orgLabel(o) : "—"; })()}</Descriptions.Item>
              <Descriptions.Item label="حساب ورود">{person.credentialStatus ? <Tag color={CREDENTIAL_LABELS[person.credentialStatus]?.color}>{CREDENTIAL_LABELS[person.credentialStatus]?.text ?? person.credentialStatus}</Tag> : "—"}</Descriptions.Item>
              <Descriptions.Item label="حوزه‌های تخصصی">{person.specialties.join("، ") || "—"}</Descriptions.Item>
              <Descriptions.Item label="سابقه (سال)">{person.experienceYears ?? "—"}</Descriptions.Item>
              {isHead && <Descriptions.Item label="کد ملی">{person.nationalId ? <span dir="ltr">{person.nationalId}</span> : "ثبت نشده"}</Descriptions.Item>}
              {data.officerOf.length > 0 && <Descriptions.Item label="مسئول تعالی سازمان" span={2}>{data.officerOf.map(o => <Button key={o.id} type="link" onClick={() => navigate(`/organizations/${o.id}`)}>{o.displayName}</Button>)}</Descriptions.Item>}
            </Descriptions>
            {isHead && <PersonActions person={person} onChanged={() => setTick((t) => t + 1)} onDeleted={() => navigate("/directory")} />}
            {user?.id === person.id && <ChangePasswordCard personId={person.id} />}
            </>
          ) },
          { key: "tasks", label: `وظایف (${taskRows.length})`, children: taskRows.length
            ? <Table rowKey={(r: TaskRow) => r.key} dataSource={taskRows} pagination={false} scroll={{ x: 720 }} columns={[
              { title: "وظیفه", dataIndex: "kind", render: (v: TaskRow["kind"]) => <Tag color={v === "ارزشیابی" ? "orange" : v === "ارزیابی" ? "geekblue" : "green"}>{v}</Tag> },
              { title: "پروژه", key: "title", render: (_: unknown, r: TaskRow) => <Button type="link" style={{ padding: 0 }} onClick={() => navigate(r.to)}>{r.line.project.title}</Button> },
              { title: "سازمان", key: "org", render: (_: unknown, r: TaskRow) => r.line.project.organizationName },
              { title: "نقش در پروژه", key: "role", render: (_: unknown, r: TaskRow) => <Tag color={r.line.role === "سرارزیاب" ? "purple" : r.line.role === "ارزیاب" ? "blue" : "green"}>{r.line.role}</Tag> },
              { title: "وضعیت", key: "status", render: (_: unknown, r: TaskRow) => STATUS_LABELS[r.line.project.status] ?? r.line.project.status },
              { title: "", key: "go", render: (_: unknown, r: TaskRow) => <Button size="small" type="primary" onClick={() => navigate(r.to)}>{r.kind === "ارزشیابی" ? "انجام ارزشیابی" : r.kind === "ارزیابی" ? "انجام ارزیابی" : "مشاهده پروژه"}</Button> },
            ]} />
            : <Empty description="این کاربر در حال حاضر در هیچ پروژه‌ای مشغول نیست." /> },
          { key: "history", label: `سابقه همکاری (${data.history.length})`, children: data.history.length
            ? <Table rowKey={line => line.project.id + line.role} columns={columns(false)} dataSource={data.history} pagination={false} scroll={{ x: 560 }} />
            : <Empty description="هنوز پروژهٔ تکمیل‌شده‌ای در سابقه این کاربر نیست." /> },
          ...(person.roles.includes("assessor") || person.roles.includes("lead_assessor") || (data.rankHistory?.length ?? 0) > 0 ? [{ key: "ranks", label: `سابقهٔ رتبه (${data.rankHistory?.length ?? 0})`, children: data.rankHistory?.length
            ? <Table rowKey={(r: RankLine) => r.cycleId + r.role} dataSource={data.rankHistory} pagination={false} scroll={{ x: 640 }} columns={[
              { title: "دوره", dataIndex: "cycleName" },
              { title: "نقش", dataIndex: "role", render: (v: RankLine["role"]) => <Tag color={v === "lead_assessor" ? "purple" : "blue"}>{v === "lead_assessor" ? "سرارزیاب" : "ارزیاب"}</Tag> },
              { title: "پروژه", dataIndex: "projectTitle" },
              { title: "سطح جایزه", dataIndex: "award" },
              { title: "امتیاز ارزشیابی", dataIndex: "score", render: (v: number) => v.toLocaleString("fa-IR") },
              { title: "رتبه", dataIndex: "rank", render: (v: number | null) => v === null ? <Tag>در انتظار نتیجه</Tag> : <Tag color={v <= 3 ? "gold" : "blue"}>{v.toLocaleString("fa-IR")}</Tag> },
            ]} />
            : <Empty description="هنوز رتبه‌ای ثبت نشده است؛ رتبهٔ این کاربر ۰ است." /> }] : []),
          { key: "logins", label: "تاریخچه ورود به برنامه", children: data.logins.length || calEdits.length
            ? <LoginCalendar events={data.logins} edits={calEdits} />
            : <Empty description="هنوز ورود یا خروجی برای این کاربر ثبت نشده است." /> },
        ]} />
      </Card>
    </div>
  );
}
