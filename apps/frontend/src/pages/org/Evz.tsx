import { ExportIcons } from "../../components/common/CardKit";
import { Fragment, useRef, useState } from "react";
import { Alert, Button, Card, Collapse, Form, Input, Modal, Popconfirm, Progress, Select, Space, Table, Tag, Tooltip, Typography, message } from "antd";
import { ArrowDownOutlined, ArrowUpOutlined, DeleteOutlined, EditOutlined, ExportOutlined, ImportOutlined } from "@ant-design/icons";
import PageHeading from "../../components/PageHeading";
import { runReport } from "../../lib/report/run";
import { saveBlob } from "../../lib/report";
import { evzReport, type EvzKind } from "../../lib/report/reports/evz";
import { ROLE_LABEL } from "../../lib/legacyPeople";
import { toFa } from "../../modules/declarations";
import * as E from "../../modules/evaluations";

const fa = (n: number) => toFa(n);
const f2 = (v: number) => (v > 0 ? toFa(Math.round(v * 100) / 100) : "—");
const SCORES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((i) => ({ value: String(i), label: fa(i) }));
function Rate({ value, onChange, label }: { value: unknown; onChange: (v: string) => void; label: string }) {
  const v = E.evN(value);
  return <Select size="small" style={{ width: 68 }} allowClear value={v ? String(v) : undefined} placeholder="—" aria-label={label} options={SCORES} onChange={(x) => onChange(x ?? "")} />;
}

function Form1({ pid }: { pid: string }) {
  const [, setT] = useState(0), re = () => setT((x) => x + 1);
  const me = E.currentMember(), T = E.axes();
  if (!me) return <Alert type="warning" showIcon message="برای تکمیل فرم، ابتدا در تنظیمات ← نمایه نام خود را انتخاب کنید." />;
  const cols = E.columnsFor(me), r = E.getRecord(pid, me.n), sc = r?.f1?.sc ?? {}, cm = r?.f1?.cm ?? [];
  if (!cols.length) return <Alert type="info" showIcon message="ارزیاب دیگری در فهرست نیست. سرارزیاب باید افراد را با جایگاه «ارزیاب» یا «سرارزیاب» ثبت کند." />;
  const q = (n: string, k: number) => sc[n]?.s?.[k];
  const avg = (n: string) => E.evM(T.map((_, k) => E.evN(q(n, k))));
  return (
    <Space direction="vertical" style={{ width: "100%" }}>
      <Typography.Text type="secondary">تکمیل‌کننده: <b>{me.n}</b> ({ROLE_LABEL[me.r]}) · مقیاس: {E.EV_SCALE}</Typography.Text>
      <div style={{ overflowX: "auto" }}>
        <table style={{ borderCollapse: "collapse", width: "100%", fontSize: 13 }}>
          <thead><tr><th style={{ textAlign: "right", padding: 6 }}>محور ارزشیابی</th>{cols.map((c) => <th key={c.id} style={{ padding: 6 }}>ارزیاب {fa(E.evaluatorNo(c.n))}{c.r === "h" ? " (ارشد)" : ""}<br /><small>{c.n}</small></th>)}</tr></thead>
          <tbody>
            {T.map((s, k) => (
              <Fragment key={k}>
                <tr style={{ borderTop: "1px solid var(--ant-color-border, #ddd)" }}>
                  <td style={{ padding: 6 }}><b>{fa(k + 1)} – {s.t}</b>
                    <details><summary>معیارهای راهنما</summary><ul style={{ margin: 0 }}>{s.i.map((x) => <li key={x}>{x}</li>)}</ul></details></td>
                  {cols.map((c) => <td key={c.id} style={{ textAlign: "center" }}><Rate value={q(c.n, k)} label={`${s.t} — ${c.n}`} onChange={(v) => { E.setAxisScore(pid, me.n, c.n, k, v); re(); }} /></td>)}
                </tr>
                <tr><td colSpan={cols.length + 1} style={{ padding: "0 6px 6px" }}><Input.TextArea rows={2} defaultValue={cm[k] ?? ""} placeholder={`توضیحات تکمیلی برای محور ${fa(k + 1)}`} onBlur={(e) => E.setAxisComment(pid, me.n, k, e.target.value)} /></td></tr>
              </Fragment>
            ))}
            <tr style={{ background: "rgba(127,127,127,.12)" }}><td style={{ padding: 6 }}><b>میانگین امتیاز محورها</b></td>{cols.map((c) => <td key={c.id} style={{ textAlign: "center" }}>{f2(avg(c.n))}</td>)}</tr>
            <tr><td style={{ padding: 6 }}><b>جمع‌بندی نهایی توانایی ایشان به‌عنوان ارزیاب</b></td>{cols.map((c) => <td key={c.id} style={{ textAlign: "center" }}><Rate value={sc[c.n]?.ov} label={`جمع‌بندی ${c.n}`} onChange={(v) => { E.setOverall(pid, me.n, c.n, v); re(); }} /></td>)}</tr>
            <tr><td style={{ padding: 6 }}><b>توانایی ایفای نقش ارزیاب ارشد</b></td>{cols.map((c) => <td key={c.id} style={{ textAlign: "center" }}><Rate value={sc[c.n]?.sr} label={`ارشدی ${c.n}`} onChange={(v) => { E.setSenior(pid, me.n, c.n, v); re(); }} /></td>)}</tr>
          </tbody>
        </table>
      </div>
      <Typography.Text>نظرات تکمیلی درباره نقاط قوت و زمینه‌های قابل بهبود تیم ارزیابی (به‌ویژه ارزیاب ارشد)</Typography.Text>
      <Input.TextArea rows={3} defaultValue={r?.f1?.gen ?? ""} onBlur={(e) => E.setForm1Text(pid, me.n, "gen", e.target.value)} />
      <Typography.Text>در صورت مشاهدهٔ نقض جدی منشور اخلاقی، مرکز تعالی سازمانی را در جریان قرار دهید</Typography.Text>
      <Input.TextArea rows={2} defaultValue={r?.f1?.eth ?? ""} onBlur={(e) => E.setForm1Text(pid, me.n, "eth", e.target.value)} />
    </Space>
  );
}

