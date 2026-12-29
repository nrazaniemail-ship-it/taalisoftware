import { EvalLogCard } from "../components/evaluation/Eval360Forms";
import ProjectReports from "../components/evaluation/ProjectReports";
import { useCallback, useEffect, useState } from "react";
import { Alert, Button, Card, Descriptions, Dropdown, Empty, Form, Input, InputNumber, Modal, Progress, Radio, Space, Spin, Steps, Table, Tag, Typography, message } from "antd";
import { ArrowRightOutlined } from "@ant-design/icons";
import { useNavigate, useParams } from "react-router";
import { useAuth } from "../auth/AuthProvider";
import { toFa } from "../modules/declarations";
import { runReport } from "../lib/report/run";
import { payloadReport } from "../lib/report/reports/centerReports";
import { saveUploadedFile, type UploadedFile } from "../lib/submissionFile";
import { useCenter } from "../components/layout/CenterContext";
import { MANUAL_STEPS, STEP_STATE_LABEL, STEP_TITLES, type StepState } from "../lib/projectSteps";
import { awardOf } from "../lib/excellenceRules";
import { projectsService } from "../modules/projects";
import { submissionsService } from "../modules/submissions";

const { Title, Text } = Typography;
interface TeamMember { userId: string; fullName: string; role: "lead_assessor" | "assessor" }
interface ProjectRecord {
  id: string; code: string; title: string; status: string; organizationId: string; organizationName: string;
  modelTitle: string; modelVersion: string; team: TeamMember[];
  officer?: { userId: string; fullName: string } | null;
  result?: { level: "m" | "c"; score: number; enablers?: number; results?: number; kpPct?: number };
  steps?: StepState[]; progress?: number;
}
interface SubmissionRecord {
  id: string; kind: "statement" | "assessment"; title: string; status: "pending" | "accepted" | "returned";
  reviewNote: string | null; submittedAt: string; submittedByName: string; hasFile?: boolean;
}
const KIND = { statement: "اظهارنامه", assessment: "گزارش ارزیابی میدانی" } as const;
const STATUS = { pending: { text: "در انتظار بررسی", color: "gold" }, accepted: { text: "پذیرفته‌شده", color: "green" }, returned: { text: "برگشت‌خورده", color: "red" } } as const;

