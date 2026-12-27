import { useState } from "react";
import { evalBase } from "./evalBase";
import SendFeedbackStep from "./SendFeedbackStep";
import { Navigate, useNavigate } from "react-router";
import { Alert, Button, Card, Collapse, Input, Popconfirm, Progress, Segmented, Select, Space, Tag, Typography, message } from "antd";
import { ArrowRightOutlined, DeleteOutlined, PlusOutlined } from "@ant-design/icons";
import PageHeading from "../../components/PageHeading";
import { CRITERIA } from "../../lib/legacyModel";
import { toFa } from "../../lib/legacyDecl";
import { SUB_OPTIONS } from "../../lib/legacyBasket";
import {
  CONSENSUS, LEVEL_VALUES, activeScoreSet, addFeedback, addScoreSet, awardText, canWorkOnCriterion, currentEvaluation, elementNames, evaluationScore, getFeedback,
  getLevels, getNote, inconsistency, listScoreSets, removeFeedback, setActiveScoreSet, setLevel, setNote, setSubScore, setCriterionScore, criterionScore,
  subCode, updateFeedback, getAnswers, setAnswer, setEvalAssignee, type EvaluationProject, sourceMode } from "../../lib/legacyEval";
import { listPeople, ROLE_LABEL } from "../../lib/legacyPeople";
import { myLevel, selectDeclaration } from "../../lib/legacyDecl";
import { subKey } from "../../lib/legacyDiag";
import { COLORS } from "../../design-system/tokens";

const f1 = (x: number) => toFa((Math.round(x * 10) / 10).toString().replace(".", "٫"));

function Notes({ id, k, label }: { id: string; k: string; label: string }) {
  const [v, setV] = useState(() => getAnswers(id)[k] ?? "");
  return <Input.TextArea aria-label={label} rows={3} placeholder={`${label}...`} value={v} style={{ marginBottom: 8 }} onChange={(e) => { setV(e.target.value); setAnswer(id, k, e.target.value); }} />;
}
function Evidence({ id, k }: { id: string; k: string }) {
  const [v, setV] = useState(() => getNote(id, k));
  return <Input.TextArea aria-label="شواهد" rows={3} placeholder="شواهد: چگونه این موضوع را اجرا می‌کنید؟" value={v} style={{ margin: "8px 0" }} onChange={(e) => { setV(e.target.value); setNote(id, k, e.target.value); }} />;
}

