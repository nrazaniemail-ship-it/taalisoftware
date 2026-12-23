import { useState } from "react";
import { useNavigate } from "react-router";
import { Alert, Button, Card, Collapse, Empty, InputNumber, Input, Progress, Select, Space, Table, Tag, Typography } from "antd";
import PageHeading from "../../components/PageHeading";
import { CRITERIA } from "../../lib/legacyModel";
import { completion, criterionProgress, listDeclarations, selectDeclaration, toFa } from "../../lib/legacyDecl";
import { listApproaches } from "../../lib/legacyDeclData";
import { awardText, criterionScore, subCode, currentEvaluation, evaluationCompletion, evaluationScore, listEvaluations, scoringProgress, selectEvaluation, stepProgress, totalScore } from "../../lib/legacyEval";
import { evaluatorCards, perspectiveRows, perspectiveSpread, setPerfMark, writerCards } from "../../lib/legacyPerf";
import { listPeople, ROLE_LABEL } from "../../lib/legacyPeople";

const fa = (n: number) => toFa(Math.round(n));
const pc = (v: number | null) => (v === null ? "—" : `${fa(v)}٪`);
const stepColor = (v: number) => (v >= 1 ? "green" : v > 0 ? "gold" : "default");

function Summary({ onChange }: { onChange: () => void }) {
  const list = listEvaluations(), p = currentEvaluation() ?? list[0] ?? null;
  if (!p) return <Typography.Text type="secondary">پروژه‌ای ثبت نشده است.</Typography.Text>;
  const m = p.lvl === "m", t = totalScore(p.id), en = [0, 1, 2, 3, 4, 5].reduce((a, c) => a + criterionScore(p.id, c), 0);
  const [d, a] = scoringProgress(p.id);
  let g = 0; CRITERIA.forEach((x, c) => { if (x.w - criterionScore(p.id, c) > CRITERIA[g]!.w - criterionScore(p.id, g)) g = c; });
  return (
    <Space direction="vertical" style={{ width: "100%" }}>
      <Select style={{ width: "100%", maxWidth: 480 }} value={p.id} aria-label="انتخاب پروژه ارزیابی" options={list.map((x) => ({ value: x.id, label: `${x.name} · ${x.code}` }))} onChange={(v) => { selectEvaluation(v); onChange(); }} />
      <Typography.Title level={3} style={{ margin: 0 }}>{fa(evaluationScore(p))} <small style={{ fontSize: 14 }}>از {m ? "۱،۰۰۰" : "۱۰۰"}</small></Typography.Title>
      <Progress percent={Math.round(evaluationScore(p) / (m ? 10 : 1))} showInfo={false} />
      <Typography.Text>{awardText(p)}</Typography.Text>
      {m && (
        <>
          <Space size="large" wrap><span>توانمندسازها: <b>{fa(en)}</b> از ۵۵۰</span><span>نتایج: <b>{fa(criterionScore(p.id, 6))}</b> از ۴۵۰</span></Space>
          {CRITERIA.map((x, c) => (
            <div key={x.n} style={{ display: "flex", alignItems: "center", gap: 8 }}><span style={{ width: 130 }}>{x.n}</span><Progress style={{ flex: 1 }} size="small" showInfo={false} percent={Math.round((criterionScore(p.id, c) / x.w) * 100)} /><span style={{ minWidth: 80 }}>{fa(criterionScore(p.id, c))}/{fa(x.w)}</span></div>
          ))}
          <Typography.Text type="secondary">{fa(d)} از {fa(a)} زیرمعیار امتیاز گرفته‌اند · تکمیل مراحل ارزیابی {fa(evaluationCompletion(p))}٪</Typography.Text>
          <Typography.Text>{t === 0 ? "اولویت بهبود: هنوز امتیازی ثبت نشده است؛ از معیار رهبری شروع کنید." : `اولویت بهبود: بیشترین فاصله تا حداکثر مربوط به «${CRITERIA[g]!.n}» است (${fa(CRITERIA[g]!.w - criterionScore(p.id, g))} امتیاز).`}</Typography.Text>
        </>
      )}
    </Space>
  );
}

