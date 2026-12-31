import { useCallback, useEffect, useState, type ReactNode } from "react";
import { Alert, Button, Card, Descriptions, Empty, Progress, Radio, Space, Spin, Table, Tag, Typography } from "antd";
import { ArrowRightOutlined, CheckCircleFilled } from "@ant-design/icons";
import { useNavigate, useParams } from "react-router";
import { useAuth } from "../auth/AuthProvider";
import { useCenter } from "../components/layout/CenterContext";
import SubmissionDownload from "../components/common/SubmissionDownload";
import { ExportIcons } from "../components/common/CardKit";
import ProjectReports from "../components/evaluation/ProjectReports";
import { Eval360ResultsView, EvalLogCard } from "../components/evaluation/Eval360Forms";
import { STATUS_FA } from "../components/evaluation/AssessorEvaluation";
import ArchiveStep, { type ArchiveInfo } from "../components/evaluation/ArchiveStep";
import { archiveDoneOf, percentOfStep } from "../components/evaluation/StepCards";
import type { Eval360Detail } from "../components/evaluation/eval360Types";
import { awardOf } from "../lib/excellenceRules";
import { ARCHIVE_STEP, EVAL_STEP, MANUAL_STEPS, PROJECT_STEP_TITLES, RESULT_STEP, STEP_STATE_LABEL, type StepState } from "../lib/projectSteps";
import { runReport } from "../lib/report/run";
import { centerProjectFullReport } from "../lib/report/reports/centerProjectFull";
import { toFa } from "../modules/declarations";
import { loadProjectBundle, projectsService } from "../modules/projects";
import { submissionsService } from "../modules/submissions";

const { Title, Text, Paragraph } = Typography;
interface Member { userId: string; fullName: string; role: "lead_assessor" | "assessor" }
interface Rec {
  id: string; code: string; title: string; status: string; organizationName: string; modelTitle: string; modelVersion: string; team: Member[];
  result?: { level: "m" | "c"; score: number }; steps?: StepState[]; eval360?: { done: number; total: number }; archive?: ArchiveInfo | null;
}
interface Doc { id: string; kind: "statement" | "assessment"; title: string; status: "pending" | "accepted" | "returned"; reviewNote: string | null; submittedAt: string; submittedByName: string; hasFile?: boolean }
interface Rep { userId: string; fullName: string; role: string; received: boolean; sentAt: string | null; summary: { score: number; completion: number } | null }
const KIND = { statement: "اظهارنامه", assessment: "گزارش ارزیابی میدانی" } as const;
const DOC_STATUS = { pending: { text: "در انتظار بررسی", color: "gold" }, accepted: { text: "پذیرفته‌شده", color: "green" }, returned: { text: "برگشت‌خورده", color: "red" } } as const;
const ABOUT: Record<number, string> = {
  2: "ارزیابی تیمی: اعضای تیم یافته‌های انفرادی خود را در جلسهٔ تیمی تجمیع و درباره امتیازها و شواهد هم‌نظر می‌شوند.",
  3: "بازدید از محل: تیم ارزیابی شواهد اظهارنامه را در محل سازمان راستی‌آزمایی می‌کند و گزارش ارزیابی میدانی تهیه می‌شود.",
  4: "اجماع نهایی: سرارزیاب با تیم، امتیاز نهایی و سطح پیشنهادی جایزه را به اجماع می‌رساند.",
  5: "کمیته علمی: گزارش اجماع تیم از نظر روش‌شناسی و انطباق با الگوی تعالی بررسی می‌شود.",
  6: "کمیته داوری: سطح پیشنهادی جایزه برای تصمیم نهایی به کمیته داوری ارائه می‌شود.",
};