function Form2({ pid }: { pid: string }) {
  const [, setT] = useState(0), re = () => setT((x) => x + 1);
  const me = E.currentMember();
  if (!me) return <Alert type="warning" showIcon message="برای تکمیل فرم، ابتدا در تنظیمات ← نمایه نام خود را انتخاب کنید." />;
  const g = E.getRecord(pid, me.n)?.f2 ?? {}, s = (g.s ?? []).map(E.evN);
  return (
    <Space direction="vertical" style={{ width: "100%" }}>
      <Typography.Text type="secondary">نظرسنجی از ارزیابان ارشد و ارزیابان درباره جایزهٔ ملی؛ به هر مورد امتیاز ۱ تا ۱۰ بدهید. {E.EV_SCALE}</Typography.Text>
      {E.EV_QUESTIONS.map((t, i) => (
        <div key={i} style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "center" }}><span>{fa(i + 1)}- {t}</span><Rate value={s[i]} label={`پرسش ${fa(i + 1)}`} onChange={(v) => { E.setQuestion(pid, me.n, i, v); re(); }} /></div>
      ))}
      <Typography.Text><b>میانگین رضایت (پرسش ۱ تا ۹):</b> {f2(E.evM(s.slice(0, 9)))} · <b>نظر کلی (پرسش ۱۰):</b> {f2(s[9] ?? 0)}</Typography.Text>
      <Typography.Text>۱۱ – چه پیشنهادهایی برای بهبود فرایند جایزه دارید؟</Typography.Text>
      <Input.TextArea rows={3} defaultValue={g.t11 ?? ""} onBlur={(e) => E.setForm2Field(pid, me.n, "t11", e.target.value)} />
      {E.EV_YESNO.map(([k, l]) => (
        <div key={k}><div>{l}</div><Select style={{ width: 120 }} allowClear placeholder="—" defaultValue={g[k as "y12"] || undefined} options={[{ value: "بله", label: "بله" }, { value: "خیر", label: "خیر" }]} onChange={(v) => E.setForm2Field(pid, me.n, k as "y12", v ?? "")} /></div>
      ))}
      <Typography.Text>۱۵ – ارزش افزودهٔ حضور شما در فرایند جایزه چه بوده است؟</Typography.Text>
      <Input.TextArea rows={3} defaultValue={g.t15 ?? ""} onBlur={(e) => E.setForm2Field(pid, me.n, "t15", e.target.value)} />
      <Typography.Text>نظرات تکمیلی</Typography.Text>
      <Input.TextArea rows={3} defaultValue={g.nt ?? ""} onBlur={(e) => E.setForm2Field(pid, me.n, "nt", e.target.value)} />
    </Space>
  );
}

