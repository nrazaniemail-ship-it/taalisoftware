import { useMemo, useRef, useState } from "react";
import { evalBase, evalHome, evalSlots } from "./evalBase";
import SendFeedbackStep from "./SendFeedbackStep";
import { Navigate, Route, Routes, useNavigate, useParams } from "react-router";
import { Alert, Button, Card, Empty, Form, Input, Modal, Progress, Radio, Select, Space, Tag, Tooltip, Typography, message } from "antd";
import { ArrowRightOutlined, ImportOutlined } from "@ant-design/icons";
import EvalStep from "./EvalSteps";
import { Assess, Feedback } from "./EvalAssess";
import { CardIconActions, ExportIcons } from "../../components/common/CardKit";
import PageHeading from "../../components/PageHeading";
import { attachProjectFile, getProjectFile, listDeclarations, myLevel, toFa, completion as declCompletion, currentPerson } from "../../modules/declarations";
import { runEvalExport } from "../../lib/report/run";
import { importProjectBackup } from "../../lib/report/reports/evaluation";
import { CRITERIA } from "../../lib/legacyModel";
import { ROLE_LABEL, listPeople } from "../../lib/legacyPeople";
import {
  EVAL_STEPS, awardText, balance, canWorkOnAnyCriterion, canWorkOnStep, createEvaluation, evaluationCompletion, evaluationScore, getEvaluation, listEvaluations,
  removeEvaluation, scoringProgress, selectEvaluation, setCommitmentScore, setEvalAssignee, setSourceDeclaration, setSourceMode, sourceMode, stepProgress,
  projectTeam, setEvalTeam, toggleEvaluationOpen, updateEvaluation, type EvalLevel, type EvaluationProject,
} from "../../modules/evaluations";
import { COLORS } from "../../design-system/tokens";

const LEVELS: { value: EvalLevel; label: string }[] = [{ value: "m", label: "جایزه ملی (۱۰۰۰ امتیاز)" }, { value: "c", label: "گواهی تعهد (۸ محور)" }];
const fa = (n: number | string) => toFa(Math.round(Number(n) || 0));
const f1 = (x: number) => toFa((Math.round(x * 10) / 10).toString().replace(".", "٫"));

function useRefresh(): [number, () => void] { const [v, set] = useState(0); return [v, () => set((x) => x + 1)]; }