function MarkEditor({ kind, name, final, suggested, note, date }: { kind: "ev" | "dz"; name: string; final: number | null; suggested: number | null; note?: string; date?: string }) {
  const [txt, setTxt] = useState(note ?? ""), [val, setVal] = useState<number | null>(final);
  return (
    <Space direction="vertical" style={{ width: "100%" }}>
      <Space wrap>
        <InputNumber min={0} max={100} value={val} placeholder="امتیاز ۰ تا ۱۰۰" aria-label="امتیاز" onChange={(v) => { setVal(v); setPerfMark(kind, name, { score: v === null ? "" : v }); }} />
        <Button disabled={suggested === null} onClick={() => { setVal(suggested); setPerfMark(kind, name, { useSuggested: suggested ?? 0 }); }}>اعمال پیشنهادی ({suggested === null ? "—" : fa(suggested)})</Button>
      </Space>
      <Input.TextArea rows={2} value={txt} placeholder="یادداشت سرارزیاب درباره عملکرد..." onChange={(e) => setTxt(e.target.value)} onBlur={() => setPerfMark(kind, name, { note: txt })} />
      {date && <Typography.Text type="secondary">آخرین ثبت: {date}</Typography.Text>}
    </Space>
  );
}

export function Evaluators() {
  const [, setT] = useState(0);
  const cards = evaluatorCards();
  const withSets = listEvaluations().filter((p) => p.lvl === "m" && perspectiveRows(p).length > 1);
  const [pid, setPid] = useState<string>("");
  const sel = withSets.find((p) => p.id === pid) ?? withSets[0];
  if (!cards.length) return <Card className="content-card" title="عملکرد ارزیابان"><Alert type="info" showIcon message="هنوز ارزیابی ثبت نشده است. هنگام ثبت پروژه ارزیابی «نام ارزیاب» را وارد کنید، یا در گام امتیازدهی مجموعه‌هایی با نام ارزیاب بسازید تا کارنامه ارزیابان اینجا ساخته شود." /></Card>;
  const rows = sel ? perspectiveRows(sel) : [], spread = sel ? perspectiveSpread(sel) : [];
  return (
    <Card className="content-card" title="عملکرد ارزیابان">
      <Typography.Title level={5}>۱. بیلان کاری ارزیابان</Typography.Title>
      <Table size="small" pagination={false} rowKey="name" scroll={{ x: true }} dataSource={cards} columns={[
        { title: "ارزیاب", dataIndex: "name" }, { title: "پروژه", render: (_, e) => fa(e.projects.length) }, { title: "تکمیل", render: (_, e) => pc(e.completionAvg) },
        { title: "مجموعه امتیاز", render: (_, e) => fa(e.sets) }, { title: "مستندسازی", render: (_, e) => pc(e.documentation) }, { title: "امتیاز سرارزیاب", render: (_, e) => <b>{e.final === null ? "—" : fa(e.final)}</b> },
      ]} />
      <Typography.Paragraph type="secondary" style={{ marginTop: 6 }}>پروژه: پروژه‌هایی که نام ارزیاب روی آن‌ها ثبت شده؛ مجموعه امتیاز: تعداد امتیازدهی‌های مستقل ارزیاب؛ مستندسازی: سهم زیرمعیارهای امتیازدار که شاهد (یادداشت) دارند.</Typography.Paragraph>

      <Typography.Title level={5}>۲. دیدگاه ارزیابان در فرایند ارزیابی</Typography.Title>
      {!sel ? <Typography.Paragraph type="secondary">برای مقایسهٔ دیدگاه ارزیابان، در یک پروژه دست‌کم یک مجموعهٔ امتیازدهی ارزیاب بسازید و امتیازدهی کنید.</Typography.Paragraph> : (
        <>
          <Select style={{ width: "100%", maxWidth: 420, marginBottom: 8 }} value={sel.id} aria-label="پروژه" onChange={setPid} options={withSets.map((p) => ({ value: p.id, label: `${p.name} · ${p.code}` }))} />
          <Table size="small" pagination={false} rowKey="name" scroll={{ x: true }} dataSource={rows} columns={[
            { title: "دیدگاه", dataIndex: "name" }, { title: "کل", render: (_, r) => fa(Math.round(r.total * 10) / 10) },
            ...CRITERIA.map((x, c) => ({ title: <span title={x.n}>{fa(c + 1)}</span>, render: (_: unknown, r: (typeof rows)[number]) => pc(r.criteria[c]!) })),
          ]} />
          {spread.length > 0 && <Typography.Paragraph type="secondary" style={{ marginTop: 6 }}>اختلاف نظر ارزیابان ≥۲۵٪ در: {spread.slice(0, 6).map((s) => `${toFa(subCode(s.c, s.i))} (${fa(s.range)}٪)`).join("، ")}{spread.length > 6 ? " و ..." : ""}</Typography.Paragraph>}
        </>
      )}
      {cards.some((e) => e.sets) && (
        <Table size="small" pagination={false} rowKey="name" scroll={{ x: true }} style={{ marginTop: 10 }} dataSource={cards.filter((e) => e.sets)} columns={[
          { title: "ارزیاب", dataIndex: "name" }, { title: "همسویی با اجماع", render: (_, e) => pc(e.agreement) },
          { title: "سوگیری", render: (_, e) => (e.biasAvg === null ? "—" : `${e.biasAvg > 2 ? "سخت‌گیری کمتر" : e.biasAvg < -2 ? "سخت‌گیری بیشتر" : "متعادل"} (${e.biasAvg > 0 ? "+" : ""}${fa(e.biasAvg)})`) },
          { title: "اختلاف ≥۲۵٪", render: (_, e) => (e.dev.length ? fa(e.spread) : "—") },
        ]} />
      )}
      <Typography.Title level={5} style={{ marginTop: 16 }}>۳. کارنامه و امتیاز سرارزیاب (۰ تا ۱۰۰)</Typography.Title>
      <Typography.Paragraph type="secondary">امتیاز پیشنهادی میانگین وزنی سه مؤلفه است: تکمیل پروژه‌ها (۴۰٪)، همسویی با اجماع (۴۰٪) و مستندسازی (۲۰٪)؛ مؤلفه‌ای که داده ندارد کنار گذاشته می‌شود. امتیاز نهایی را شما تعیین می‌کنید.</Typography.Paragraph>
      <Collapse onChange={() => setT((x) => x + 1)} items={cards.map((e) => ({
        key: e.name, label: <span>{e.name} <Tag color={e.final !== null ? "purple" : "default"}>{e.final === null ? "—" : fa(e.final)} / ۱۰۰</Tag></span>,
        children: (
          <Space direction="vertical" style={{ width: "100%" }}>
            <Typography.Text type="secondary">پروژه‌ها: {fa(e.projects.length)} · میانگین تکمیل: {pc(e.completionAvg)} · مجموعهٔ امتیاز: {fa(e.sets)}</Typography.Text>
            <Typography.Text type="secondary">همسویی با اجماع: {pc(e.agreement)} · مستندسازی: {pc(e.documentation)} · زمینه‌های بهبود/قوت ثبت‌شده: {fa(e.feedback)}</Typography.Text>
            <MarkEditor kind="ev" name={e.name} final={e.final} suggested={e.suggested} note={e.mark.n} date={e.mark.d} />
          </Space>
        ),
      }))} />
    </Card>
  );
}