function Results({ pid }: { pid: string }) {
  const head = E.isHead(), only = E.visibleFiller(), T = E.axes();
  const rs = E.rows(pid, only), ag = E.aggregate(rs), g2 = E.form2Rows(pid, only);
  const rec = head ? E.receipt(pid) : [];
  return (
    <Space direction="vertical" style={{ width: "100%" }}>
      <Typography.Text type="secondary">{head ? "نتایج همهٔ فرم‌های دریافت‌شده" : "نتایج فرم‌های تکمیل‌شده توسط شما (نتایج دیگران محرمانه و فقط برای سرارزیاب قابل مشاهده است)"}</Typography.Text>
      {head && <Space wrap>{rec.map((x) => <Tag key={x.name} color={x.f1 && x.f2 ? "green" : x.f1 || x.f2 ? "gold" : "default"}>{x.name} {x.f1 ? "①" : ""}{x.f2 ? "②" : ""}</Tag>)}<Typography.Text type="secondary">① فرم ۱ · ② فرم ۲ · ثبت‌شده روی این دستگاه: {fa(E.storedFormCount(pid))} تکمیل‌کننده</Typography.Text></Space>}
      {!rs.length && !g2.length && <Typography.Text type="secondary">هنوز فرمی تکمیل نشده است.</Typography.Text>}
      {ag.length > 0 && (
        <>
          <Typography.Title level={5} style={{ margin: 0 }}>نتیجهٔ کلی هر ارزیاب</Typography.Title>
          <Table size="small" pagination={false} rowKey="en" scroll={{ x: true }} dataSource={ag} columns={[
            { title: "رتبه", render: (_, __, i) => fa(i + 1) }, { title: "ارزیاب", dataIndex: "en" }, { title: "تعداد نظر", render: (_, a) => fa(a.n) },
            ...T.map((s, k) => ({ title: <span title={s.t}>محور {fa(k + 1)}</span>, render: (_: unknown, a: E.Aggregate) => f2(a.s[k]!) })),
            { title: "میانگین", render: (_, a) => <b>{f2(a.avg)}</b> }, { title: "جمع‌بندی", render: (_, a) => f2(a.ov) }, { title: "ارشدی", render: (_, a) => f2(a.sr) }, { title: "سطح", render: (_, a) => E.evBand(a.avg) },
          ]} />
          <Typography.Text type="secondary">{T.map((s, k) => `${fa(k + 1)}- ${s.t}`).join(" · ")}</Typography.Text>
          {ag.map((a) => <div key={a.en} style={{ display: "flex", alignItems: "center", gap: 8 }}><span style={{ width: 120 }}>{a.en}</span><Progress style={{ flex: 1 }} size="small" showInfo={false} percent={Math.round(a.avg * 10)} /><b>{f2(a.avg)}</b></div>)}
        </>
      )}
      {rs.length > 0 && (
        <>
          <Typography.Title level={5} style={{ margin: 0 }}>جدول تفصیلی</Typography.Title>
          <Table size="small" pagination={false} rowKey={(r) => `${r.fl}|${r.en}`} scroll={{ x: true }} dataSource={rs} columns={[
            { title: "تکمیل‌کننده", dataIndex: "fl" }, { title: "ارزیابی‌شونده", dataIndex: "en" },
            ...T.map((_, k) => ({ title: fa(k + 1), render: (__: unknown, r: E.Row) => f2(r.s[k]!) })),
            { title: "میانگین", render: (_, r) => <b>{f2(r.avg)}</b> }, { title: "جمع‌بندی", render: (_, r) => f2(r.ov) }, { title: "ارشدی", render: (_, r) => f2(r.sr) }, { title: "رضایت", render: (_, r) => f2(r.m2) }, { title: "نظر کلی", render: (_, r) => f2(r.o2) },
          ]} />
        </>
      )}
      {g2.length > 0 && (
        <>
          <Typography.Title level={5} style={{ margin: 0 }}>نتایج فرم ۲ (نظرسنجی دربارهٔ جایزه)</Typography.Title>
          <Table size="small" pagination={false} rowKey="q" dataSource={[...E.EV_QUESTIONS.map((q, i) => ({ q: `${fa(i + 1)}- ${q}`, v: E.evM(g2.map((x) => x.s[i] ?? 0)) })), { q: "میانگین رضایت (۱ تا ۹)", v: E.evM(g2.map((x) => x.m2)) }]} columns={[{ title: "پرسش", dataIndex: "q" }, { title: "میانگین", render: (_, r) => f2(r.v) }]} />
          <ul style={{ margin: 0 }}>{E.EV_YESNO.map(([k, l]) => <li key={k}>{l} — بله: {fa(g2.filter((x) => x.g[k as "y12"] === "بله").length)} · خیر: {fa(g2.filter((x) => x.g[k as "y12"] === "خیر").length)}</li>)}</ul>
          {([["t11", "پیشنهادهای بهبود فرایند جایزه"], ["t15", "ارزش افزودهٔ حضور در فرایند جایزه"], ["nt", "نظرات تکمیلی"]] as const).map(([k, l]) => {
            const a = g2.filter((x) => (x.g[k] ?? "").trim());
            return a.length ? <div key={k}><b>{l}</b><ul style={{ margin: 0 }}>{a.map((x) => <li key={x.fl}>{head ? <b>{x.fl}: </b> : null}{x.g[k]}</li>)}</ul></div> : null;
          })}
        </>
      )}
    </Space>
  );
}

