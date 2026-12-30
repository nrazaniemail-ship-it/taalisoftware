import { useCallback, useEffect, useState } from "react";
import { Alert, Button, Card, Input, Progress, Select, Space, Spin, Steps, Table, Tag, Typography, message } from "antd";
import { ArrowRightOutlined, ArrowLeftOutlined, SendOutlined } from "@ant-design/icons";
import { useNavigate, useParams } from "react-router";
import PageHeading from "../components/PageHeading";
import { useCenter } from "../components/layout/CenterContext";
import { useAuth } from "../auth/AuthProvider";
import { toFa } from "../modules/declarations";
import { assessorEvaluationReport } from "../lib/report/reports/centerReports";
import { openPdf } from "../components/evaluation/DeclarationPanel";
import { projectsService } from "../modules/projects";

interface Score { s: (number | null)[]; ov: number | null; sr: number | null; note: string }
interface Detail {
  projectId: string; code: string; title: string; organizationName: string; leadId: string; leadName: string; updatedAt: string | null; submitted: boolean;
  axes: { t: string; i: string[] }[];
  assessors: { userId: string; fullName: string }[];
  eval: { byAssessor: Record<string, Score>; strengths: string; submitted: boolean; updatedAt: string | null };
}
const SCORES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((i) => ({ value: i, label: toFa(i) }));
const blank = (n: number): Score => ({ s: Array.from({ length: n }, () => null), ov: null, sr: null, note: "" });