function Writers() {
  const cards = writerCards(), decls = listDeclarations().filter((p) => Object.keys(p.asg ?? {}).length);
  const [pid, setPid] = useState("");
  const sel = decls.find((p) => p.id === pid) ?? decls[0], people = listPeople();
  if (!cards.length) return <Card className="content-card" title="عملکرد تدوینگران اظهارنامه"><Alert type="info" showIcon message="هنوز اظهارنامه‌ای با تدوینگر یا گام تخصیص‌یافته ثبت نشده است. هنگام ثبت اظهارنامه «کارشناس تدوینگر» را انتخاب کنید یا گام‌های هفت‌گانه را در لایهٔ اظهارنامه به افراد تخصیص دهید." /></Card>;
  return (
    <Card className="content-card" title="عملکرد تدوینگران اظهارنامه">
      <Typography.Title level={5}>۱. بیلان کاری تدوینگران</Typography.Title>
      <Table size="small" pagination={false} rowKey="name" scroll={{ x: true }} dataSource={cards} columns={[
        { title: "تدوینگر", dataIndex: "name" }, { title: "اظهارنامه", render: (_, e) => fa(e.declarations.length) }, { title: "گام محول", render: (_, e) => fa(e.steps.length) },
        { title: "پیشرفت گام‌ها", render: (_, e) => pc(e.progressAvg) }, { title: "کیفیت مستندات", render: (_, e) => pc(e.qualityAvg) }, { title: "امتیاز سرارزیاب", render: (_, e) => <b>{e.final === null ? "—" : fa(e.final)}</b> },
      ]} />
      <Typography.Title level={5} style={{ marginTop: 16 }}>۲. تقسیم کار و پیشرفت گام‌ها در اظهارنامه</Typography.Title>
      {!sel ? <Typography.Paragraph type="secondary">برای دیدن تقسیم کار، دست‌کم در یک اظهارنامه گام‌ها را به افراد تخصیص دهید.</Typography.Paragraph> : (
        <>
          <Select style={{ width: "100%", maxWidth: 420, marginBottom: 8 }} value={sel.id} aria-label="اظهارنامه" onChange={setPid} options={decls.map((p) => ({ value: p.id, label: `${p.name} · ${p.code}` }))} />
          <Table size="small" pagination={false} rowKey="c" scroll={{ x: true }} dataSource={CRITERIA.map((x, c) => ({ c, x }))} columns={[
            { title: "معیار", render: (_, r) => `${fa(r.c + 1)}. ${r.x.n}` },
            { title: "انجام‌دهنده", render: (_, r) => people.find((q) => q.id === (sel.asg ?? {})[r.c])?.n ?? "—" },
            { title: "جایگاه", render: (_, r) => { const q = people.find((z) => z.id === (sel.asg ?? {})[r.c]); return q ? ROLE_LABEL[q.r ?? "z"] : "—"; } },
            { title: "پیشرفت", render: (_, r) => <b>{pc(criterionProgress(sel.id, r.c) * 100)}</b> },
          ]} />
        </>
      )}
      <Typography.Title level={5} style={{ marginTop: 16 }}>۳. کارنامه و امتیاز سرارزیاب (۰ تا ۱۰۰)</Typography.Title>
      <Typography.Paragraph type="secondary">امتیاز پیشنهادی میانگین وزنی دو مؤلفه است: پیشرفت گام‌های محول (۶۰٪) و کیفیت مستندات (۴۰٪)؛ مؤلفه‌ای که داده ندارد کنار گذاشته می‌شود.</Typography.Paragraph>
      <Collapse items={cards.map((e) => ({
        key: e.name, label: <span>{e.name} <Tag color={e.final !== null ? "purple" : "default"}>{e.final === null ? "—" : fa(e.final)} / ۱۰۰</Tag></span>,
        children: (
          <Space direction="vertical" style={{ width: "100%" }}>
            <Typography.Text type="secondary">اظهارنامه‌ها: {fa(e.declarations.length)} · گام‌های محول: {fa(e.steps.length)} · پیشرفت گام‌ها: {pc(e.progressAvg)}</Typography.Text>
            <Typography.Text type="secondary">کیفیت مستندات: {pc(e.qualityAvg)}{e.steps.length ? ` · گام‌ها: ${e.steps.slice(0, 4).map((s) => `${s.declName}-${CRITERIA[s.c]!.n}`).join("، ")}${e.steps.length > 4 ? " و ..." : ""}` : ""}</Typography.Text>
            <MarkEditor kind="dz" name={e.name} final={e.final} suggested={e.suggested} note={e.mark.n} date={e.mark.d} />
          </Space>
        ),
      }))} />
    </Card>
  );
}