function TemplateEditor({ onSaved }: { onSaved: () => void }) {
  const [msg, holder] = message.useMessage();
  const [rows, setRows] = useState(() => E.axes().map((s) => ({ t: s.t, i: s.i.join("\n") })));
  return (
    <Space direction="vertical" style={{ width: "100%" }}>
      {holder}
      <Typography.Text type="secondary">عنوان هر محور و معیارهای راهنما را می‌توانید اصلاح کنید (هر خط یک معیار). تعداد محورها ثابت است؛ تغییر قالب پس از تکمیل فرم‌ها ممکن است معنای امتیازهای قبلی را عوض کند.</Typography.Text>
      {rows.map((r, k) => (
        <Card key={k} size="small" title={`محور ${fa(k + 1)}`}>
          <Input value={r.t} aria-label={`عنوان محور ${fa(k + 1)}`} onChange={(e) => setRows(rows.map((x, j) => (j === k ? { ...x, t: e.target.value } : x)))} />
          <Input.TextArea style={{ marginTop: 6 }} rows={Math.min(8, r.i.split("\n").length + 1)} value={r.i} aria-label={`معیارهای محور ${fa(k + 1)}`} onChange={(e) => setRows(rows.map((x, j) => (j === k ? { ...x, i: e.target.value } : x)))} />
        </Card>
      ))}
      <Space>
        <Button type="primary" onClick={() => { E.saveAxes(rows); msg.success("قالب فرم ۱ ذخیره شد."); onSaved(); }}>💾 ذخیرهٔ قالب</Button>
        <Popconfirm title="قالب فرم ۱ به حالت پیش‌فرض برگردد؟" okText="بله" cancelText="خیر" onConfirm={() => { E.resetAxes(); setRows(E.axes().map((s) => ({ t: s.t, i: s.i.join("\n") }))); msg.success("قالب پیش‌فرض بازگردانی شد."); onSaved(); }}><Button>↩ قالب پیش‌فرض</Button></Popconfirm>
      </Space>
    </Space>
  );
}

