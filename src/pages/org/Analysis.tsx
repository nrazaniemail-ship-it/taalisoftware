import { Fragment, useState, type ReactNode } from "react";
import { useNavigate } from "react-router";
import { Alert, Button, Card, Progress, Segmented, Select, Space, Typography } from "antd";
import PageHeading from "../../components/PageHeading";
import RadarChart from "../../components/RadarChart";
import AnalysisDb from "./AnalysisDb";
import { AllProjectsComparison, ProjectComparison } from "./AnalysisCompare";
import { runReport } from "../../lib/report/run";
import { analysisReport, comparisonReport } from "../../lib/report/reports/analysis";
import { CRITERIA } from "../../lib/legacyModel";
import { toFa } from "../../lib/legacyDecl";
import { subCode } from "../../lib/legacyEval";
import {
  awardText, balance, criterionScore, currentEvaluation, listEvaluations, scoreProfile, selectEvaluation, ELEMENTS_ENABLERS, ELEMENTS_RESULTS, type SubStat,
} from "../../lib/legacyEval";

const BASE = "/portal/legacy/eval";
const fa = (n: number | string) => toFa(Math.round(Number(n) || 0));
const f1 = (x: number) => toFa((Math.round(x * 10) / 10).toString().replace(".", "٫"));

/** Renders text that contains <b>…</b> pieces without using innerHTML. */
function Rich({ text }: { text: string }): ReactNode {
  return <>{text.split(/(<b>.*?<\/b>)/g).map((part, i) => (part.startsWith("<b>") ? <b key={i}>{part.slice(3, -4)}</b> : <Fragment key={i}>{part}</Fragment>))}</>;
}
function Row({ name, value, extra }: { name: string; value: number; extra?: string }) {
  return <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}><span style={{ width: 110 }}>{name}</span><Progress style={{ flex: 1 }} size="small" percent={Math.round(Math.max(0, Math.min(100, value)))} showInfo={false} /><span style={{ minWidth: 90 }}>{fa(value)}٪{extra}</span></div>;
}
const subName = (s: SubStat) => `${toFa(subCode(s.c, s.i))} ${CRITERIA[s.c]!.s[s.i]![0]}`;