/* ───────────── امتیازدهی ۷ معیار ───────────── */
export function Assess() {
  const navigate = useNavigate();
  const [msg, holder] = message.useMessage();
  const [, setTick] = useState(0);
  const refresh = () => setTick((x) => x + 1);
  const p = currentEvaluation();
  const first = p ? CRITERIA.findIndex((_, c) => canWorkOnCriterion(p, c)) : -1;
  const [cur, setCur] = useState(first < 0 ? 0 : first);
  const [setName, setSetName] = useState("");
  if (!p) return <Navigate to={evalBase()} replace />;
  if (p.lvl !== "m") return <Navigate to={`${evalBase()}/p/${p.id}`} replace />;
  if (first < 0) return <Card className="content-card"><Alert type="warning" showIcon message="هیچ معیاری از این پروژه به شما محول نشده است. سرارزیاب باید گام‌های امتیازدهی را به شما تخصیص دهد." action={<Button size="small" onClick={() => navigate(`${evalBase()}/p/${p.id}`)}>بازگشت</Button>} /></Card>;
  const c = canWorkOnCriterion(p, cur) ? cur : first;
  const x = CRITERIA[c]!;
  const sets = listScoreSets(p.id), set = activeScoreSet(p), els = elementNames(c);
  const people = listPeople();
  const asg = (p.asg ?? {})[c] ?? "";

  return (
    <div className="page-stack">
      {holder}
      <PageHeading title={`ارزیابی معیارها · ${p.name}`} subtitle="گام ۵ از ۵" extra={<Button icon={<ArrowRightOutlined />} onClick={() => navigate(`${evalBase()}/p/${p.id}`)}>بازگشت به پروژه</Button>} />
      <Card className="content-card" size="small">
        <Space wrap>
          {CRITERIA.map((y, i) => <Button key={y.n} type={i === c ? "primary" : "default"} disabled={!canWorkOnCriterion(p, i)} onClick={() => setCur(i)}>{canWorkOnCriterion(p, i) ? y.n : `🔒 ${y.n}`}</Button>)}
        </Space>
      </Card>
      <Card className="content-card" size="small" title="👥 مجموعه امتیاز">
        <Select style={{ width: "100%", maxWidth: 420 }} value={set} aria-label="مجموعه امتیاز" options={sets.map((s) => ({ value: s.key, label: s.name }))} onChange={(v) => { setActiveScoreSet(p.id, v); refresh(); }} />
        {set !== CONSENSUS && <Typography.Paragraph style={{ color: COLORS.warning, margin: "8px 0 0" }}>در حال ثبت: «{sets.find((s) => s.key === set)?.name}» — این امتیاز در امتیاز رسمی پروژه حساب نمی‌شود و فقط برای مقایسه در لایه تحلیل است.</Typography.Paragraph>}
        <Space.Compact style={{ marginTop: 8, width: "100%", maxWidth: 480 }}>
          <Input value={setName} maxLength={40} placeholder="نام مجموعه جدید (مثلاً خودارزیابی، ارزیاب ۱)..." onChange={(e) => setSetName(e.target.value)} />
          <Button icon={<PlusOutlined />} onClick={() => { try { addScoreSet(p.id, setName); setSetName(""); refresh(); } catch (e) { msg.error(e instanceof Error ? e.message : "ثبت نشد"); } }}>افزودن</Button>
        </Space.Compact>
      </Card>
      <Card className="content-card" title={<Space wrap><b>{x.n} · {p.name}</b>{asg && <Tag>👤 {people.find((q) => q.id === asg)?.n ?? ""}</Tag>}</Space>}>
        {myLevel() >= 2 && (
          <Space wrap style={{ marginBottom: 8 }}>
            <span>👤 انجام‌دهنده:</span>
            <Select style={{ minWidth: 220 }} allowClear value={asg || undefined} placeholder="— تعیین نشده —" aria-label="انجام‌دهنده"
              options={people.map((q) => ({ value: q.id, label: `${q.n} (${ROLE_LABEL[q.r]})` }))} onChange={(v) => { setEvalAssignee(p.id, "asg", c, v ?? ""); refresh(); }} />
          </Space>
        )}
        <Typography.Paragraph type="secondary" style={{ margin: 0 }}>امتیاز {f1(setCriterionScore(p.id, set, c))} از {toFa(x.w)}. با لمس عنوان هر زیرمعیار، بخش امتیازدهی باز می‌شود.</Typography.Paragraph>
      </Card>
      <Collapse accordion={false} items={x.s.map(([n, w], i) => {
        const k = `${c}.${i}`, lv = getLevels(p.id, set, c, i), warn = inconsistency(p.id, set, c, i);
        return {
          key: k,
          label: <Space wrap><Tag color="blue">{toFa(subCode(c, i))}</Tag><span>{n}</span><Typography.Text type="secondary">{f1(setSubScore(p.id, set, c, i))}/{toFa(w)}</Typography.Text></Space>,
          children: (
            <div>
              {sourceMode(p) === "d" && p.dz && <Button size="small" style={{ marginBottom: 8 }} onClick={() => { selectDeclaration(p.dz!); navigate(`/portal/legacy/dform/c/${c}/s/${c < 6 ? i : subKey(c, i).split(".")[1]}`); }}>📖 مطالعه در اظهارنامه</Button>}
              {els.map((e, j) => (
                <div key={e} style={{ marginBottom: 10 }}>
                  <b>{e}</b>
                  <div><Segmented value={lv[j]} options={LEVEL_VALUES.map((v, l) => ({ value: l, label: `${toFa(v)}٪` }))} onChange={(v) => { setLevel(p.id, set, c, i, j, Number(v)); refresh(); }} /></div>
                </div>
              ))}
              {warn && <Alert type="warning" showIcon message={`ناسازگاری: ${warn}`} style={{ marginBottom: 8 }} />}
              <Evidence id={p.id} k={k} />
              {([["s", "نقاط قوت"], ["a", "زمینه‌های قابل بهبود"], ["v", "موارد قابل بررسی در بازدید"]] as const).map(([f, l]) => (
                <div key={f}><b>{toFa(subCode(c, i))} · {l}</b><Notes id={p.id} k={`su.${k}.${f}`} label={l} /></div>
              ))}
            </div>
          ),
        };
      })} />
    </div>
  );
}

/* ───────────── گزارش بازخورد ───────────── */
function FeedbackList({ p, kind }: { p: EvaluationProject; kind: "s" | "a" }) {
  const [, setTick] = useState(0);
  const refresh = () => setTick((x) => x + 1);
  const items = getFeedback(p.id)[kind];
  const ph = kind === "s" ? "نقطه قوت و مصداق مشاهده‌شده را بنویسید..." : "زمینه بهبود و دلیل آن را بنویسید...";
  return (
    <>
      {items.map((it, n) => (
        <Card key={it.id} size="small" style={{ marginBottom: 8 }} title={<span>{kind === "s" ? "💪 نقطه قوت" : "🔧 زمینه بهبود"} {toFa(n + 1)}</span>}
          extra={<Popconfirm title="این مورد از گزارش بازخورد حذف شود؟" okText="حذف" cancelText="انصراف" okButtonProps={{ danger: true }} onConfirm={() => { removeFeedback(p.id, kind, it.id); refresh(); }}><Button size="small" danger icon={<DeleteOutlined />} aria-label="حذف" /></Popconfirm>}>
          <Input.TextArea aria-label="متن" rows={3} defaultValue={it.t} placeholder={ph} onChange={(e) => updateFeedback(p.id, kind, it.id, { t: e.target.value })} />
          {p.lvl === "m" && (
            <div style={{ marginTop: 8 }}>
              <Typography.Text type="secondary">زیرمعیار مرتبط (اختیاری)</Typography.Text>
              <Select allowClear showSearch optionFilterProp="label" style={{ width: "100%", display: "block" }} placeholder="— بدون ارتباط مشخص —" defaultValue={it.k || undefined} aria-label="زیرمعیار مرتبط"
                options={SUB_OPTIONS.map((g) => ({ label: g.group, options: g.items.map(([key, l]) => ({ value: key, label: l })) }))} onChange={(v) => updateFeedback(p.id, kind, it.id, { k: v ?? "" })} />
            </div>
          )}
        </Card>
      ))}
      <Button type="dashed" icon={<PlusOutlined />} onClick={() => { addFeedback(p.id, kind); refresh(); }}>{kind === "s" ? "افزودن نقطه قوت" : "افزودن زمینه بهبود"}</Button>
    </>
  );
}