function Files({ pid, onDone }: { pid: string; onDone: () => void }) {
  const head = E.isHead(), input = useRef<HTMLInputElement>(null);
  const send = (k: "proj" | "form") => {
    const r = E.buildExchange(k, pid);
    if ("error" in r) { void message.warning(r.error); return; }
    saveBlob(new Blob([r.text], { type: "application/json" }), r.name);
    void message.success(`فایل ${r.name} ساخته شد. ${r.hint}`);
  };
  const exp = (k: EvzKind, label: string) => (
    <Space wrap><Typography.Text type="secondary">{label}</Typography.Text>
      <ExportIcons className="inline-icons" onExcel={() => void runReport(() => evzReport(pid, k), "xlsx")} onPdf={() => void runReport(() => evzReport(pid, k), "pdf")} onWord={() => void runReport(() => evzReport(pid, k), "docx")} /></Space>
  );
  return (
    <Space direction="vertical" style={{ width: "100%" }}>
      <Typography.Text type="secondary">برای کار روی چند دستگاه: سرارزیاب فایل دوره را می‌فرستد، هر ارزیاب فرم‌های خود را به‌صورت فایل برمی‌گرداند و سرارزیاب آن‌ها را وارد می‌کند.</Typography.Text>
      <Space wrap>
        {head && <Tooltip title="ساخت فایل دورهٔ ارزشیابی"><Button icon={<ExportOutlined />} aria-label="ساخت فایل دورهٔ ارزشیابی" onClick={() => send("proj")} /></Tooltip>}
        <Tooltip title="ساخت فایل فرم‌های من"><Button icon={<ExportOutlined />} aria-label="ساخت فایل فرم‌های من" onClick={() => send("form")} /></Tooltip>
        <Tooltip title="دریافت فایل"><Button type="primary" icon={<ImportOutlined />} aria-label="دریافت فایل" onClick={() => input.current?.click()} /></Tooltip>
        <input ref={input} type="file" accept=".json,application/json" hidden onChange={async (e) => {
          const file = e.target.files?.[0]; e.target.value = ""; if (!file) return;
          const r = E.importExchange(await file.text());
          if (r.ok) void message.success(r.msg); else void message.error(r.msg);
          onDone();
        }} />
      </Space>
      {exp("f1", "خروجی فرم ۱")}
      {exp("f2", "خروجی فرم ۲")}
      {exp("res", "خروجی نتایج کلی")}
    </Space>
  );
}