export default function Analysis() {
  const navigate = useNavigate();
  const [, setTick] = useState(0);
  const [tab, setTab] = useState<"p" | "d">("p");
  const list = listEvaluations();
  const p = currentEvaluation() ?? list[0] ?? null;

  if (!list.length || !p) {
    return (
      <div className="page-stack">
        <PageHeading title="تحلیل" subtitle="تحلیل نمایه امتیازدهی تعالی سازمانی" />
        <Card className="content-card"><Alert type="info" showIcon message="هنوز پروژه ارزیابی ثبت نشده است. ابتدا در لایه ارزیابی یک پروژه ثبت و امتیازدهی کنید." action={<Button size="small" onClick={() => navigate(BASE)}>رفتن به لایه ارزیابی</Button>} /></Card>
      </div>
    );
  }
  const profile = p.lvl === "m" ? scoreProfile(p.id) : null;
  const q = p.lvl === "m" ? balance(p.id) : null;

  return (
    <div className="page-stack">
      <PageHeading title="تحلیل" subtitle="تحلیل تک‌پروژه؛ نمایه امتیازدهی و عارضه‌یابی" />
      <Card className="content-card" size="small" title="انتخاب پروژه برای تحلیل">
        <Select style={{ width: "100%", maxWidth: 480 }} value={p.id} aria-label="انتخاب پروژه ارزیابی" options={list.map((x) => ({ value: x.id, label: `${x.name} · ${x.code}` }))} onChange={(v) => { selectEvaluation(v); setTick((x) => x + 1); }} />
      </Card>
      {p.lvl !== "m" ? (
        <Card className="content-card"><Typography.Paragraph style={{ margin: 0 }}>تحلیل نمایه و پایگاه داده فقط برای پروژه‌های «جایزه ملی (۱۰۰۰ امتیاز)» که امتیاز زیرمعیارها دارند در دسترس است. پروژه دیگری را انتخاب کنید.</Typography.Paragraph></Card>
      ) : (
        <>
          <Segmented block value={tab} onChange={(v) => setTab(v as "p" | "d")} options={[{ value: "p", label: "📊 تحلیل امتیازدهی تعالی" }, { value: "d", label: "🗄️ پایگاه داده و عارضه‌یابی" }]} />
          <Card className="content-card" size="small" title="خروجی گزارش تحلیل">
            <Typography.Paragraph type="secondary" style={{ marginTop: 0 }}>شامل تحلیل امتیازدهی تعالی سازمانی، پایگاه داده ارزیابی (همهٔ زیرمعیارها) و تعامل با ذی‌نفعان برای پروژهٔ انتخاب‌شده.</Typography.Paragraph>
            <Space wrap>
              <Button onClick={() => void runReport(() => analysisReport(p.id), "pdf")}>PDF</Button>
              <Button onClick={() => void runReport(() => analysisReport(p.id), "docx")}>Word</Button>
              <Button onClick={() => void runReport(() => analysisReport(p.id), "xlsx")}>Excel</Button>
            </Space>
          </Card>
          {tab === "d" && <AnalysisDb key={p.id} p={p} onChange={() => setTick((x) => x + 1)} />}
          {tab === "p" && !profile && (
            <Card className="content-card"><Typography.Paragraph>برای این پروژه هنوز امتیازی ثبت نشده است؛ ابتدا امتیازدهی را انجام دهید.</Typography.Paragraph><Button type="primary" onClick={() => { selectEvaluation(p.id); navigate(`${BASE}/step/assess`); }}>شروع امتیازدهی</Button></Card>
          )}
          {tab === "p" && profile && q && (
            <>
              <Card className="content-card" title={`نمایه امتیازدهی · ${p.name}`}>
                <Typography.Title level={2} style={{ margin: 0 }}>{fa(profile.total)} <small style={{ fontSize: 14 }}>از ۱،۰۰۰</small></Typography.Title>
                <Progress percent={Math.round(profile.pc)} showInfo={false} />
                <Typography.Paragraph style={{ margin: "4px 0" }}><b>{awardText(p)}</b></Typography.Paragraph>
                <Typography.Paragraph type="secondary" style={{ margin: 0 }}>
                  شاخص تعادل تعالی: اختلاف توانمندسازها ({f1(q.E)}) و نتایج ({f1(q.R)}) = {f1(q.diff)} · سقف مجاز (۲۰٪ امتیاز کل) = {f1(q.lim)} · <b style={{ color: q.ok ? "#16a34a" : "#dc2626" }}>{q.ok ? "متعادل ✓" : "نامتعادل ✗"}</b><br />
                  امتیاز فرایندها و نتایج مشتری و کلیدی عملکرد: {f1(q.kp)} از {f1(q.mx)} = {f1(q.pct)}٪ (شرط تندیس بلورین/سیمین ≥ ۴۱٪، زرین ≥ ۵۱٪)
                </Typography.Paragraph>
              </Card>
              <Card className="content-card" title="نمودار رادار (RADAR) معیارها">
                <Typography.Paragraph type="secondary">درصد امتیاز کسب‌شده هر معیار نسبت به حداکثر امتیاز آن</Typography.Paragraph>
                <RadarChart labels={CRITERIA.map((x) => x.n)} values={profile.criteria} />
              </Card>
              <Card className="content-card" title="نمایه معیارها (٪ از حداکثر)">
                {CRITERIA.map((x, c) => <Row key={x.n} name={x.n} value={profile.criteria[c]!} extra={` · ${f1(criterionScore(p.id, c))}/${toFa(x.w)}`} />)}
              </Card>
              <Card className="content-card" title="جهت‌گیری، اجرا و نتایج">
                <Typography.Paragraph type="secondary">جهت‌گیری: رهبری و استراتژی · اجرا: کارکنان، قابلیت‌ها، مشتریان و عملیات · نتایج: معیار نتایج</Typography.Paragraph>
                <Row name="جهت‌گیری" value={profile.direction} /><Row name="اجرا" value={profile.execution} /><Row name="نتایج" value={profile.results} /><Row name="توانمندسازها" value={profile.enablers} />
              </Card>
              <Card className="content-card" title="مقایسه با نمایه مرجع تعالی سازمانی">
                <Typography.Paragraph type="secondary">میانگین امتیازهای سازمان‌های ارزیابی‌شده در سطح خوب (بالای ۳۰۰)، متعالی (بالای ۵۰۰) و پیشرو جهانی (بالای ۷۰۰) بر اساس تحلیل امتیازدهی کتابچه تعالی سازمانی (مقادیر هر گروه، میانگین معیارهای متناظر در کتابچه است و تقریبی است).</Typography.Paragraph>
                {profile.benchmarks.map((b) => (
                  <Card key={b.name} size="small" style={{ marginBottom: 8 }}>
                    <b>{b.name}</b><Row name="امتیاز شما" value={b.value} />
                    <Typography.Text type="secondary">مرجع تعالی سازمانی: خوب {fa(b.ref[0])}٪ · متعالی {fa(b.ref[1])}٪ · پیشرو جهانی {fa(b.ref[2])}٪ ← <b>{b.verdict}</b></Typography.Text>
                  </Card>
                ))}
              </Card>
              <Card className="content-card" title="نمایه عناصر رادار (RADAR)">
                <Typography.Text type="secondary">توانمندسازها</Typography.Text>
                {ELEMENTS_ENABLERS.map((e, j) => <Row key={e} name={e} value={profile.enablerElements[j]!} />)}
                <Typography.Text type="secondary">نتایج</Typography.Text>
                {ELEMENTS_RESULTS.map((e, j) => <Row key={e} name={e} value={profile.resultElements[j]!} />)}
              </Card>
              <Card className="content-card" title="تفسیر نمایه">
                <ul style={{ margin: 0, paddingInlineStart: 20 }}>{profile.insights.map((t, i) => <li key={i}><Rich text={t} /></li>)}</ul>
              </Card>
              {profile.low.length > 0 && (
                <Card className="content-card" title="بالاترین و پایین‌ترین زیرمعیارها">
                  <b>بالاترین</b><ol>{profile.top.map((s) => <li key={`${s.c}.${s.i}`}>{subName(s)} · <b>{fa(s.p)}٪</b></li>)}</ol>
                  <b>پایین‌ترین</b><ol>{profile.low.map((s) => <li key={`${s.c}.${s.i}`}>{subName(s)} · <b>{fa(s.p)}٪</b></li>)}</ol>
                  <Space><Button onClick={() => setTab("d")}>🗄️ ادامه با عارضه‌یابی در پایگاه داده</Button></Space>
                </Card>
              )}
            </>
          )}
          {tab === "p" && <ProjectComparison key={p.id} id={p.id} />}
        </>
      )}
      <AllProjectsComparison />
      <Card className="content-card" size="small" title="خروجی مقایسهٔ پروژه‌ها">
        <Space wrap>
          <Button onClick={() => void runReport(comparisonReport, "pdf")}>PDF</Button>
          <Button onClick={() => void runReport(comparisonReport, "docx")}>Word</Button>
          <Button onClick={() => void runReport(comparisonReport, "xlsx")}>Excel</Button>
        </Space>
      </Card>
    </div>
  );
}
