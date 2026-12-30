import { Fragment, useState } from "react";
import { Alert, Button, Card, Empty, Input, Modal, Progress, Select, Space, Table, Tag, Typography, message } from "antd";
import { FormOutlined, PlusOutlined, SendOutlined } from "@ant-design/icons";
import { useNavigate } from "react-router";
import { CardIconActions, ExportIcons } from "../common/CardKit";
import { runReport } from "../../lib/report/run";
import { clubProjectEvReport } from "../../lib/report/reports/clubProjectEv";
import { clickableRow } from "../../design-system/clickableRow";
import { toFa } from "../../modules/declarations";
import { ROLE_LABEL, listPeople, type Person } from "../../lib/legacyPeople";
import { evTitle } from "./evTitle";
import * as E from "../../modules/evaluations";

const { Text, Paragraph } = Typography;
const fa = (n: number) => toFa(n);
const f2 = (v: number) => (v > 0 ? toFa(Math.round(v * 100) / 100) : "—");
const SCORES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((i) => ({ value: String(i), label: fa(i) }));
const STATE: Record<E.PartState, { c: string; t: string }> = { none: { c: "default", t: "شروع‌نشده" }, draft: { c: "gold", t: "پیش‌نویس" }, done: { c: "green", t: "ثبت نهایی" } };
const PartTag = ({ label, s }: { label: string; s: E.PartState | null }) => (s ? <Tag color={STATE[s].c}>{label}: {STATE[s].t}</Tag> : null);
const when = (t: number) => (t ? new Date(t).toLocaleString("fa-IR") : "—");
function Rate({ value, onChange, label }: { value: unknown; onChange: (v: string) => void; label: string }) {
  const v = E.evN(value);
  return <Select size="small" style={{ width: 68 }} allowClear value={v ? String(v) : undefined} placeholder="—" aria-label={label} options={SCORES} onChange={(x) => onChange(x ?? "")} />;
}

/** Club head: a new field-evaluation project with its team (lead assessors «h» and assessors «e»). */
function CreateClubEvalProject({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated: () => void }) {
  const [name, setName] = useState("");
  const [team, setTeam] = useState<string[]>([]);
  const [err, setErr] = useState("");
  const staff = listPeople().filter((x) => x.r === "h" || x.r === "e");
  const submit = () => {
    try {
      if (team.length > 4) throw new Error("حداکثر چهار عضو برای تیم انتخاب کنید.");
      const by = E.currentMember()?.n ?? "";
      const id = E.createEvaluation({ name, by });
      team.forEach((pid, i) => E.setEvalAssignee(id, "asg4", i, pid));
      setName(""); setTeam([]); setErr(""); onCreated();
    } catch (e) { setErr(e instanceof Error ? e.message : "ایجاد انجام نشد."); }
  };
  return (
    <Modal open={open} title="ایجاد پروژه ارزشیابی میدانی جدید" okText="ایجاد" cancelText="انصراف" onOk={submit} onCancel={onClose} destroyOnClose>
      <Space direction="vertical" style={{ width: "100%" }}>
        <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="نام پروژه ارزشیابی" maxLength={120} aria-label="نام پروژه" />
        <Select mode="multiple" style={{ width: "100%" }} value={team} onChange={setTeam} optionFilterProp="label" placeholder="اعضای تیم (سرارزیاب و ارزیابان)" aria-label="اعضای تیم" options={staff.map((x) => ({ value: x.id, label: `${x.n} — ${ROLE_LABEL[x.r]}` }))} />
        {err && <Alert type="error" showIcon message={err} />}
      </Space>
    </Modal>
  );
}