/** «ارزشیابی» of one project for its lead assessor: step by step, one step per axis, then the summary and «ارسال گزارش ارزشیابی». */
export default function LeadEvaluation({ embedded = false, projectId: forced, asId }: { embedded?: boolean; projectId?: string; /** person id of the lead when the Center head fills the forms for him */ asId?: string }) {
  const params = useParams();
  const projectId = forced ?? params.projectId ?? "";
  const navigate = useNavigate();
  const { user } = useCenter();
  const { accessToken } = useAuth();
  const [data, setData] = useState<Detail | null>(null);
  const [by, setBy] = useState<Record<string, Score>>({});
  const [strengths, setStrengths] = useState("");
  const [step, setStep] = useState(0);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [sentAt, setSentAt] = useState<string | null>(null);
  const [api, holder] = message.useMessage();

  const load = useCallback(async () => {
    try {
      const d = await projectsService.assessorEval<Detail>(accessToken, projectId);
      setData(d); setStrengths(d.eval.strengths);
      setBy(Object.fromEntries(d.assessors.map((a) => [a.userId, d.eval.byAssessor[a.userId] ?? blank(d.axes.length)])));
      const rows = await projectsService.assessorReports<{ role: string; evalSentAt: string | null }>(accessToken, projectId);
      setSentAt(rows.find((r) => r.role === "lead_assessor")?.evalSentAt ?? null);
    } catch (e) { setError(e instanceof Error ? e.message : "بارگذاری انجام نشد."); }
  }, [projectId, accessToken]);
  useEffect(() => { void load(); }, [load]);

  if (error) return <Alert type="error" showIcon message={error} />;
  if (!data || !user) return <div className="data-state"><Spin size="large" /></div>;
  if (data.leadId !== (asId ?? user.id)) return <Alert type="error" showIcon message="فقط سرارزیاب همین پروژه می‌تواند ارزشیابی را انجام دهد." />;

  const n = data.axes.length, last = n + 1, summary = n;
  const patch = (uid: string, f: (x: Score) => Score) => setBy((cur) => ({ ...cur, [uid]: f(cur[uid] ?? blank(n)) }));
  const save = async (submitted: boolean) => projectsService.saveAssessorEval(accessToken, projectId, { actorId: user.id, asId, byAssessor: by, strengths, submitted });
  const go = async (to: number) => {
    try { await save(false); setStep(to); } catch (e) { void api.error(e instanceof Error ? e.message : "ذخیره انجام نشد."); }
  };
  const missing = data.assessors.flatMap((a) => (by[a.userId]?.s ?? []).map((v, k) => (v === null ? `${a.fullName} — ${data.axes[k]!.t}` : null)).filter((x): x is string => !!x));
  const send = async () => {
    setBusy(true);
    try {
      await save(true);
      const d = await projectsService.assessorEval<Detail>(accessToken, projectId);
      await projectsService.saveEvaluationReport(accessToken, projectId, { actorId: user.id, asId, doc: assessorEvaluationReport(d) });
      void api.success("گزارش ارزشیابی در کارت پروژه ثبت شد.");
      await load();
    } catch (e) { void api.error(e instanceof Error ? e.message : "ارسال انجام نشد."); }
    finally { setBusy(false); }
  };
  const axisStep = step < n ? data.axes[step]! : null;

  return (
    <div className="page-stack">
      {holder}
      {!embedded && (
        <PageHeading title={`ارزشیابی ارزیابان — ${data.title}`} subtitle={`${data.organizationName} · ${data.code}`}
          extra={<Button icon={<ArrowRightOutlined />} onClick={() => navigate("/evaluation")}>بازگشت به کارت‌ها</Button>} />
      )}
      <Card className="content-card">
        <div style={{ overflowX: "auto", paddingBottom: 8 }}>
          <Steps size="small" current={step} onChange={(v) => void go(v)} style={{ minWidth: 640 }}
            items={[...data.axes.map((a, k) => ({ title: `${toFa(k + 1)}` , description: k === step ? a.t : undefined })), { title: "جمع‌بندی" }, { title: "ارسال" }]} />
        </div>
        <Progress percent={Math.round((step / last) * 100)} showInfo={false} />
        <Typography.Text type="secondary">گام {toFa(step + 1)} از {toFa(last + 1)} · مقیاس ۱ (خیلی ضعیف) تا ۱۰ (عالی) · با رفتن به گام بعد، پیش‌نویس ذخیره می‌شود.</Typography.Text>
      </Card>

      {axisStep && (
        <Card className="content-card" title={`${toFa(step + 1)}. ${axisStep.t}`}>
          <ul style={{ marginTop: 0 }}>{axisStep.i.map((x) => <li key={x}>{x}</li>)}</ul>
          <Table size="small" pagination={false} rowKey="userId" dataSource={data.assessors} columns={[
            { title: "ارزیاب", dataIndex: "fullName" },
            { title: "امتیاز", key: "s", render: (_: unknown, a) => <Select style={{ width: 90 }} allowClear placeholder="—" aria-label={`${axisStep.t} — ${a.fullName}`} options={SCORES} value={by[a.userId]?.s[step] ?? undefined} onChange={(v: number | undefined) => patch(a.userId, (x) => ({ ...x, s: x.s.map((y, j) => (j === step ? v ?? null : y)) }))} /> },
          ]} />
        </Card>
      )}

      {step === summary && (
        <Card className="content-card" title="جمع‌بندی دربارهٔ هر ارزیاب">
          <Table size="small" pagination={false} rowKey="userId" scroll={{ x: 520 }} dataSource={data.assessors} columns={[
            { title: "ارزیاب", dataIndex: "fullName" },
            { title: "جمع‌بندی (۱ تا ۱۰)", key: "ov", render: (_: unknown, a) => <Select style={{ width: 90 }} allowClear placeholder="—" aria-label={`جمع‌بندی — ${a.fullName}`} options={SCORES} value={by[a.userId]?.ov ?? undefined} onChange={(v: number | undefined) => patch(a.userId, (x) => ({ ...x, ov: v ?? null }))} /> },
            { title: "توضیحات", key: "note", render: (_: unknown, a) => <Input.TextArea rows={2} aria-label={`توضیح — ${a.fullName}`} value={by[a.userId]?.note ?? ""} onChange={(e) => patch(a.userId, (x) => ({ ...x, note: e.target.value }))} /> },
          ]} />
          <Typography.Paragraph style={{ margin: "12px 0 4px" }}>نظرات تکمیلی دربارهٔ نقاط قوت و زمینه‌های قابل بهبود تیم ارزیابی</Typography.Paragraph>
          <Input.TextArea rows={3} value={strengths} onChange={(e) => setStrengths(e.target.value)} />
        </Card>
      )}

      {step === last && (
        <Card className="content-card" title={<Space wrap>ارسال گزارش ارزشیابی{sentAt ? <Tag color="green">دریافت شد</Tag> : <Tag>دریافت نشده</Tag>}</Space>}>
          <Table size="small" pagination={false} rowKey="userId" dataSource={data.assessors} columns={[
            { title: "ارزیاب", dataIndex: "fullName" },
            { title: "محورهای امتیازدهی‌شده", key: "c", render: (_: unknown, a) => `${toFa((by[a.userId]?.s ?? []).filter((v) => v !== null).length)} از ${toFa(n)}` },
            { title: "میانگین", key: "m", render: (_: unknown, a) => { const v = (by[a.userId]?.s ?? []).filter((x): x is number => x !== null); return v.length ? toFa(Math.round((v.reduce((p, q) => p + q, 0) / v.length) * 100) / 100) : "—"; } },
            { title: "جمع‌بندی", key: "o", render: (_: unknown, a) => (by[a.userId]?.ov ? toFa(by[a.userId]!.ov!) : "—") },
          ]} />
          {missing.length > 0 && <Alert style={{ marginTop: 12 }} type="warning" showIcon message={`${toFa(missing.length)} امتیاز هنوز خالی است؛ برای ارسال باید همهٔ محورها برای هر ارزیاب پر شود.`} />}
          {sentAt && <Typography.Paragraph style={{ marginTop: 12 }}>آخرین ارسال: {new Date(sentAt).toLocaleString("fa-IR")}</Typography.Paragraph>}
          <Space style={{ marginTop: 12 }} wrap>
            <Button type="primary" icon={<SendOutlined />} loading={busy} disabled={missing.length > 0} onClick={() => void send()}>{sentAt ? "ارسال دوبارهٔ گزارش ارزشیابی" : "ارسال گزارش ارزشیابی"}</Button>
            <Button onClick={() => void openPdf(assessorEvaluationReport({ ...data, eval: { byAssessor: by, strengths } }))}>پیش‌نمایش PDF</Button>
          </Space>
        </Card>
      )}

      <Space>
        <Button icon={<ArrowRightOutlined />} disabled={step === 0} onClick={() => void go(step - 1)}>گام قبل</Button>
        <Button type="primary" icon={<ArrowLeftOutlined />} disabled={step === last} onClick={() => void go(step + 1)}>گام بعد</Button>
      </Space>
    </div>
  );
}