/* ───────────────────────── فهرست پروژه‌های ارزیابی ───────────────────────── */
function EvalList() {
  const navigate = useNavigate();
  const [version, refresh] = useRefresh();
  const [msg, holder] = message.useMessage();
  const [form] = Form.useForm<{ name: string; by: string }>();
  const [editForm] = Form.useForm<{ name: string; date: string; by: string; lvl: EvalLevel; lead?: string; assessors?: string[] }>();
  const [editing, setEditing] = useState<EvaluationProject | null>(null);
  const importInput = useRef<HTMLInputElement>(null);
  const items = useMemo(() => (version >= 0 ? listEvaluations() : []), [version]);
  const people = useMemo(() => (version >= 0 ? listPeople().filter((p) => p.r === "e" || p.r === "h") : []), [version]);

  const create = (v: { name: string; by: string }) => {
    try { const id = createEvaluation({ name: v.name, by: v.by ?? "" }); form.resetFields(); refresh(); navigate(`${evalBase()}/p/${id}`); } catch (e) { msg.error(e instanceof Error ? e.message : "ثبت انجام نشد."); }
  };
  const openEdit = (p: EvaluationProject) => { setEditing(p); const team = projectTeam(p); editForm.setFieldsValue({ name: p.name, date: p.date, by: p.by ?? "", lvl: p.lvl, lead: team.find((x) => x.r === "h")?.id, assessors: team.filter((x) => x.r !== "h").map((x) => x.id) }); };

  return (
    <div className="page-stack">
      {holder}
      <PageHeading title="ارزیابی" subtitle="ثبت و مدیریت پروژه‌های ارزیابی؛ امتیاز و درصد تکمیل هر پروژه خودکار محاسبه می‌شود" />
      {myLevel() >= 2 && (
        <Card className="content-card" title="ثبت پروژه ارزیابی">
          <Form form={form} layout="vertical" onFinish={create}>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "0 16px" }}>
              <Form.Item name="name" label="نام پروژه ارزیابی" rules={[{ required: true, whitespace: true, message: "نام را وارد کنید" }]}><Input maxLength={120} /></Form.Item>
              <Form.Item name="by" label="ارزیاب" initialValue="">
                <Select allowClear showSearch placeholder="انتخاب از فهرست افراد" options={people.map((p) => ({ value: p.n, label: `${p.n} — ${ROLE_LABEL[p.r]}` }))} />
              </Form.Item>
            </div>
            <Space wrap>
              <Button type="primary" htmlType="submit">➕ ثبت پروژه جدید</Button>
              <Tooltip title="ورود پروژه از فایل پشتیبان"><Button icon={<ImportOutlined />} aria-label="ورود پروژه از فایل پشتیبان" onClick={() => importInput.current?.click()} /></Tooltip>
              <input ref={importInput} type="file" accept=".json,application/json" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (!f) return; void f.text().then((x) => { try { msg.success(`پروژه وارد شد: ${importProjectBackup(x)}`); refresh(); } catch (er) { msg.error(er instanceof Error ? er.message : "فایل پشتیبان معتبر نیست."); } }); }} />
            </Space>
          </Form>
        </Card>
      )}
      <Typography.Text type="secondary">*تندیس زرین فقط به سازمانی با بیشترین امتیاز بالای ۷۰۱ می‌رسد؛ سایر سازمان‌های بالای ۶۰۱ تندیس سیمین می‌گیرند.</Typography.Text>
      {items.length === 0 ? <Card className="content-card"><Empty description="هنوز پروژه‌ای ثبت نشده است." /></Card> : items.map((p) => {
        const s = evaluationScore(p), c = evaluationCompletion(p), open = p.open !== 0;
        return (
          <Card key={p.id} className="content-card" size="small"
            title={<Space wrap><Typography.Text strong>{p.name}</Typography.Text><Tag>{p.code}</Tag><Tag color={p.lvl === "m" ? "blue" : "purple"}>{p.lvl === "m" ? "جایزه ملی" : "تعهد به تعالی"}</Tag>{p.by && <Typography.Text type="secondary">👤 {p.by}</Typography.Text>}</Space>}
            extra={<Space wrap>
              <Button type="primary" onClick={() => { selectEvaluation(p.id); navigate(`${evalBase()}/p/${p.id}`); }}>ورود</Button>
              <Button size="small" onClick={() => { toggleEvaluationOpen(p.id); refresh(); }}>{open ? "بستن ▲" : "باز کردن ▼"}</Button>
              <CardIconActions onEdit={() => openEdit(p)} onDelete={() => { removeEvaluation(p.id); refresh(); }} deleteTitle="این پروژه و تمام اطلاعات آن حذف شود؟" />
            </Space>}>
            {open && (
              <>
                <Typography.Paragraph type="secondary" style={{ margin: 0 }}>تاریخ ارزیابی: {p.date}</Typography.Paragraph>
                <Progress percent={c} format={(v) => `${fa(v ?? 0)}٪`} />
                <Typography.Paragraph style={{ margin: "6px 0" }}><b>امتیاز {fa(s)} {p.lvl === "m" ? "از ۱،۰۰۰" : "از ۱۰۰"}</b><br />{awardText(p)}</Typography.Paragraph>
                <ExportIcons onExcel={() => void runEvalExport("xl", p.id)} onPdf={() => void runEvalExport("pdf", p.id)} onWord={() => void runEvalExport("rdoc", p.id)} onBackup={() => void runEvalExport("pbk", p.id)} />
              </>
            )}
          </Card>
        );
      })}
      <Modal open={!!editing} title="ویرایش پروژه ارزیابی" okText="ذخیره" cancelText="انصراف" onCancel={() => setEditing(null)} onOk={() => editForm.submit()} destroyOnClose forceRender>
        <Form form={editForm} layout="vertical" onFinish={(v) => {
          if (!editing) return;
          if (v.lead || (v.assessors ?? []).length) { const err = setEvalTeam(editing.id, v.lead ?? "", v.assessors ?? []); if (err) { msg.error(err); return; } }
          updateEvaluation(editing.id, { name: v.name, date: v.date, by: v.by, lvl: v.lvl }); setEditing(null); refresh();
        }}>
          <Form.Item name="name" label="نام پروژه" rules={[{ required: true, whitespace: true, message: "نام را وارد کنید" }]}><Input /></Form.Item>
          <Form.Item name="by" label="ارزیاب"><Input /></Form.Item>
          <Form.Item name="date" label="تاریخ ارزیابی"><Input /></Form.Item>
          <Form.Item name="lvl" label="نوع ارزیابی"><Radio.Group options={LEVELS} /></Form.Item>
          <Form.Item name="lead" label="سرارزیاب" extra="از افراد دارای وظیفهٔ «سرارزیاب» انتخاب می‌شود.">
            <Select allowClear showSearch optionFilterProp="label" placeholder="انتخاب سرارزیاب" options={people.filter((q) => q.r === "h").map((q) => ({ value: q.id, label: q.n }))} />
          </Form.Item>
          <Form.Item name="assessors" label="ارزیابان (حداکثر سه نفر)">
            <Select mode="multiple" maxCount={3} showSearch optionFilterProp="label" placeholder="انتخاب ارزیابان" options={people.filter((q) => q.r === "e").map((q) => ({ value: q.id, label: q.n }))} />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}