/** Cards of the Club's evaluation projects the person takes part in (the Club head sees all of them). */
export function ClubEvalCards() {
  const navigate = useNavigate();
  const [, setT] = useState(0);
  const [api, holder] = message.useMessage();
  const [creating, setCreating] = useState(false);
  const [renaming, setRenaming] = useState<{ id: string; name: string } | null>(null);
  const me = E.currentMember();
  if (!me) return <Alert type="warning" showIcon message="برای دیدن کارت‌های ارزشیابی، ابتدا با نام خود وارد شوید یا در تنظیمات ← نمایه نام خود را انتخاب کنید." />;
  const cards = E.projectEvaluationCards(me);
  const isHead = E.canSeeProjectResults(me);
  return (
    <>
      {holder}
      {isHead && <div style={{ marginBottom: 12 }}><Button type="primary" icon={<PlusOutlined />} onClick={() => setCreating(true)}>ایجاد پروژه ارزشیابی میدانی جدید</Button></div>}
      {isHead && <CreateClubEvalProject open={creating} onClose={() => setCreating(false)} onCreated={() => { setCreating(false); setT((x) => x + 1); }} />}
      <Modal open={!!renaming} title="ویرایش نام پروژه ارزشیابی" okText="ذخیره" cancelText="انصراف" onCancel={() => setRenaming(null)} destroyOnClose onOk={() => { if (renaming?.name.trim()) { E.updateEvaluation(renaming.id, { name: renaming.name }); setRenaming(null); setT((x) => x + 1); } }}>
        <Input value={renaming?.name ?? ""} onChange={(e) => setRenaming((r) => (r ? { ...r, name: e.target.value } : r))} maxLength={120} aria-label="نام پروژه" />
      </Modal>
      {!cards.length && <Empty description="پروژهٔ ارزشیابی‌ای ندارید." />}
      <Text type="secondary">{E.canSeeProjectResults(me) ? "کارت ارزشیابی همهٔ پروژه‌ها؛ نتایج کلی و سوابق را در کارت می‌بینید." : "برای هر پروژه‌ای که در تیم آن هستید یک کارت دارید؛ با کلیک روی کارت، فضای ارزشیابی همان پروژه باز می‌شود."}</Text>
      <div className="eval-cards">
        {cards.map((c) => {
          const open = () => navigate(`/portal/legacy/evz/${c.project.id}`);
          const lead = E.projectLead(c.project);
          return (
            <Card key={c.project.id} size="small" className="eval-card" hoverable title={evTitle(c.project.name)} extra={<Space size={4}><Tag color="blue">{c.role === "lead" ? "سرارزیاب" : c.role === "assessor" ? "ارزیاب" : "مسئول باشگاه"}</Tag><span onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()} role="presentation"><CardIconActions editLabel={c.role === "head" ? "ویرایش نام" : "ویرایش ارزشیابی"} onEdit={c.role === "head" ? () => setRenaming({ id: c.project.id, name: c.project.name }) : open} deleteLabel="حذف فرم‌ها" deleteTitle={c.role === "head" ? "همهٔ فرم‌های ارزشیابی این پروژه حذف شود؟" : "فرم‌های ارزشیابی شما در این پروژه حذف شود؟"} deleteDescription="فرم‌های ثبت‌شده پاک می‌شوند و در سوابق نشان داده می‌شود." okText="حذف" onDelete={() => { try { E.clearProjectEvaluation(c.project, me); api.success("فرم‌های ارزشیابی حذف شد."); setT((x) => x + 1); } catch (e) { api.error(e instanceof Error ? e.message : "حذف انجام نشد."); } }} /></span></Space>} {...clickableRow(`ارزشیابی پروژه ${evTitle(c.project.name)}`, open)}>
              <Space direction="vertical" size={6} style={{ width: "100%" }}>
                <Text type="secondary">{c.project.code} · {c.project.date}</Text>
                <Text>سرارزیاب: <b>{lead?.n ?? "—"}</b></Text>
                {c.role === "head" ? (
                  <>
                    <Progress size="small" percent={c.members ? Math.round((c.f1Done / c.members) * 100) : 0} format={() => `فرم ۱: ${fa(c.f1Done)} از ${fa(c.members)}`} />
                    <Progress size="small" percent={c.members ? Math.round((c.f2Done / c.members) * 100) : 0} format={() => `فرم ۲: ${fa(c.f2Done)} از ${fa(c.members)}`} />
                  </>
                ) : (
                  <Space size={[4, 4]} wrap><PartTag label="ارزشیابی ارزیابان" s={c.parts.lead} /><PartTag label="ارزشیابی همکاران" s={c.parts.peer} /><PartTag label="نظرسنجی" s={c.parts.survey} /></Space>
                )}
                {!c.open && <Text type="secondary">این پروژه بسته است.</Text>}
                <span onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()} role="presentation"><ExportIcons onExcel={() => void runReport(() => clubProjectEvReport(c.project.id), "xlsx")} onPdf={() => void runReport(() => clubProjectEvReport(c.project.id), "pdf")} onWord={() => void runReport(() => clubProjectEvReport(c.project.id), "docx")} /></span>
                <Button type="primary" icon={<FormOutlined />} onClick={(e) => { e.stopPropagation(); open(); }}>{c.role === "head" ? "ورود و ویرایش مراحل" : "ورود به ارزشیابی"}</Button>
              </Space>
            </Card>
          );
        })}
      </div>
    </>
  );
}

