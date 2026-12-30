import { useEffect, useState } from "react";
import { Alert, Button, Card, Input, Radio, Select, Space, Table, Tag, Typography, message } from "antd";
import { SendOutlined, SaveOutlined } from "@ant-design/icons";
import { toFa } from "../../modules/declarations";
import { useAuth } from "../../auth/AuthProvider";
import { projectsService } from "../../modules/projects";
import type { Eval360Detail, Eval360Results, Eval360Score, EvalLogItem, PeerFormData, SurveyData } from "./eval360Types";

const { Text, Paragraph } = Typography;
const SCORES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((i) => ({ value: i, label: toFa(i) }));
const SCALE = "مقیاس ۱ تا ۱۰: ۱ و ۲ خیلی ضعیف · ۳ و ۴ ضعیف · ۵ و ۶ قابل قبول · ۷ و ۸ خوب · ۹ و ۱۰ عالی";
const num = (v: number) => (v > 0 ? toFa(Math.round(v * 100) / 100) : "—");
const blank = (n: number): Eval360Score => ({ s: Array.from({ length: n }, () => null), ov: null, sr: null, note: "" });
const when = (iso: string | null | undefined) => (iso ? new Date(iso).toLocaleString("fa-IR") : "—");

interface FormProps { detail: Eval360Detail; actorId: string; /** person the forms belong to when the head fills them for a member */ asId?: string; onSaved: (d: Eval360Detail) => void }

