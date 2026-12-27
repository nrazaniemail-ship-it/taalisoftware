import { useState } from "react";
import { useNavigate } from "react-router";
import { Button, Card, Progress, Segmented, Space, Tag, Typography, message } from "antd";
import { toFa } from "../../modules/declarations";
import { CRITERIA } from "../../lib/legacyModel";
import { selectEvaluation, type EvaluationProject } from "../../modules/evaluations";
import * as D from "../../lib/legacyDiag";

const fa = (n: number | string) => toFa(Math.round(Number(n) || 0));
const Row = ({ name, value, extra }: { name: string; value: number; extra?: string }) => (
  <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
    <span style={{ width: 130 }}>{name}</span><Progress style={{ flex: 1 }} size="small" percent={Math.round(Math.max(0, Math.min(100, value)))} format={() => `${fa(value)}٪`} />{extra && <small>{extra}</small>}
  </div>
);
const STATE_TAG: Record<string, { color: string; text: string }> = { s: { color: "green", text: "قوت" }, m: { color: "gold", text: "متوسط" }, w: { color: "orange", text: "نیازمند بهبود" } };
const LEVELS = [{ value: "q", label: "⚡ عارضه‌یابی سریع" }, { value: "o", label: "📈 عارضه‌یابی سازمانی" }, { value: "a", label: "🧭 عارضه‌یابی پیشرفته" }];
const LEVEL_TEXT: Record<string, string> = { q: "مرور کلی وضعیت فعلی و فرصت‌های بهبود (نمای سریع).", o: "تحلیل دقیق بر پایهٔ عناصر رادار (RADAR) و امتیازدهی هر زیرمعیار.", a: "بینش عمیق‌تر دربارهٔ تعامل با ذی‌نفعان و خلق ارزش پایدار." };