/** Form 1: the lead assessor rates the assessors (part A, only he sees it); an assessor rates the other members, lead included (part B). */
export function ClubPeerForm({ project, me, onChange }: { project: E.EvaluationProject; me: Person; onChange: () => void }) {
  const [api, holder] = message.useMessage();
  const T = E.axes(), cols = E.projectTargets(project, me), pid = project.id, lead = E.isProjectLead(project, me);
  const r = E.getRecord(pid, me.n), sc = r?.f1?.sc ?? {}, cm = r?.f1?.cm ?? [];
  const prog = E.peerProgress(project, me), done = !!E.submittedAt(pid, me.n, "f1");
  if (!cols.length) return <Alert type="info" showIcon message={lead ? "ارزیاب دیگری در تیم این پروژه نیست." : "همکار دیگری در تیم این پروژه نیست."} />;
  const q = (n: string, k: number) => sc[n]?.s?.[k];
  const avg = (n: string) => E.evM(T.map((_, k) => E.evN(q(n, k))));
  return (
    <Space direction="vertical" style={{ width: "100%" }}>
      {holder}
      <Text type="secondary">{lead ? "بخش الف — ارزشیابی ارزیابان توسط سرارزیاب (فقط شما و مسئول باشگاه می‌بینید)." : "بخش ب — ارزشیابی سایر اعضای تیم (سرارزیاب هم در فهرست است)."} مقیاس: {E.EV_SCALE}</Text>
      {done && <Alert type="success" showIcon message={`ثبت نهایی شده در ${when(E.submittedAt(pid, me.n, "f1"))}؛ پس از ویرایش دوباره ثبت کنید.`} />}
      <div className="table-scroll-region">
        <table style={{ borderCollapse: "collapse", width: "100%", fontSize: 13 }}>
          <thead><tr><th style={{ textAlign: "right", padding: 6 }}>محور ارزشیابی</th>{cols.map((c) => <th key={c.id} style={{ padding: 6 }}>{c.n}<br /><small>{ROLE_LABEL[c.r]}</small></th>)}</tr></thead>
          <tbody>
            {T.map((s, k) => (
              <Fragment key={k}>
                <tr style={{ borderTop: "1px solid var(--ant-color-border, #ddd)" }}>
                  <td style={{ padding: 6 }}><b>{fa(k + 1)} – {s.t}</b><details><summary>معیارهای راهنما</summary><ul style={{ margin: 0 }}>{s.i.map((x) => <li key={x}>{x}</li>)}</ul></details></td>
                  {cols.map((c) => <td key={c.id} style={{ textAlign: "center" }}><Rate value={q(c.n, k)} label={`${s.t} — ${c.n}`} onChange={(v) => { E.projectSetAxisScore(pid, me, c.n, k, v); onChange(); }} /></td>)}
                </tr>
                <tr><td colSpan={cols.length + 1} style={{ padding: "0 6px 6px" }}><Input.TextArea rows={2} defaultValue={cm[k] ?? ""} placeholder={`توضیحات تکمیلی برای محور ${fa(k + 1)}`} onBlur={(e) => E.setAxisComment(pid, me.n, k, e.target.value)} /></td></tr>
              </Fragment>
            ))}
            <tr style={{ background: "rgba(127,127,127,.12)" }}><td style={{ padding: 6 }}><b>میانگین محورها</b></td>{cols.map((c) => <td key={c.id} style={{ textAlign: "center" }}>{f2(avg(c.n))}</td>)}</tr>
            <tr><td style={{ padding: 6 }}><b>جمع‌بندی توانایی به‌عنوان ارزیاب</b></td>{cols.map((c) => <td key={c.id} style={{ textAlign: "center" }}><Rate value={sc[c.n]?.ov} label={`جمع‌بندی ${c.n}`} onChange={(v) => { E.projectSetOverall(pid, me, c.n, v); onChange(); }} /></td>)}</tr>
            <tr><td style={{ padding: 6 }}><b>توانایی ایفای نقش ارزیاب ارشد</b></td>{cols.map((c) => <td key={c.id} style={{ textAlign: "center" }}><Rate value={sc[c.n]?.sr} label={`ارشدی ${c.n}`} onChange={(v) => { E.projectSetSenior(pid, me, c.n, v); onChange(); }} /></td>)}</tr>
          </tbody>
        </table>
      </div>
      <Paragraph style={{ margin: 0 }}>نظرات تکمیلی دربارهٔ نقاط قوت و زمینه‌های قابل بهبود تیم ارزیابی (به‌ویژه ارزیاب ارشد)</Paragraph>
      <Input.TextArea rows={3} defaultValue={r?.f1?.gen ?? ""} onBlur={(e) => E.setForm1Text(pid, me.n, "gen", e.target.value)} />
      <Paragraph style={{ margin: 0 }}>در صورت مشاهدهٔ نقض جدی منشور اخلاقی، مرکز تعالی سازمانی را در جریان قرار دهید</Paragraph>
      <Input.TextArea rows={2} defaultValue={r?.f1?.eth ?? ""} onBlur={(e) => E.setForm1Text(pid, me.n, "eth", e.target.value)} />
      {prog.done < prog.total && <Alert type="warning" showIcon message={`${fa(prog.done)} از ${fa(prog.total)} همکار کامل امتیاز داده شده؛ ثبت نهایی با کامل شدن همه ممکن است. تغییرات خودکار ذخیره می‌شوند.`} />}
      <Button type="primary" icon={<SendOutlined />} disabled={prog.done < prog.total} onClick={() => { try { E.submitPeer(project, me); void api.success("ثبت نهایی شد."); onChange(); } catch (e) { void api.error(e instanceof Error ? e.message : "ثبت انجام نشد."); } }}>ثبت نهایی</Button>
    </Space>
  );
}