export default function Evz({ embedded = false }: { embedded?: boolean }) {
  const [msg, holder] = message.useMessage();
  const [, setT] = useState(0), re = () => setT((x) => x + 1);
  const [form] = Form.useForm(), [editing, setEditing] = useState<E.Period | null>(null), [editForm] = Form.useForm();
  const head = E.isHead(), me = E.currentMember(), list = E.listPeriods(), cur = E.currentPeriod();
  return (
    <div className="page-stack">
      {holder}
      {!embedded && <PageHeading title="ارزشیابی ۳۶۰ درجه ارزیابان" subtitle="مرحله ۱: ارزشیابی عملکرد اعضای تیم ارزیابی در ۸ محور · مرحله ۲: نظرسنجی دربارهٔ جایزه" />}
      {!me && <Alert type="warning" showIcon message="برای تکمیل فرم‌ها ابتدا در تنظیمات ← نمایه نام خود را انتخاب کنید." />}
      {head && (
        <Card className="content-card" title="ثبت دورهٔ ارزشیابی">
          <Form form={form} layout="vertical" initialValues={{ year: E.defaultYear() }} onFinish={(v) => { try { E.addPeriod({ name: v.name ?? "", org: v.org ?? "", orgCode: v.orgCode, year: v.year }); form.resetFields(); re(); } catch (e) { msg.error(e instanceof Error ? e.message : "ثبت انجام نشد."); } }}>
            <Form.Item name="name" label="عنوان دوره" rules={[{ required: true, message: "عنوان دوره را وارد کنید." }]}><Input maxLength={80} placeholder="مثلاً ارزشیابی تیم ارزیابی ۱۴۰۵" /></Form.Item>
            <Form.Item name="org" label="نام سازمان متقاضی ارزیابی" rules={[{ required: true, message: "نام سازمان را وارد کنید." }]}><Input maxLength={80} /></Form.Item>
            <Space wrap><Form.Item name="orgCode" label="کد سازمان"><Input maxLength={30} /></Form.Item><Form.Item name="year" label="سال ارزیابی"><Input inputMode="numeric" maxLength={4} /></Form.Item></Space>
            <Button type="primary" htmlType="submit">➕ ثبت دورهٔ ارزشیابی</Button>
          </Form>
        </Card>
      )}
      {!list.length && <Card className="content-card"><Typography.Text type="secondary">{head ? "هنوز دوره‌ای ثبت نشده است." : "هنوز دورهٔ ارزشیابی‌ای در این دستگاه نیست. فایل «دورهٔ ارزشیابی» را که سرارزیاب می‌فرستد با دکمهٔ «تبادل فایل» وارد کنید."}</Typography.Text></Card>}
      {list.map((p, i) => {
        const sel = cur?.id === p.id, pr = me ? E.progress(p.id, me.n) : { a: 0, b: 0, g: 0 };
        return (
          <Card key={p.id} className="content-card" title={<span>🧭 {p.name} <Tag>{p.code}</Tag></span>} extra={
            <Space>
              {head && i > 0 && <Button size="small" icon={<ArrowUpOutlined />} aria-label="بالا" onClick={() => { E.movePeriod(p.id, -1); re(); }} />}
              {head && i < list.length - 1 && <Button size="small" icon={<ArrowDownOutlined />} aria-label="پایین" onClick={() => { E.movePeriod(p.id, 1); re(); }} />}
              {head && <Button size="small" icon={<EditOutlined />} aria-label="ویرایش" onClick={() => { setEditing(p); editForm.setFieldsValue({ name: p.name, org: p.org, orgCode: p.orgCode, year: p.year }); }} />}
              {head && <Popconfirm title={`«${p.name}» حذف شود؟ (همراه با همهٔ فرم‌های ثبت‌شدهٔ این دوره)`} okText="حذف" cancelText="انصراف" onConfirm={() => { E.removePeriod(p.id); re(); }}><Button size="small" danger icon={<DeleteOutlined />} aria-label="حذف" /></Popconfirm>}
              <Button size="small" onClick={() => { E.togglePeriod(p.id); re(); }}>{p.open === 0 ? "▼" : "▲"}</Button>
            </Space>}>
            {p.open !== 0 && (
              <Space direction="vertical" style={{ width: "100%" }}>
                <Typography.Text type="secondary">سازمان: {p.org || "—"} · کد سازمان: {p.orgCode || "—"} · سال {toFa(p.year ?? "")} · ثبت: {p.date}</Typography.Text>
                {me && <Space wrap><Tag color={pr.b && pr.a >= pr.b ? "green" : pr.a ? "gold" : "default"}>مرحله ۱ · {fa(pr.a)} از {fa(pr.b)} ارزیاب</Tag><Tag color={pr.g >= 10 ? "green" : pr.g ? "gold" : "default"}>مرحله ۲ · {fa(pr.g)} از ۱۰ پرسش</Tag></Space>}
                {!sel ? <Button type="primary" onClick={() => { E.selectPeriod(p.id); re(); }}>باز کردن فرم‌های این دوره</Button> : (
                  <Collapse defaultActiveKey={["f1"]} items={[
                    { key: "f1", label: "📝 مرحله ۱ — فرم ۱: ارزشیابی عملکرد اعضای تیم ارزیاب", children: <Form1 pid={p.id} /> },
                    { key: "f2", label: "📋 مرحله ۲ — فرم ۲: نظرسنجی دربارهٔ جایزه", children: <Form2 pid={p.id} /> },
                    { key: "res", label: "📊 نتایج کلی", children: <Results pid={p.id} /> },
                    ...(head ? [{ key: "tpl", label: "⚙️ قالب فرم ۱ (عنوان محورها و معیارهای راهنما)", children: <TemplateEditor onSaved={re} /> }] : []),
                    { key: "files", label: "📤 تبادل فایل و خروجی Excel / PDF / Word", children: <Files pid={p.id} onDone={re} /> },
                  ]} />
                )}
              </Space>
            )}
          </Card>
        );
      })}
      <Modal open={!!editing} title="ویرایش دورهٔ ارزشیابی" okText="ثبت تغییرات" cancelText="انصراف" onCancel={() => setEditing(null)} onOk={() => { const v = editForm.getFieldsValue(); if (editing) E.updatePeriod(editing.id, v); setEditing(null); re(); }}>
        <Form form={editForm} layout="vertical"><Form.Item name="name" label="عنوان دوره"><Input /></Form.Item><Form.Item name="org" label="سازمان متقاضی"><Input /></Form.Item><Form.Item name="orgCode" label="کد سازمان"><Input /></Form.Item><Form.Item name="year" label="سال ارزیابی"><Input maxLength={4} /></Form.Item></Form>
      </Modal>
    </div>
  );
}