/** Form 1 of an assessor: the other team members (lead assessor included), axis by axis, then the overall judgement. */
export function PeerForm({ detail, actorId, asId, onSaved }: FormProps) {
  const { accessToken } = useAuth();
  const [api, holder] = message.useMessage();
  const n = detail.axes.length;
  const [sc, setSc] = useState<Record<string, Eval360Score>>(() => Object.fromEntries(detail.targets.map((t) => [t.userId, detail.peer?.sc[t.userId] ?? blank(n)])));
  const [cm, setCm] = useState<string[]>(() => detail.axes.map((_, k) => detail.peer?.cm[k] ?? ""));
  const [gen, setGen] = useState(detail.peer?.gen ?? "");
  const [eth, setEth] = useState(detail.peer?.eth ?? "");
  const [busy, setBusy] = useState(false);
  const patch = (uid: string, f: (x: Eval360Score) => Eval360Score) => setSc((cur) => ({ ...cur, [uid]: f(cur[uid] ?? blank(n)) }));
  const missing = detail.targets.flatMap((t) => [...(sc[t.userId]?.s ?? [])].map((v, k) => (v === null ? `${t.fullName} — ${detail.axes[k]!.t}` : null)).filter(Boolean).concat(sc[t.userId]?.ov ? [] : [`${t.fullName} — جمع‌بندی`]));
  const save = async (submitted: boolean) => {
    setBusy(true);
    try {
      const body: Omit<PeerFormData, "updatedAt"> & { actorId: string; asId?: string } = { actorId, asId, sc, cm, gen, eth, submitted };
      onSaved(await projectsService.saveEval360Peer<Eval360Detail>(accessToken, detail.projectId, body));
      void api.success(submitted ? "ارزشیابی همکاران ثبت نهایی شد." : "پیش‌نویس ذخیره شد.");
    } catch (e) { void api.error(e instanceof Error ? e.message : "ذخیره انجام نشد."); }
    finally { setBusy(false); }
  };
  if (detail.targets.length === 0) return <Alert type="info" showIcon message="همکار دیگری در تیم این پروژه نیست." />;
  return (
    <Space direction="vertical" size={12} style={{ width: "100%" }}>
      {holder}
      <Paragraph type="secondary" style={{ margin: 0 }}>فرم ۱ — ارزشیابی عملکرد اعضای تیم ارزیابی توسط شما. سرارزیاب هم در فهرست است. {SCALE}</Paragraph>
      {detail.peer?.submitted && <Alert type="success" showIcon message={`ثبت نهایی شده در ${when(detail.peer.updatedAt)}؛ می‌توانید ویرایش و دوباره ثبت کنید.`} />}
      {detail.axes.map((axis, k) => (
        <Card key={axis.t} size="small" className="content-card" title={`${toFa(k + 1)}. ${axis.t}`}>
          <ul style={{ marginTop: 0, paddingInlineStart: 20 }}>{axis.i.map((x) => <li key={x}>{x}</li>)}</ul>
          <div className="table-scroll-region">
            <Table size="small" pagination={false} rowKey="userId" dataSource={detail.targets} columns={[
              { title: "همکار", key: "n", render: (_: unknown, t) => <Space>{t.fullName}{t.role === "lead_assessor" && <Tag color="blue">سرارزیاب</Tag>}</Space> },
              { title: "امتیاز", key: "s", width: 110, render: (_: unknown, t) => <Select style={{ width: 90 }} allowClear placeholder="—" aria-label={`${axis.t} — ${t.fullName}`} options={SCORES} value={sc[t.userId]?.s[k] ?? undefined}
                onChange={(v: number | undefined) => patch(t.userId, (x) => ({ ...x, s: x.s.map((y, i) => (i === k ? v ?? null : y)) }))} /> },
            ]} />
          </div>
          <Input.TextArea style={{ marginTop: 8 }} rows={2} placeholder="توضیحات تکمیلی" aria-label={`توضیحات ${axis.t}`} value={cm[k] ?? ""} onChange={(e) => setCm((cur) => cur.map((y, i) => (i === k ? e.target.value : y)))} />
        </Card>
      ))}
      <Card size="small" className="content-card" title="جمع‌بندی دربارهٔ هر همکار">
        <div className="table-scroll-region">
          <Table size="small" pagination={false} rowKey="userId" scroll={{ x: 560 }} dataSource={detail.targets} columns={[
            { title: "همکار", dataIndex: "fullName" },
            { title: "جمع‌بندی توانایی به‌عنوان ارزیاب", key: "ov", render: (_: unknown, t) => <Select style={{ width: 90 }} allowClear placeholder="—" aria-label={`جمع‌بندی — ${t.fullName}`} options={SCORES} value={sc[t.userId]?.ov ?? undefined} onChange={(v: number | undefined) => patch(t.userId, (x) => ({ ...x, ov: v ?? null }))} /> },
            { title: "توانایی ایفای نقش ارزیاب ارشد", key: "sr", render: (_: unknown, t) => <Select style={{ width: 90 }} allowClear placeholder="—" aria-label={`توانایی ارشد — ${t.fullName}`} options={SCORES} value={sc[t.userId]?.sr ?? undefined} onChange={(v: number | undefined) => patch(t.userId, (x) => ({ ...x, sr: v ?? null }))} /> },
          ]} />
        </div>
        <Paragraph style={{ margin: "12px 0 4px" }}>نظرات تکمیلی دربارهٔ نقاط قوت و زمینه‌های قابل بهبود تیم ارزیابی یا هر یک از اعضا (به‌ویژه ارزیاب ارشد)</Paragraph>
        <Input.TextArea rows={3} value={gen} onChange={(e) => setGen(e.target.value)} />
        <Paragraph style={{ margin: "12px 0 4px" }}>رفتار حرفه‌ای در ارزیابی وظیفهٔ ماست؛ در صورت مشاهدهٔ نقض جدی منشور اخلاقی، مرکز تعالی سازمانی را در جریان بگذارید</Paragraph>
        <Input.TextArea rows={2} value={eth} onChange={(e) => setEth(e.target.value)} />
      </Card>
      {missing.length > 0 && <Alert type="warning" showIcon message={`${toFa(missing.length)} امتیاز هنوز خالی است؛ برای ثبت نهایی همه باید پر شود (پیش‌نویس را می‌توان همین حالا ذخیره کرد).`} />}
      <Space wrap>
        <Button icon={<SaveOutlined />} loading={busy} onClick={() => void save(false)}>ذخیرهٔ پیش‌نویس</Button>
        <Button type="primary" icon={<SendOutlined />} loading={busy} disabled={missing.length > 0} onClick={() => void save(true)}>ثبت نهایی</Button>
      </Space>
    </Space>
  );
}