export default function AnalysisDb({ p, onChange }: { p: EvaluationProject; onChange: () => void }) {
  const navigate = useNavigate();
  const [level, setLevel] = useState<"q" | "o" | "a">("o"), [filter, setFilter] = useState("all");
  const [msg, holder] = message.useMessage();
  const L = D.diagnoseAll(p.id), pri = D.priorities(L), sym = D.symptomCounts(L), cp = D.criterionPercents(p.id);

  const priorities = (
    <Card className="content-card" title="اولویت‌های بهبود">
      {pri.length ? <><Typography.Paragraph type="secondary">زیرمعیارهایی که بیشترین امتیاز قابل کسب را دارند:</Typography.Paragraph>
        <ol>{pri.map((g) => <li key={`${g.c}.${g.i}`}>{D.subTitle(g.c, g.i)} · امتیاز قابل کسب <b>{fa(g.g)}</b> · ضعف عنصر «{g.wk}»</li>)}</ol></> : <Typography.Text type="secondary">ابتدا امتیازدهی را انجام دهید.</Typography.Text>}
    </Card>
  );
  const symptoms = (
    <Card className="content-card" title="فراوانی عارضه‌ها">
      {sym.length ? <ul>{sym.map(([k, v]) => <li key={k}>{k} · <b>{fa(v)}</b> مورد</li>)}</ul> : <Typography.Text type="secondary">عارضه‌ای شناسایی نشده است.</Typography.Text>}
    </Card>
  );
  const goScoring = () => { selectEvaluation(p.id); navigate("/portal/legacy/eval/step/assess"); };

  return (
    <Space direction="vertical" style={{ width: "100%" }}>
      {holder}
      <Card className="content-card" title={`پایگاه داده ارزیابی · ${p.name}`}>
        <Typography.Paragraph type="secondary">با محوریت مدل و منطق رادار (RADAR)، بینش‌هایی دربارهٔ سازمان ارائه می‌شود تا در بهبود و مدیریت تغییر کمک کند. سطح فعلی: {LEVEL_TEXT[level]}</Typography.Paragraph>
        <Space wrap>
          <Tag color="green">نقاط قوت {fa(D.countState(L, "s"))} (≥ ۷۰٪)</Tag><Tag color="orange">نیازمند بهبود {fa(D.countState(L, "w"))} (≤ ۴۰٪)</Tag>
          <Tag color="purple">عارضه‌دار {fa(L.filter((g) => g.fl.length).length)}</Tag><Tag>بدون امتیاز {fa(D.countState(L, "n"))} از {fa(L.length)}</Tag>
        </Space>
      </Card>
      <Segmented block value={level} onChange={(v) => setLevel(v as "q" | "o" | "a")} options={LEVELS} />

      {level === "q" && (<>
        <Card className="content-card" title="تصویر کلی معیارها">
          {CRITERIA.map((x, c) => <Row key={x.n} name={x.n} value={cp[c]!} />)}
          <Typography.Text type="secondary">کمترین امتیاز: <b>{CRITERIA[cp.indexOf(Math.min(...cp))]!.n}</b> · بیشترین امتیاز: <b>{CRITERIA[cp.indexOf(Math.max(...cp))]!.n}</b></Typography.Text>
        </Card>
        {priorities}{symptoms}
      </>)}

      {level === "a" && (<>
        <Card className="content-card" title="تعامل با ذی‌نفعان و ارزش‌آفرینی پایدار">
          <Typography.Text type="secondary">برای هر ذی‌نفع، توانمندسازهای مرتبط (رویکردها) با نتایج همان ذی‌نفع مقایسه می‌شود تا شکاف میان «آنچه انجام می‌دهیم» و «آنچه ذی‌نفع می‌بیند» مشخص شود.</Typography.Text>
        </Card>
        {D.stakeholders(p.id).map((s) => (
          <Card key={s.name} size="small" title={s.name}>
            <Row name="توانمندسازها" value={s.enabler} /><Row name="نتایج" value={s.result} />
            <Typography.Paragraph style={{ margin: "6px 0 0" }} type={s.verdict === "none" ? "secondary" : undefined}>{D.STAKEHOLDER_TEXT[s.verdict]}</Typography.Paragraph>
          </Card>
        ))}
        {priorities}
      </>)}

      {level === "o" && (<>
        {priorities}{symptoms}
        <Segmented value={filter} onChange={(v) => setFilter(String(v))} options={D.FILTERS.map(([value, label]) => ({ value, label }))} />
        {D.filterDiags(L, filter).map((g) => {
          const tag = STATE_TAG[g.st], note = D.noteOf(p.id, g.c, g.i), ac = D.declarationCount(p, g.c, g.i), ip = D.improvementCount(g.c, g.i);
          return (
            <Card key={`${g.c}.${g.i}`} size="small" title={<span>{D.subTitle(g.c, g.i)} <small>وزن {fa(g.w)}</small></span>} extra={g.st === "n" ? <Typography.Text type="secondary">بدون امتیاز</Typography.Text> : <Tag color={tag!.color}>{fa(g.p)}٪ · {tag!.text}</Tag>}>
              {g.st !== "n" && D.ELEMENTS(g.c).map((e, j) => <Row key={e} name={e} value={g.a[j] ?? 0} />)}
              {g.fl.length > 0 && <Typography.Paragraph style={{ margin: "8px 0 0" }}>🩺 <b>عارضه:</b> {g.fl.join("؛ ")}</Typography.Paragraph>}
              {g.st !== "n" && g.st !== "s" && <Typography.Paragraph type="secondary" style={{ margin: "6px 0 0" }}>ضعیف‌ترین عنصر: <b>{g.wk}</b> · امتیاز قابل کسب: {fa(g.g)}</Typography.Paragraph>}
              {note && <Typography.Paragraph type="secondary" style={{ margin: "6px 0 0" }}>📝 {note.length > 140 ? note.slice(0, 140) + "…" : note}</Typography.Paragraph>}
              <Typography.Paragraph type="secondary" style={{ margin: "6px 0 8px" }}>{ac === null ? "اظهارنامه‌ای به این پروژه متصل نیست" : `در اظهارنامه: ${fa(ac)} ${g.c < 6 ? "رویکرد" : "نتیجه"}`} · {fa(ip)} پروژه بهبود مرتبط</Typography.Paragraph>
              <Space wrap>
                <Button size="small" onClick={goScoring}>✏️ امتیازدهی</Button>
                {g.st === "s" && <Button size="small" onClick={() => { D.addToReport(p.id, g.c, g.i, "s"); onChange(); void msg.success("به نقاط قوت گزارش افزوده شد."); }}>💪 به نقاط قوت گزارش</Button>}
                {g.st !== "n" && g.st !== "s" && <Button size="small" onClick={() => { D.addToReport(p.id, g.c, g.i, "a"); onChange(); void msg.success("به زمینه‌های بهبود گزارش افزوده شد."); }}>🔧 به زمینه‌های بهبود گزارش</Button>}
              </Space>
            </Card>
          );
        })}
        {!D.filterDiags(L, filter).length && <Card className="content-card"><Typography.Text type="secondary">موردی با این فیلتر وجود ندارد.</Typography.Text></Card>}
      </>)}
    </Space>
  );
}