export function Feedback() {
  const navigate = useNavigate();
  const p = currentEvaluation();
  if (!p) return <Navigate to={evalBase()} replace />;
  const m = p.lvl === "m", s = evaluationScore(p), mx = m ? 1000 : 100;
  const fb = getFeedback(p.id), nf = (l: { t: string }[]) => l.filter((x) => x.t.trim()).length;
  const badge = (n: number) => <Tag color={n ? "green" : "default"}>{n ? `${toFa(n)} مورد ✓` : "تکمیل نشده"}</Tag>;
  return (
    <div className="page-stack">
      <PageHeading title={`گزارش بازخورد · ${p.name}`} subtitle={`کد ${p.code} · ${p.date}`} extra={<Button icon={<ArrowRightOutlined />} onClick={() => navigate(`${evalBase()}/p/${p.id}`)}>بازگشت به پروژه</Button>} />
      <Card className="content-card"><Typography.Paragraph style={{ margin: 0 }}>گزارش بازخورد در سه بخش تدوین می‌شود: امتیاز کلی، نقاط قوت و زمینه‌های بهبود. هر مورد را بر پایه منطق رادار (RADAR) (رویکرد، جاری‌سازی، ارزیابی و اصلاح؛ در نتایج: مربوط بودن، قابلیت استفاده و عملکرد) و همراه با مصداق یا شاهد مشاهده‌شده بنویسید. در صورت امکان، زیرمعیار مرتبط را هم انتخاب کنید.</Typography.Paragraph></Card>
      <Card className="content-card" title={<Space><Tag color="blue">۱</Tag><b>امتیاز کل</b><Tag color={s > 0 ? "green" : "default"}>{s > 0 ? "ثبت‌شده ✓" : "بدون امتیاز"}</Tag></Space>}>
        <Typography.Paragraph type="secondary">این امتیاز همان امتیاز کل ارزیابی اظهارنامه است و به‌صورت خودکار درج می‌شود.</Typography.Paragraph>
        <Typography.Title level={3} style={{ margin: 0 }}>{f1(s)} <small style={{ fontSize: 14 }}>از {toFa(mx)}</small></Typography.Title>
        <Progress percent={Math.round((s / mx) * 100)} showInfo={false} />
        <Typography.Paragraph><b>{awardText(p)}</b></Typography.Paragraph>
        {m && (
          <>
            {CRITERIA.map((x, c) => <div key={x.n} style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}><span style={{ width: 90 }}>{x.n}</span><Progress style={{ flex: 1 }} percent={Math.round((criterionScore(p.id, c) / x.w) * 100)} showInfo={false} size="small" /><span>{f1(criterionScore(p.id, c))}/{toFa(x.w)}</span></div>)}
            <Button style={{ marginTop: 8 }} onClick={() => navigate("/portal/legacy/ana")}>🔍 مشاهده تحلیل نمایه امتیازدهی</Button>
          </>
        )}
      </Card>
      <Card className="content-card" title={<Space><Tag color="green">۲</Tag><b>نقاط قوت</b>{badge(nf(fb.s))}</Space>}>
        <Typography.Paragraph type="secondary">رویکردهای اثربخش، جاری‌سازی گسترده و نتایج برجسته‌ای که مصداق آن‌ها دیده شده است.</Typography.Paragraph>
        <FeedbackList p={p} kind="s" />
      </Card>
      <Card className="content-card" title={<Space><Tag color="purple">۳</Tag><b>زمینه‌های بهبود</b>{badge(nf(fb.a))}</Space>}>
        <Typography.Paragraph type="secondary">شکاف در رویکرد، جاری‌سازی، ارزیابی و اصلاح یا عملکرد نتایج (روند، هدف، مقایسه) که باید بهبود یابد.</Typography.Paragraph>
        <FeedbackList p={p} kind="a" />
      </Card>
      <SendFeedbackStep evaluationId={p.id} />
    </div>
  );
}