/** Project file: team, and the documents received from the organization's portal. */
export default function ProjectDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { accessToken } = useAuth();
  const { user, isHead } = useCenter();
  const canReview = isHead || (user?.roles ?? []).includes("nejat_expert");
  const [project, setProject] = useState<ProjectRecord | null | undefined>(undefined);
  const [submissions, setSubmissions] = useState<SubmissionRecord[]>([]);
  const [error, setError] = useState("");
  const [returning, setReturning] = useState<SubmissionRecord | null>(null);
  const [note, setNote] = useState("");
  const [resultOpen, setResultOpen] = useState(false);
  const [resultForm] = Form.useForm<{ level: "m" | "c"; enablers?: number; results?: number; kpPct?: number; score?: number }>();
  const resultLevel = Form.useWatch("level", resultForm);
  const [repHint, setRepHint] = useState<{ received: number; total: number; avg: number | null } | null>(null);
  const openResult = (pr: ProjectRecord) => {
    resultForm.resetFields(); resultForm.setFieldsValue({ level: pr.result?.level ?? "m", ...(pr.result ?? {}) }); setRepHint(null); setResultOpen(true);
    void projectsService.assessorReports<{ received: boolean; summary: { score: number } | null }>(accessToken, pr.id)
      .then((rows) => { const got = rows.filter((x) => x.received && x.summary); setRepHint({ received: rows.filter((x) => x.received).length, total: rows.length, avg: got.length ? Math.round((got.reduce((a, x) => a + (x.summary?.score ?? 0), 0) / got.length) * 10) / 10 : null }); })
      .catch(() => setRepHint(null));
  };
  const resultReady = !!project && ["assessment_in_progress", "consensus", "completed"].includes(project.status);
  const [messageApi, contextHolder] = message.useMessage();

  const load = useCallback(async () => {
    try {
      const [record, docs] = await Promise.all([
        projectsService.get<ProjectRecord>(accessToken, id ?? ""),
        submissionsService.list<SubmissionRecord>(accessToken, { projectId: id ?? "" }),
      ]);
      setProject(record); setSubmissions(docs); setError("");
    } catch (reason) {
      setProject(null); setError(reason instanceof Error ? reason.message : "بارگذاری پرونده انجام نشد.");
    }
  }, [accessToken, id]);
  useEffect(() => { void load(); }, [load]);

  const review = async (doc: SubmissionRecord, decision: "accept" | "return", text?: string) => {
    try {
      await submissionsService.review(accessToken, doc.id, { decision, note: text ?? null, actorId: user?.id });
      messageApi.success(decision === "accept" ? "سند پذیرفته شد." : "سند برگردانده شد.");
      setReturning(null); setNote(""); await load();
    } catch (reason) { messageApi.error(reason instanceof Error ? reason.message : "ثبت بررسی انجام نشد."); }
  };

  /** Gets a received document as JSON, Word or PDF (an uploaded file can also be saved as it is). */
  const download = async (doc: SubmissionRecord, format: "json" | "docx" | "pdf" | "file") => {
    try {
      const full = await submissionsService.get<{ payload: unknown; file: UploadedFile | null }>(accessToken, doc.id);
      if (format === "file") { if (full.file) saveUploadedFile(full.file); return; }
      if (format === "json") {
        const url = URL.createObjectURL(new Blob([JSON.stringify(full.payload, null, 2)], { type: "application/json" }));
        const link = document.createElement("a"); link.href = url; link.download = `${project?.code ?? "project"}-${doc.kind}.json`; link.click(); URL.revokeObjectURL(url);
        return;
      }
      const body = { مشخصات: { پروژه: project ? `${project.title} (${project.code})` : "", سازمان: project?.organizationName ?? "", "نوع سند": KIND[doc.kind], عنوان: doc.title, وضعیت: STATUS[doc.status].text, "ارسال‌کننده": doc.submittedByName, "زمان ارسال": new Date(doc.submittedAt).toLocaleString("fa-IR"), توضیح: doc.reviewNote ?? "" }, محتوا: full.payload ?? "" };
      await runReport(() => payloadReport(`${KIND[doc.kind]} — ${doc.title}`, body), format);
    } catch (reason) { messageApi.error(reason instanceof Error ? reason.message : "دریافت انجام نشد."); }
  };

  if (project === undefined) return <div className="data-state" role="status"><Spin /></div>;
  if (!project) {
    return (
      <div className="page-stack">
        <div className="page-heading"><Title level={2}>پروژه پیدا نشد</Title></div>
        <Card className="content-card">
          {error && <Alert type="error" showIcon message={error} style={{ marginBottom: 12 }} />}
          <Empty description="پروژه‌ای با این شناسه وجود ندارد." />
          <div style={{ display: "flex", justifyContent: "center" }}><Button onClick={() => navigate("/projects")}>بازگشت به پروژه‌ها</Button></div>
        </Card>
      </div>
    );
  }

  const steps = project.steps ?? STEP_TITLES.map(() => "wait" as StepState);
  const canMark = resultReady && project.status !== "completed" && (isHead || (user?.roles ?? []).includes("lead_assessor"));
  const mark = async (index: number, state: StepState) => {
    try { await projectsService.setStep(accessToken, project.id, { actorId: user?.id, index, state }); await load(); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "ثبت وضعیت گام انجام نشد."); }
  };

  return (
    <div className="page-stack">
      {contextHolder}
      <div className="page-heading"><div><Title level={2}>{project.title}</Title><Text type="secondary">{project.organizationName} · {project.code}</Text></div>
        {project.status !== "cancelled" && <Button type="primary" disabled={!resultReady} onClick={() => openResult(project)}>{project.result ? "ویرایش نتیجهٔ نهایی ارزیابی" : "ثبت نتیجهٔ نهایی ارزیابی"}</Button>}</div>
      {project.status !== "cancelled" && !resultReady && <Alert type="info" showIcon message="ارزیابی هنوز آغاز نشده است" description="پس از دریافت اظهارنامه از باشگاه و پذیرش آن در بخش «اظهارنامه‌ها»، ارزیابی به‌صورت پروژه آغاز می‌شود و ثبت گزارش‌ها و نتیجه ممکن خواهد شد." />}
      <Card className="content-card" title="گام‌های پروژه" extra={<Text type="secondary">{steps.filter((x) => x === "finish").length.toLocaleString("fa-IR")} از {STEP_TITLES.length.toLocaleString("fa-IR")} گام انجام شده</Text>}>
        <Progress percent={project.progress ?? 0} format={(v) => `${(v ?? 0).toLocaleString("fa-IR")}٪`} />
        <Text type="secondary">گام‌های میانی را می‌توان هم‌زمان و موازی انجام داد؛ گام اول با پذیرش اظهارنامه و گام آخر با ثبت نتیجهٔ نهایی خودکار تکمیل می‌شود.</Text>
        <Steps direction="vertical" size="small" current={-1} style={{ marginTop: 16 }} items={STEP_TITLES.map((t, i) => ({
          title: <Text strong>{`گام ${(i + 1).toLocaleString("fa-IR")}: ${t}`}</Text>, status: steps[i] ?? "wait",
          description: canMark && MANUAL_STEPS.includes(i)
            ? <Radio.Group size="small" optionType="button" buttonStyle="solid" value={steps[i] ?? "wait"} onChange={(e) => void mark(i, e.target.value as StepState)} options={(["wait", "process", "finish"] as StepState[]).map((v) => ({ value: v, label: STEP_STATE_LABEL[v] }))} />
            : STEP_STATE_LABEL[steps[i] ?? "wait"],
        }))} />
      </Card>
      <ProjectReports projectId={project.id} />
      {project.result && <Alert type="success" showIcon message={`نتیجهٔ نهایی: ${awardOf(project.result).label}`} description={`امتیاز ${project.result.score.toLocaleString("fa-IR")} از ${project.result.level === "c" ? "۱۰۰" : "۱۰۰۰"}`} />}
      <Card className="content-card" title="مشخصات پرونده">
        <Descriptions bordered column={{ xs: 1, sm: 1, md: 1, lg: 2 }}>
          <Descriptions.Item label="سازمان"><Button type="link" onClick={() => navigate(`/organizations/${project.organizationId}`)}>{project.organizationName}</Button></Descriptions.Item>
          <Descriptions.Item label="مدل تعالی">{project.modelTitle} (نسخه {project.modelVersion})</Descriptions.Item>
          <Descriptions.Item label="سرارزیاب">{project.team.filter(member => member.role === "lead_assessor").map(member => <Button key={member.userId} type="link" style={{ padding: 0 }} onClick={() => navigate(`/directory/${member.userId}`)}>{member.fullName}</Button>)}{!project.team.some(member => member.role === "lead_assessor") && "—"}</Descriptions.Item>
          <Descriptions.Item label="ارزیابان"><Space wrap>{project.team.filter(member => member.role === "assessor").map(member => <Tag key={member.userId} className="team-chip" role="link" tabIndex={0} onClick={() => navigate(`/directory/${member.userId}`)} onKeyDown={event => { if (event.key === "Enter") navigate(`/directory/${member.userId}`); }}>{member.fullName}</Tag>)}</Space></Descriptions.Item>
          <Descriptions.Item label="مسئول تعالی سازمان">{project.officer ? <Button type="link" style={{ padding: 0 }} onClick={() => navigate(`/directory/${project.officer!.userId}`)}>{project.officer.fullName}</Button> : "—"}</Descriptions.Item>
        </Descriptions>
      </Card>
      <EvalLogCard projectId={project.id} />
      <Card className="content-card" title="اسناد دریافتی">
        <Table<SubmissionRecord> rowKey="id" dataSource={submissions} pagination={false} scroll={{ x: 700 }}
          locale={{ emptyText: "هنوز سندی از سازمان دریافت نشده است." }}
          columns={[
            { title: "نوع", dataIndex: "kind", render: (value: SubmissionRecord["kind"]) => KIND[value] },
            { title: "عنوان", dataIndex: "title" },
            { title: "ارسال‌کننده", dataIndex: "submittedByName" },
            { title: "وضعیت", dataIndex: "status", render: (value: SubmissionRecord["status"]) => <Tag color={STATUS[value].color}>{STATUS[value].text}</Tag> },
            { title: "توضیح", dataIndex: "reviewNote" },
            { title: "عملیات", key: "actions", render: (_: unknown, doc) => (
              <Space>
                <Dropdown trigger={["click"]} menu={{ items: [
                  { key: "json", label: "JSON (داده‌ها)", onClick: () => void download(doc, "json") },
                  { key: "docx", label: "Word", onClick: () => void download(doc, "docx") },
                  { key: "pdf", label: "PDF", onClick: () => void download(doc, "pdf") },
                  ...(doc.hasFile ? [{ key: "file", label: "فایل اصلی ارسال‌شده", onClick: () => void download(doc, "file") }] : []),
                ] }}><Button size="small">دریافت سند</Button></Dropdown>
                {canReview && doc.status === "pending" && <Button size="small" type="primary" onClick={() => void review(doc, "accept")}>پذیرش</Button>}
                {canReview && doc.status === "pending" && <Button size="small" danger onClick={() => setReturning(doc)}>برگشت</Button>}
              </Space>) },
          ]} />
      </Card>
      <div><Button icon={<ArrowRightOutlined />} onClick={() => navigate("/projects")}>بازگشت به پروژه‌ها</Button></div>
      <Modal open={resultOpen} title="ثبت نتیجهٔ نهایی ارزیابی" okText="ثبت و تکمیل پروژه" cancelText="انصراف" onCancel={() => setResultOpen(false)} destroyOnClose
        onOk={async () => {
          const v = await resultForm.validateFields();
          try { await projectsService.saveResult(accessToken, project.id, v); setResultOpen(false); await load(); }
          catch (reason) { setError(reason instanceof Error ? reason.message : "ثبت نتیجه انجام نشد."); }
        }}>
        {repHint && <Alert style={{ marginBottom: 12 }} type={repHint.received < repHint.total ? "warning" : "success"} showIcon
          message={`گزارش ارزیابی دریافت‌شده: ${toFa(repHint.received)} از ${toFa(repHint.total)}${repHint.avg !== null ? ` — میانگین امتیاز گزارش‌ها: ${toFa(repHint.avg)}` : ""}`}
          description={repHint.received < repHint.total ? "گزارش برخی اعضای تیم هنوز دریافت نشده است؛ پیش از ثبت نتیجه نهایی، دریافت همهٔ گزارش‌ها را بررسی کنید." : undefined} />}
        <Form form={resultForm} layout="vertical" requiredMark={false}>
          <Form.Item name="level" label="سطح ارزیابی"><Radio.Group options={[{ value: "m", label: "ارزیابی کامل (۱۰۰۰ امتیازی)" }, { value: "c", label: "گواهینامهٔ تعهد به تعالی" }]} /></Form.Item>
          {resultLevel === "c" ? (
            <Form.Item name="score" label="امتیاز گزارش (از ۱۰۰)" rules={[{ required: true, message: "امتیاز را وارد کنید." }]}><InputNumber min={0} max={100} style={{ width: "100%" }} /></Form.Item>
          ) : (
            <>
              <Form.Item name="enablers" label="امتیاز توانمندسازها (از ۵۵۰)" rules={[{ required: true, message: "امتیاز را وارد کنید." }]}><InputNumber min={0} max={550} style={{ width: "100%" }} /></Form.Item>
              <Form.Item name="results" label="امتیاز نتایج (از ۴۵۰)" rules={[{ required: true, message: "امتیاز را وارد کنید." }]}><InputNumber min={0} max={450} style={{ width: "100%" }} /></Form.Item>
              <Form.Item name="kpPct" label="امتیاز فرایندها و نتایج مشتریان و نتایج کلیدی عملکرد (٪ از امتیاز کل)" rules={[{ required: true, message: "درصد را وارد کنید." }]}><InputNumber min={0} max={100} style={{ width: "100%" }} /></Form.Item>
            </>
          )}
        </Form>
      </Modal>
      <Modal open={returning !== null} title="برگشت سند به سازمان" okText="ثبت برگشت" cancelText="انصراف" okButtonProps={{ disabled: !note.trim() }} onOk={() => returning && void review(returning, "return", note)} onCancel={() => setReturning(null)}>
        <Input.TextArea rows={4} value={note} onChange={event => setNote(event.target.value)} placeholder="دلیل برگشت را بنویسید" maxLength={1000} />
      </Modal>
    </div>
  );
}