export default function Dashboard() {
  const navigate = useNavigate();
  const [, setT] = useState(0), refresh = () => setT((x) => x + 1);
  const evs = listEvaluations(), decls = listDeclarations();
  return (
    <div className="page-stack">
      <PageHeading title="داشبورد سرارزیاب" subtitle="وضعیت پروژه‌ها و اظهارنامه‌ها و کارنامهٔ ارزیابان و تدوینگران" />
      <Card className="content-card" title={`🗂️ پروژه‌های ارزیابی (${toFa(evs.length)})`}>
        {evs.length === 0 ? <Empty description="پروژه‌ای ثبت نشده است." /> : (
          <Collapse items={evs.map((p) => ({
            key: p.id, label: <span>{p.name} <Tag>{fa(evaluationScore(p))}</Tag><Tag color="blue">{fa(evaluationCompletion(p))}٪</Tag></span>,
            children: (
              <Space direction="vertical" style={{ width: "100%" }}>
                <Typography.Text type="secondary">کد {p.code} · {p.date}</Typography.Text>
                <Progress percent={evaluationCompletion(p)} size="small" />
                <Typography.Text><b>امتیاز {fa(evaluationScore(p))} {p.lvl === "m" ? "از ۱،۰۰۰" : "از ۱۰۰"}</b> — {awardText(p)}</Typography.Text>
                <Space wrap>{stepProgress(p).map((v, i) => <Tag key={i} color={stepColor(v)}>گام {fa(i + 1)}</Tag>)}</Space>
                <Button type="primary" onClick={() => { selectEvaluation(p.id); navigate(`/portal/legacy/eval/p/${p.id}`); }}>ورود</Button>
              </Space>
            ),
          }))} />
        )}
      </Card>
      <Card className="content-card" title="📈 خلاصهٔ وضعیت آماری پروژهٔ ارزیابی"><Summary onChange={refresh} /></Card>
      <Card className="content-card" title={`📑 پروژه‌های اظهارنامه (${toFa(decls.length)})`}>
        {decls.length === 0 ? <Empty description="اظهارنامه‌ای ثبت نشده است." /> : (
          <Collapse items={decls.map((p) => {
            const c = completion(p), na = CRITERIA.reduce((t, x, ci) => t + (ci < 6 ? x.s.reduce((u, _, i) => u + listApproaches(p.id, ci, i).length, 0) : 0), 0);
            return {
              key: p.id, label: <span>{p.name} <Tag color={c >= 100 ? "green" : "blue"}>{fa(c)}٪{c >= 100 ? " ✓" : ""}</Tag></span>,
              children: (
                <Space direction="vertical" style={{ width: "100%" }}>
                  <Typography.Text type="secondary">کد {p.code} · {p.date} · {p.mode === "a" ? "⚡ خودکار" : "✍️ دستی"}</Typography.Text>
                  <Progress percent={c} size="small" />
                  <Typography.Text><b>{c >= 100 ? "✔ تکمیل‌شده" : "در حال تکمیل"}</b> · {fa(na)} رویکرد</Typography.Text>
                  <Space wrap>{CRITERIA.map((_, ci) => <Tag key={ci} color={stepColor(criterionProgress(p.id, ci))}>{fa(ci + 1)}</Tag>)}</Space>
                  <Button type="primary" onClick={() => { selectDeclaration(p.id); navigate("/portal/legacy/dform"); }}>ورود</Button>
                </Space>
              ),
            };
          })} />
        )}
      </Card>
      <Evaluators />
      <Writers />
    </div>
  );
}