/* ───────────────────────── انجام‌دهنده ───────────────────────── */
function Assignee({ p, which, index, onChange }: { p: EvaluationProject; which: "asg" | "asg4"; index: number; onChange: () => void }) {
  const people = listPeople();
  const a = (p[which] ?? {})[index] ?? "";
  const meId = currentPerson()?.id ?? "";
  const assignee = people.find((x) => x.id === a);
  if (!people.length) return <Typography.Text type="secondary">👤 برای تخصیص انجام‌دهنده، ابتدا فهرست افراد را در تنظیمات تکمیل کنید.</Typography.Text>;
  if (myLevel() >= 2) {
    return (
      <Space wrap>
        <span>👤 انجام‌دهنده:</span>
        <Select style={{ minWidth: 220 }} allowClear value={a || undefined} placeholder="— تعیین نشده —" aria-label="انجام‌دهنده"
          options={people.filter((x) => which === "asg" || x.r !== "z" || x.id === a).map((x) => ({ value: x.id, label: `${x.n} (${ROLE_LABEL[x.r]})` }))}
          onChange={(v) => { setEvalAssignee(p.id, which, index, v ?? ""); onChange(); }} />
      </Space>
    );
  }
  return (
    <Space wrap>
      <span>👤 انجام‌دهنده:</span>
      {a ? <b>{assignee?.n ?? "—"}</b> : <Typography.Text type="secondary">تعیین نشده</Typography.Text>}
      {a && meId && a === meId && <Button size="small" onClick={() => { setEvalAssignee(p.id, which, index, ""); onChange(); }}>رها کردن</Button>}
      {!a && meId && <Button size="small" onClick={() => { setEvalAssignee(p.id, which, index, meId); onChange(); }}>برعهده می‌گیرم</Button>}
    </Space>
  );
}

/* ───────────────────────── صفحه‌ی یک پروژه ───────────────────────── */
function UploadDeclaration({ id, onDone }: { id: string; onDone: () => void }) {
  const input = useRef<HTMLInputElement>(null), [note, setNote] = useState(""), [busy, setBusy] = useState(false);
  const { file, ups } = getProjectFile(id);
  return (
    <Space direction="vertical">
      <Typography.Text type="secondary">فایل اظهارنامه را آپلود کنید و آن را مطالعه کنید. در حالت آپلود، لینک زیرمعیارها در گام ۳ غیرفعال است.</Typography.Text>
      <input ref={input} type="file" hidden onChange={async (e) => {
        const f = e.target.files?.[0]; e.target.value = ""; if (!f) return;
        setBusy(true); try { setNote(await attachProjectFile(id, f)); } catch { setNote("ثبت فایل انجام نشد."); } setBusy(false); onDone();
      }} />
      <Button loading={busy} onClick={() => input.current?.click()}>⬆️ آپلود فایل اظهارنامه</Button>
      {file && <Typography.Text type="secondary">📎 {file.name} · {toFa(Math.round((file.size / 1024) * 10) / 10)} کیلوبایت</Typography.Text>}
      {note && <Typography.Text type="secondary">{note}</Typography.Text>}
      {ups && <Typography.Text type="secondary">✔ پردازش شد: {toFa(ups.n)} رویکرد شناسایی شد (معیارهای ۱ تا ۶: {ups.c.map((n) => toFa(n)).join("، ")}).</Typography.Text>}
    </Space>
  );
}