/** Form 2: survey about the national award, for every lead assessor and assessor of the project. */
export function ClubSurveyForm({ project, me, onChange }: { project: E.EvaluationProject; me: Person; onChange: () => void }) {
  const [api, holder] = message.useMessage();
  const pid = project.id, g = E.getRecord(pid, me.n)?.f2 ?? {}, s = (g.s ?? []).map(E.evN), n = E.surveyProgress(pid, me.n);
  return (
    <Space direction="vertical" style={{ width: "100%" }}>
      {holder}
      <Text type="secondary">نظرسنجی از ارزیابان ارشد و ارزیابان دربارهٔ جایزهٔ ملی؛ به هر مورد امتیاز ۱ تا ۱۰ بدهید. {E.EV_SCALE}</Text>
      {E.submittedAt(pid, me.n, "f2") > 0 && <Alert type="success" showIcon message={`ثبت نهایی شده در ${when(E.submittedAt(pid, me.n, "f2"))}؛ پس از ویرایش دوباره ثبت کنید.`} />}
      {E.EV_QUESTIONS.map((t, i) => (
        <div key={i} style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "center" }}><span>{fa(i + 1)}- {t}</span><Rate value={s[i]} label={`پرسش ${fa(i + 1)}`} onChange={(v) => { E.projectSetQuestion(pid, me, i, v); onChange(); }} /></div>
      ))}
      <Text><b>میانگین رضایت (۱ تا ۹):</b> {f2(E.evM(s.slice(0, 9)))} · <b>نظر کلی (۱۰):</b> {f2(s[9] ?? 0)}</Text>
      <Text>۱۱ – چه پیشنهادهایی برای بهبود فرایند جایزه دارید؟</Text>
      <Input.TextArea rows={3} defaultValue={g.t11 ?? ""} onBlur={(e) => E.setForm2Field(pid, me.n, "t11", e.target.value)} />
      {E.EV_YESNO.map(([k, l]) => (
        <div key={k}><div>{l}</div><Select style={{ width: 120 }} allowClear placeholder="—" defaultValue={g[k as "y12"] || undefined} options={[{ value: "بله", label: "بله" }, { value: "خیر", label: "خیر" }]} onChange={(v) => E.setForm2Field(pid, me.n, k as "y12", v ?? "")} /></div>
      ))}
      <Text>۱۵ – ارزش افزودهٔ حضور شما در فرایند جایزه چه بوده است؟</Text>
      <Input.TextArea rows={3} defaultValue={g.t15 ?? ""} onBlur={(e) => E.setForm2Field(pid, me.n, "t15", e.target.value)} />
      <Text>نظرات تکمیلی</Text>
      <Input.TextArea rows={3} defaultValue={g.nt ?? ""} onBlur={(e) => E.setForm2Field(pid, me.n, "nt", e.target.value)} />
      {n < E.EV_QUESTIONS.length && <Alert type="warning" showIcon message={`${fa(E.EV_QUESTIONS.length - n)} پرسش امتیازی بی‌پاسخ است؛ برای ثبت نهایی به هر ده پرسش پاسخ دهید.`} />}
      <Button type="primary" icon={<SendOutlined />} disabled={n < E.EV_QUESTIONS.length} onClick={() => { try { E.submitSurvey(pid, me); void api.success("ثبت نهایی شد."); onChange(); } catch (e) { void api.error(e instanceof Error ? e.message : "ثبت انجام نشد."); } }}>ثبت نهایی</Button>
    </Space>
  );
}