/** One step of a project as a page: what has been done in that step, its status and its documents. */
export default function ProjectStep() {
  const { id = "", n = "1" } = useParams();
  const idx = Math.min(Math.max(Number(n) || 1, 1), PROJECT_STEP_TITLES.length) - 1;
  const navigate = useNavigate();
  const { accessToken } = useAuth();
  const { user, isHead } = useCenter();
  const [project, setProject] = useState<Rec | null | undefined>(undefined);
  const [docs, setDocs] = useState<Doc[]>([]);
  const [reps, setReps] = useState<Rep[]>([]);
  const [ev, setEv] = useState<Eval360Detail | null>(null);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    try {
      const rec = await projectsService.get<Rec>(accessToken, id);
      setProject(rec);
      setDocs(await submissionsService.list<Doc>(accessToken, { projectId: id }).catch(() => []));
      setReps(await projectsService.assessorReports<Rep>(accessToken, id).catch(() => []));
      setEv(user && idx === EVAL_STEP ? await projectsService.eval360<Eval360Detail>(accessToken, id, user.id).catch(() => null) : null);
      setError("");
    } catch (e) { setProject(null); setError(e instanceof Error ? e.message : "بارگذاری انجام نشد."); }
  }, [accessToken, id, user, idx]);
  useEffect(() => { void load(); }, [load]);

  const back = <Button icon={<ArrowRightOutlined />} onClick={() => navigate(`/projects/${id}`)}>بازگشت به پروژه</Button>;
  if (project === undefined) return <div className="data-state" role="status"><Spin /></div>;
  if (!project) return <div className="page-stack">{error && <Alert type="error" showIcon message={error} />}<Empty description="پروژه پیدا نشد." />{back}</div>;

  const steps = project.steps ?? PROJECT_STEP_TITLES.map(() => "wait" as StepState);
  const state = steps[idx] ?? "wait";
  const open = ["assessment_in_progress", "consensus", "completed"].includes(project.status);
  const canMark = open && project.status !== "completed" && MANUAL_STEPS.includes(idx) && (isHead || (user?.roles ?? []).includes("lead_assessor"));
  const mark = async (s: StepState) => {
    try { await projectsService.setStep(accessToken, id, { actorId: user?.id, index: idx, state: s }); await load(); }
    catch (e) { setError(e instanceof Error ? e.message : "ثبت وضعیت گام انجام نشد."); }
  };
  const meta = (d: Doc) => ({ پروژه: `${project.title} (${project.code})`, سازمان: project.organizationName, "نوع سند": KIND[d.kind], عنوان: d.title, وضعیت: DOC_STATUS[d.status].text, "ارسال‌کننده": d.submittedByName, "زمان ارسال": new Date(d.submittedAt).toLocaleString("fa-IR"), توضیح: d.reviewNote ?? "" });
  const docTable = (list: Doc[], empty: string) => (
    <Table<Doc> rowKey="id" size="small" pagination={false} scroll={{ x: 640 }} locale={{ emptyText: empty }} dataSource={list} columns={[
      { title: "عنوان", dataIndex: "title" }, { title: "ارسال‌کننده", dataIndex: "submittedByName" },
      { title: "زمان", dataIndex: "submittedAt", render: (v: string) => new Date(v).toLocaleString("fa-IR") },
      { title: "وضعیت", dataIndex: "status", render: (v: Doc["status"]) => <Tag color={DOC_STATUS[v].color}>{DOC_STATUS[v].text}</Tag> },
      { title: "توضیح", dataIndex: "reviewNote" },
      { title: "سند", key: "a", render: (_: unknown, d) => <SubmissionDownload id={d.id} hasFile={d.hasFile} title={`${KIND[d.kind]} — ${d.title}`} fileStem={`${project.code}-${d.kind}`} meta={meta(d)} /> },
    ]} />
  );
  const team = (
    <Card size="small" className="content-card" title="تیم ارزیابی">
      <Space wrap>{project.team.map((m) => <Tag key={m.userId} color={m.role === "lead_assessor" ? "blue" : "default"}>{m.fullName} · {m.role === "lead_assessor" ? "سرارزیاب" : "ارزیاب"}</Tag>)}</Space>
    </Card>
  );
  const got = reps.filter((r) => r.received && r.summary);
  const avg = got.length ? Math.round((got.reduce((a, r) => a + (r.summary?.score ?? 0), 0) / got.length) * 10) / 10 : null;
  const exportEval = () => loadProjectBundle(accessToken, id, user?.id, STATUS_FA[project.status] ?? project.status).then((b) => centerProjectFullReport(b, "evaluation"));

  let body: ReactNode;
  if (idx === 0) {
    body = <Card size="small" className="content-card" title="اظهارنامهٔ دریافتی از سازمان تحت ارزیابی">{docTable(docs.filter((d) => d.kind === "statement"), "هنوز اظهارنامه‌ای از سازمان دریافت نشده است.")}</Card>;
  } else if (idx === 1) {
    body = <><Paragraph type="secondary">چهار نسخهٔ ارزیابی انفرادی: گزارش سه ارزیاب و یک سرارزیاب همین پروژه.</Paragraph><ProjectReports projectId={id} /></>;
  } else if (idx === 2 || idx === 3 || idx === 4) {
    body = (
      <Space direction="vertical" size={12} style={{ width: "100%" }}>
        <Alert type="info" showIcon message={ABOUT[idx]} />
        {team}
        {idx === 2 && <Card size="small" className="content-card" title="نسخه‌های ارزیابی انفرادی ورودی جلسهٔ تیمی"><Text>{toFa(reps.filter((r) => r.received).length)} از {toFa(reps.length)} گزارش دریافت شده است.</Text></Card>}
        {idx === 3 && <Card size="small" className="content-card" title="گزارش‌های ارزیابی میدانی دریافتی">{docTable(docs.filter((d) => d.kind === "assessment"), "هنوز گزارش ارزیابی میدانی دریافت نشده است.")}</Card>}
        {idx === 4 && <Card size="small" className="content-card" title="جمع‌بندی گزارش‌های تیم">{avg === null ? <Text type="secondary">هنوز گزارشی با امتیاز دریافت نشده است.</Text> : <Text>میانگین امتیاز {toFa(got.length)} گزارش دریافت‌شده: <b>{toFa(avg)}</b></Text>}</Card>}
      </Space>
    );
  } else if (idx === 5 || idx === 6) {
    body = <Space direction="vertical" size={12} style={{ width: "100%" }}><Alert type="info" showIcon message={ABOUT[idx]} />{team}<Card size="small" className="content-card" title="وضعیت این گام"><Text>{STEP_STATE_LABEL[state]}</Text> — وضعیت را سرارزیاب یا رئیس مرکز ثبت می‌کند.</Card></Space>;
  } else if (idx === RESULT_STEP) {
    body = (
      <Card size="small" className="content-card" title="نتیجهٔ نهایی ارزیابی">
        {project.result ? <Descriptions bordered column={1} size="small"><Descriptions.Item label="سطح جایزه">{awardOf(project.result).label}</Descriptions.Item><Descriptions.Item label="امتیاز">{toFa(project.result.score)} از {project.result.level === "c" ? "۱۰۰" : "۱۰۰۰"}</Descriptions.Item></Descriptions> : <Text type="secondary">نتیجهٔ نهایی هنوز ثبت نشده است؛ پس از ثبت، این گام تکمیل می‌شود.</Text>}
      </Card>
    );
  } else if (idx === ARCHIVE_STEP) {
    body = <ArchiveStep project={project} actorId={user?.id} canAct={isHead} open={open} onChanged={load} />;
  } else {
    const t = project.eval360;
    body = (
      <Space direction="vertical" size={12} style={{ width: "100%" }}>
        <Card size="small" className="content-card" title="سند ارزشیابی این پروژه" extra={<ExportIcons onExcel={() => void runReport(exportEval, "xlsx")} onPdf={() => void runReport(exportEval, "pdf")} onWord={() => void runReport(exportEval, "docx")} />}>
          <Space direction="vertical" style={{ width: "100%" }}>
            <Text>فرم‌های ثبت‌نهایی‌شده: <b>{toFa(t?.done ?? 0)}</b> از {toFa(t?.total ?? 0)} (برای هر عضو یک فرم ارزشیابی و یک نظرسنجی)</Text>
            <Button type="primary" onClick={() => navigate(`/evaluation/${id}`)}>{isHead ? "ورود به ارزشیابی و ویرایش مراحل" : "ورود به ارزشیابی"}</Button>
          </Space>
        </Card>
        {ev?.results ? <Eval360ResultsView results={ev.results} axes={ev.axes} questions={ev.questions} yesNo={ev.yesNo} /> : <Alert type="info" showIcon message="نتایج کلی ارزشیابی فقط برای رئیس مرکز نمایش داده می‌شود." />}
        <EvalLogCard projectId={id} />
      </Space>
    );
  }

  return (
    <div className="page-stack">
      <div className="page-heading"><div><Title level={2}>{`گام ${toFa(idx + 1)}: ${PROJECT_STEP_TITLES[idx]}`}</Title><Text type="secondary">{project.title} · {project.code}</Text></div>{back}</div>
      {error && <Alert type="error" showIcon message={error} />}
      <Card className="content-card">
        <Space direction="vertical" style={{ width: "100%" }}>
          <Space>{state === "finish" && <CheckCircleFilled style={{ color: "#52c41a", fontSize: 20 }} aria-label="انجام شد" />}<Tag color={state === "finish" ? "green" : state === "process" ? "blue" : "default"}>{STEP_STATE_LABEL[state]}</Tag></Space>
          <Progress percent={percentOfStep(idx, state, project.eval360, archiveDoneOf(project.archive))} status={state === "finish" ? "success" : "normal"} format={(v) => `${toFa(v ?? 0)}٪`} />
          {canMark && <Radio.Group size="small" optionType="button" buttonStyle="solid" value={state} onChange={(e) => void mark(e.target.value as StepState)} options={(["wait", "process", "finish"] as StepState[]).map((v) => ({ value: v, label: STEP_STATE_LABEL[v] }))} />}
        </Space>
      </Card>
      {body}
    </div>
  );
}