/** Form 2: survey about the national excellence award (lead assessor and assessors). */
export function SurveyForm({ detail, actorId, asId, onSaved }: FormProps) {
  const { accessToken } = useAuth();
  const [api, holder] = message.useMessage();
  const init = detail.survey;
  const [s, setS] = useState<(number | null)[]>(() => detail.questions.map((_, k) => init?.s[k] ?? null));
  const [t, setT] = useState({ t11: init?.t11 ?? "", y12: init?.y12 ?? "", y13: init?.y13 ?? "", y14: init?.y14 ?? "", t15: init?.t15 ?? "", nt: init?.nt ?? "" });
  const [busy, setBusy] = useState(false);
  const missing = s.filter((v) => v === null).length;
  const save = async (submitted: boolean) => {
    setBusy(true);
    try {
      const body: Omit<SurveyData, "updatedAt" | "submitted"> & { actorId: string; asId?: string; submitted: boolean } = { actorId, asId, s, ...t, submitted };
      onSaved(await projectsService.saveEval360Survey<Eval360Detail>(accessToken, detail.projectId, body));
      void api.success(submitted ? "نظرسنجی ثبت نهایی شد." : "پیش‌نویس ذخیره شد.");
    } catch (e) { void api.error(e instanceof Error ? e.message : "ذخیره انجام نشد."); }
    finally { setBusy(false); }
  };
  const yn = (key: "y12" | "y13" | "y14", label: string) => (
    <div key={key}><Paragraph style={{ margin: "12px 0 4px" }}>{label}</Paragraph>
      <Radio.Group value={t[key]} onChange={(e) => setT((c) => ({ ...c, [key]: e.target.value as string }))} options={[{ value: "yes", label: "بله" }, { value: "no", label: "خیر" }]} /></div>
  );
  return (
    <Space direction="vertical" size={12} style={{ width: "100%" }}>
      {holder}
      <Paragraph type="secondary" style={{ margin: 0 }}>فرم ۲ — نظرسنجی از ارزیابان ارشد و ارزیابان دربارهٔ جایزهٔ ملی تعالی سازمانی. {SCALE}</Paragraph>
      {detail.survey?.submitted && <Alert type="success" showIcon message={`ثبت نهایی شده در ${when(detail.survey.updatedAt)}؛ می‌توانید ویرایش و دوباره ثبت کنید.`} />}
      <Card size="small" className="content-card">
        <Table size="small" pagination={false} rowKey="k" dataSource={detail.questions.map((q, k) => ({ k, q }))} columns={[
          { title: "پرسش", key: "q", render: (_: unknown, r: { k: number; q: string }) => `${toFa(r.k + 1)}- ${r.q}` },
          { title: "امتیاز", key: "s", width: 110, render: (_: unknown, r: { k: number; q: string }) => <Select style={{ width: 90 }} allowClear placeholder="—" aria-label={r.q} options={SCORES} value={s[r.k] ?? undefined} onChange={(v: number | undefined) => setS((c) => c.map((y, i) => (i === r.k ? v ?? null : y)))} /> },
        ]} />
        <Paragraph style={{ margin: "12px 0 4px" }}>۱۱- چه پیشنهادهایی برای بهبود فرایند جایزه دارید؟</Paragraph>
        <Input.TextArea rows={3} value={t.t11} onChange={(e) => setT((c) => ({ ...c, t11: e.target.value }))} />
        {detail.yesNo.map(([key, label]) => yn(key as "y12" | "y13" | "y14", label))}
        <Paragraph style={{ margin: "12px 0 4px" }}>۱۵- با توجه به حضور شما در فرایند جایزه چه ارزش افزوده‌ای برای شما ایجاد شده است؟</Paragraph>
        <Input.TextArea rows={3} value={t.t15} onChange={(e) => setT((c) => ({ ...c, t15: e.target.value }))} />
        <Paragraph style={{ margin: "12px 0 4px" }}>نظرات تکمیلی</Paragraph>
        <Input.TextArea rows={3} value={t.nt} onChange={(e) => setT((c) => ({ ...c, nt: e.target.value }))} />
      </Card>
      {missing > 0 && <Alert type="warning" showIcon message={`${toFa(missing)} پرسش امتیازی هنوز بی‌پاسخ است؛ برای ثبت نهایی به هر ده پرسش پاسخ دهید.`} />}
      <Space wrap>
        <Button icon={<SaveOutlined />} loading={busy} onClick={() => void save(false)}>ذخیرهٔ پیش‌نویس</Button>
        <Button type="primary" icon={<SendOutlined />} loading={busy} disabled={missing > 0} onClick={() => void save(true)}>ثبت نهایی</Button>
      </Space>
    </Space>
  );
}