function Project() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const [, refresh] = useRefresh();
  const p = getEvaluation(id);
  if (!p) return <Navigate to={evalBase()} replace />;
  const steps = stepProgress(p), total = evaluationCompletion(p);
  const decls = listDeclarations();
  const mode = sourceMode(p), chosen = decls.find((d) => d.id === p.dz);
  const [sd, sa] = scoringProgress(p.id);
  const q = p.lvl === "m" ? balance(p.id) : null;
  const asgCount4 = Object.keys(p.asg4 ?? {}).length, asgCount7 = Object.values(p.asg ?? {}).filter(Boolean).length;

  const enter = (section: string) => { selectEvaluation(p.id); navigate(`${evalBase()}/step/${section}`); };

  return (
    <div className="page-stack">
      <PageHeading title={p.name} subtitle={`کد ${p.code} · ${p.date}`} extra={evalHome() ? null : <Button icon={<ArrowRightOutlined />} onClick={() => navigate(evalBase())}>بازگشت به لایه ارزیابی</Button>} />
      <Card className="content-card">
        <Progress percent={total} format={(v) => `${fa(v ?? 0)}٪`} />
        <Typography.Paragraph type="secondary" style={{ margin: 0 }}>تکمیل مراحل · تقسیم کار: {toFa(asgCount4)} از ۴ گام اول و {toFa(asgCount7)} از ۷ معیار گام پنجم تخصیص یافته است.</Typography.Paragraph>
        <Typography.Paragraph style={{ margin: "8px 0 0" }}><b>امتیاز {fa(evaluationScore(p))} {p.lvl === "m" ? "از ۱،۰۰۰" : "از ۱۰۰"}</b> — {awardText(p)}</Typography.Paragraph>
        {q && <Typography.Paragraph type="secondary" style={{ margin: "6px 0 0" }}>
          شاخص تعادل تعالی: اختلاف توانمندسازها ({f1(q.E)}) و نتایج ({f1(q.R)}) = {f1(q.diff)} · سقف مجاز (۲۰٪ امتیاز کل) = {f1(q.lim)} · <b style={{ color: q.ok ? COLORS.success : COLORS.danger }}>{q.ok ? "متعادل ✓" : "نامتعادل ✗"}</b><br />
          امتیاز فرایندها و نتایج مشتری و کلیدی عملکرد: {f1(q.kp)} از {f1(q.mx)} = {f1(q.pct)}٪ (شرط تندیس بلورین/سیمین ≥ ۴۱٪، زرین ≥ ۵۱٪)
        </Typography.Paragraph>}
      </Card>

      {evalHome() ? evalSlots().declaration : <Card className="content-card" size="small" title="📑 منبع ارزیابی: اظهارنامه">
        <Select style={{ width: "100%", maxWidth: 360 }} value={mode} aria-label="روش انتخاب اظهارنامه" onChange={(v: "d" | "u") => { setSourceMode(p.id, v); refresh(); }}
          options={[{ value: "d", label: "📑 انتخاب از اظهارنامه‌های موجود" }, { value: "u", label: "⬆️ آپلود اظهارنامه" }]} />
        <div style={{ marginTop: 10 }}>
          {mode === "d" ? (decls.length ? (
            <>
              <Typography.Paragraph type="secondary">یکی از اظهارنامه‌های ثبت‌شده را انتخاب کنید (درصد تکمیل هر کدام کنار نام آن است):</Typography.Paragraph>
              <Radio.Group value={p.dz} buttonStyle="solid" onChange={(e) => { setSourceDeclaration(p.id, e.target.value as string); refresh(); }}>
                <Space wrap>{decls.map((d) => <Radio.Button key={d.id} value={d.id}>{d.name} · {fa(declCompletion(d))}٪</Radio.Button>)}</Space>
              </Radio.Group>
              {chosen && <Typography.Paragraph type="secondary" style={{ margin: "8px 0 0" }}>اظهارنامه انتخاب‌شده: «{chosen.name}» · کد {chosen.code} · تکمیل {fa(declCompletion(chosen))}٪</Typography.Paragraph>}
            </>
          ) : <Alert type="info" showIcon message="هنوز اظهارنامه‌ای ثبت نشده است." action={<Button size="small" onClick={() => navigate("/portal/legacy/decl")}>رفتن به لایه اظهارنامه</Button>} />)
            : <UploadDeclaration id={p.id} onDone={refresh} />}
        </div>
      </Card>}

      {EVAL_STEPS.map((s, i) => {
        const v = steps[i] ?? 0, allowed = i < 4 ? canWorkOnStep(p, i) : canWorkOnAnyCriterion(p);
        return (
          <Card key={s.section} className="content-card" size="small"
            title={<Space wrap><Tag color="blue">{toFa(i + 1)}</Tag><b>{s.title}</b><Tag color={v >= 1 ? "green" : v > 0 ? "gold" : "default"}>تکمیل · {fa(v * 100)}٪{v >= 1 ? " ✓" : ""}</Tag></Space>}>
            <Typography.Paragraph type="secondary">{s.hint}</Typography.Paragraph>
            {i === 4 && (p.lvl === "m"
              ? <Typography.Paragraph type="secondary">امتیاز فعلی {fa(evaluationScore(p))} از ۱،۰۰۰ · {toFa(sd)} از {toFa(sa)} زیرمعیار</Typography.Paragraph>
              : <div style={{ marginBottom: 8 }}><Typography.Text type="secondary">امتیاز هشت محور (۰ تا ۱۰۰)</Typography.Text>
                <Input type="number" min={0} max={100} aria-label="امتیاز" style={{ maxWidth: 160, display: "block" }} defaultValue={p.cs ?? 0} onChange={(e) => { setCommitmentScore(p.id, Number(e.target.value)); refresh(); }} /></div>)}
            {i < 4 && <div style={{ marginBottom: 8 }}><Assignee p={p} which="asg4" index={i} onChange={refresh} /></div>}
            {i === 4 && p.lvl === "m" && (
              <details style={{ marginBottom: 8 }}>
                <summary>تخصیص ۷ معیار به انجام‌دهنده</summary>
                {CRITERIA.map((x, c) => <div key={x.n} style={{ margin: "6px 0" }}><b>{toFa(c + 1)}. {x.n}</b><div><Assignee p={p} which="asg" index={c} onChange={refresh} /></div></div>)}
              </details>
            )}
            {allowed
              ? <Button type="primary" onClick={() => enter(s.section)}>{s.icon} ورود</Button>
              : <Typography.Text type="secondary">🔒 این گام به شما محول نشده است.</Typography.Text>}
          </Card>
        );
      })}
      <Card className="content-card" size="small" title="🧾 گزارش بازخورد"><Typography.Paragraph type="secondary">امتیاز کل، نقاط قوت و زمینه‌های بهبود برای ارائه به سازمان.</Typography.Paragraph><Button onClick={() => enter("fback")}>ورود به گزارش بازخورد</Button></Card>
      <SendFeedbackStep evaluationId={p.id} />
    </div>
  );
}

/* ───────────────────────── گام‌های داخلی ───────────────────────── */
function StepRoute() {
  const { section = "" } = useParams();
  if (["ki", "fp", "ms", "kp"].includes(section)) return <EvalStep />;
  if (section === "assess") return <Assess />;
  if (section === "fback") return <Feedback />;
  return <Navigate to={evalBase()} replace />;
}

export default function Evaluation() {
  return (
    <Routes>
      <Route index element={evalHome() ? <Navigate to={`p/${evalHome()}`} replace /> : <EvalList />} />
      <Route path="p/:id" element={<Project />} />
      <Route path="step/:section" element={<StepRoute />} />
      <Route path="*" element={<Navigate to={evalBase()} replace />} />
    </Routes>
  );
}