/** Overall results of the handed-in forms (Club head only). */
export function ClubResults({ project }: { project: E.EvaluationProject }) {
  const T = E.axes(), { rows, aggregate, form2 } = E.projectResults(project);
  if (!rows.length && !form2.length) return <Alert type="info" showIcon message="هنوز فرمی ثبت نهایی نشده است." />;
  return (
    <Space direction="vertical" style={{ width: "100%" }}>
      {aggregate.length > 0 && (
        <Card size="small" className="content-card" title="نتیجهٔ کلی هر ارزیاب">
          <div className="table-scroll-region"><Table size="small" pagination={false} rowKey="en" scroll={{ x: 900 }} dataSource={aggregate} columns={[
            { title: "رتبه", render: (_, __, i) => fa(i + 1) }, { title: "ارزیاب", dataIndex: "en" }, { title: "تعداد فرم", render: (_, a) => fa(a.n) },
            ...T.map((s, k) => ({ title: <span title={s.t}>محور {fa(k + 1)}</span>, render: (_: unknown, a: E.Aggregate) => f2(a.s[k]!) })),
            { title: "میانگین", render: (_, a) => <b>{f2(a.avg)}</b> }, { title: "جمع‌بندی", render: (_, a) => f2(a.ov) }, { title: "ارشدی", render: (_, a) => f2(a.sr) }, { title: "سطح", render: (_, a) => E.evBand(a.avg) },
          ]} /></div>
        </Card>
      )}
      {rows.length > 0 && (
        <Card size="small" className="content-card" title="جدول تفصیلی (تکمیل‌کننده ← ارزیاب)">
          <div className="table-scroll-region"><Table size="small" pagination={{ pageSize: 20, hideOnSinglePage: true }} rowKey={(r) => `${r.fl}|${r.en}`} scroll={{ x: 1000 }} dataSource={rows} columns={[
            { title: "تکمیل‌کننده", dataIndex: "fl" }, { title: "ارزیابی‌شونده", dataIndex: "en" },
            ...T.map((_, k) => ({ title: fa(k + 1), render: (__: unknown, r: E.Row) => f2(r.s[k]!) })),
            { title: "میانگین", render: (_, r) => <b>{f2(r.avg)}</b> }, { title: "جمع‌بندی", render: (_, r) => f2(r.ov) }, { title: "ارشدی", render: (_, r) => f2(r.sr) }, { title: "رضایت", render: (_, r) => f2(r.m2) }, { title: "نظر کلی", render: (_, r) => f2(r.o2) },
          ]} /></div>
        </Card>
      )}
      {form2.length > 0 && (
        <Card size="small" className="content-card" title="نظرسنجی دربارهٔ جایزه">
          <Table size="small" pagination={false} rowKey="q" dataSource={[...E.EV_QUESTIONS.map((q, i) => ({ q: `${fa(i + 1)}- ${q}`, v: E.evM(form2.map((x) => x.s[i] ?? 0)) })), { q: "میانگین رضایت (۱ تا ۹)", v: E.evM(form2.map((x) => x.m2)) }]} columns={[{ title: "پرسش", dataIndex: "q" }, { title: "میانگین", render: (_, r) => f2(r.v) }]} />
          <ul style={{ margin: "8px 0 0" }}>{E.EV_YESNO.map(([k, l]) => <li key={k}>{l} — بله: {fa(form2.filter((x) => x.g[k as "y12"] === "بله").length)} · خیر: {fa(form2.filter((x) => x.g[k as "y12"] === "خیر").length)}</li>)}</ul>
          {([["t11", "پیشنهادهای بهبود فرایند جایزه"], ["t15", "ارزش افزودهٔ حضور در فرایند جایزه"], ["nt", "نظرات تکمیلی"]] as const).map(([k, l]) => {
            const a = form2.filter((x) => (x.g[k] ?? "").trim());
            return a.length ? <div key={k}><b>{l}</b><ul style={{ margin: 0 }}>{a.map((x) => <li key={x.fl}><b>{x.fl}: </b>{x.g[k]}</li>)}</ul></div> : null;
          })}
        </Card>
      )}
    </Space>
  );
}

export function ClubEvalLog({ pid }: { pid: string }) {
  const log = E.getLog(pid);
  return <Card className="content-card" title="سوابق ارزشیابی">{log.length ? <ul style={{ margin: 0, paddingInlineStart: 20 }}>{log.map((x, i) => <li key={`${x.at}-${i}`}><b>{x.name}</b> {x.text} <Text type="secondary">({when(x.at)})</Text></li>)}</ul> : <Text type="secondary">هنوز عملیاتی در ارزشیابی این پروژه ثبت نشده است.</Text>}</Card>;
}