/** Overall results (sheet 3 of the form workbook): per evaluated member, per filled form, and the survey summary. Only the Center head sees it. */
export function Eval360ResultsView({ results, axes, questions, yesNo }: { results: Eval360Results; axes: { t: string }[]; questions: string[]; yesNo: [string, string][] }) {
  const avgOf = (a: (number | null)[]) => { const b = a.filter((x): x is number => !!x); return b.length ? b.reduce((t, x) => t + x, 0) / b.length : 0; };
  if (results.rows.length === 0 && results.surveys.length === 0) return <Alert type="info" showIcon message="هنوز فرمی ثبت نهایی نشده است." />;
  return (
    <Space direction="vertical" size={12} style={{ width: "100%" }}>
      <Card size="small" className="content-card" title="میانگین هر ارزیاب از همهٔ فرم‌ها">
        <div className="table-scroll-region">
          <Table size="small" pagination={false} rowKey="targetId" scroll={{ x: 900 }} dataSource={results.targets} columns={[
            { title: "ارزیاب", dataIndex: "target", fixed: "right" },
            { title: "تعداد فرم", dataIndex: "n", render: (v: number) => toFa(v) },
            ...axes.map((a, k) => ({ title: `${toFa(k + 1)}. ${a.t}`, key: `a${k}`, render: (_: unknown, r: Eval360Results["targets"][number]) => num(r.s[k] ?? 0) })),
            { title: "میانگین", dataIndex: "avg", render: num },
            { title: "جمع‌بندی کلی", dataIndex: "ov", render: num },
            { title: "توانایی ارشد", dataIndex: "sr", render: num },
          ]} />
        </div>
      </Card>
      <Card size="small" className="content-card" title="جزئیات فرم‌ها (تکمیل‌کننده ← ارزیاب)">
        <div className="table-scroll-region">
          <Table size="small" pagination={{ pageSize: 20, hideOnSinglePage: true }} rowKey={(r) => `${r.fillerId}-${r.targetId}`} scroll={{ x: 1100 }} dataSource={results.rows} columns={[
            { title: "تکمیل‌کننده", dataIndex: "filler", fixed: "right", render: (v: string, r) => <Space>{v}{r.fillerRole === "lead_assessor" && <Tag color="blue">سرارزیاب</Tag>}</Space> },
            { title: "ارزیاب", dataIndex: "target" },
            ...axes.map((_, k) => ({ title: toFa(k + 1), key: `a${k}`, render: (_v: unknown, r: Eval360Results["rows"][number]) => num(r.s[k] ?? 0) })),
            { title: "میانگین", dataIndex: "avg", render: num },
            { title: "جمع‌بندی", dataIndex: "ov", render: num },
            { title: "توانایی ارشد", dataIndex: "sr", render: num },
            { title: "میانگین رضایت", dataIndex: "m2", render: num },
            { title: "نظر کلی", dataIndex: "o2", render: num },
          ]} />
        </div>
      </Card>
      <Card size="small" className="content-card" title={`نظرسنجی جایزه — میانگین رضایت ${num(results.surveyMean)} · رضایت کلی ${num(results.surveyOverall)}`}>
        {results.surveys.length === 0 ? <Text type="secondary">هنوز نظرسنجی کامل‌شده‌ای نیست.</Text> : (
          <Space direction="vertical" size={12} style={{ width: "100%" }}>
            <Table size="small" pagination={false} rowKey="q" dataSource={[...questions.map((q, i) => ({ q: `${toFa(i + 1)}- ${q}`, v: avgOf(results.surveys.map((x) => x.s[i] ?? null)) })), { q: "میانگین رضایت (پرسش ۱ تا ۹)", v: results.surveyMean }]} columns={[{ title: "پرسش", dataIndex: "q" }, { title: "میانگین", dataIndex: "v", width: 110, render: num }]} />
            <ul style={{ margin: 0, paddingInlineStart: 20 }}>{yesNo.map(([k, l]) => <li key={k}>{l} — بله: {toFa(results.surveys.filter((x) => x[k as "y12"] === "yes").length)} · خیر: {toFa(results.surveys.filter((x) => x[k as "y12"] === "no").length)}</li>)}</ul>
            <div className="table-scroll-region">
              <Table size="small" pagination={false} rowKey="userId" scroll={{ x: 700 }} dataSource={results.surveys} columns={[
                { title: "پاسخ‌دهنده", dataIndex: "fullName", fixed: "right" },
                { title: "میانگین رضایت", dataIndex: "m2", render: num },
                { title: "رضایت کلی", dataIndex: "o2", render: num },
                { title: "پیشنهادها", dataIndex: "t11", render: (v: string) => v || "—" },
                { title: "ارزش افزوده", dataIndex: "t15", render: (v: string) => v || "—" },
                { title: "نظرات", dataIndex: "nt", render: (v: string) => v || "—" },
              ]} />
            </div>
          </Space>
        )}
      </Card>
    </Space>
  );
}

/** The project card's evaluation history (who did what and when). */
export function EvalLogList({ items }: { items: EvalLogItem[] }) {
  if (items.length === 0) return <Text type="secondary">هنوز عملیاتی در ارزشیابی این پروژه ثبت نشده است.</Text>;
  return (
    <ul style={{ margin: 0, paddingInlineStart: 20 }}>
      {items.map((x, i) => <li key={`${x.at}-${i}`}><b>{x.fullName}</b> {x.text} <Text type="secondary">({when(x.at)})</Text></li>)}
    </ul>
  );
}

/** Card with the evaluation history of one project (for the project's card page and the evaluation workspace). */
export function EvalLogCard({ projectId, reload = 0 }: { projectId: string; reload?: number }) {
  const { accessToken } = useAuth();
  const [items, setItems] = useState<EvalLogItem[] | null>(null);
  useEffect(() => {
    let live = true;
    projectsService.eval360Log<EvalLogItem>(accessToken, projectId).then((r) => { if (live) setItems(r); }).catch(() => { if (live) setItems([]); });
    return () => { live = false; };
  }, [projectId, accessToken, reload]);
  return <Card className="content-card" title="سوابق ارزشیابی">{items ? <EvalLogList items={items} /> : <Text type="secondary">در حال بارگذاری…</Text>}</Card>;
}
