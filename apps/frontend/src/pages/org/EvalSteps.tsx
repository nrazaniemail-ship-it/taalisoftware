import { useState, type ReactNode } from "react";
import { evalBase } from "./evalBase";
import { Navigate, useNavigate, useParams } from "react-router";
import { Button, Card, Input, Select, Space, Tag, Typography } from "antd";
import { ArrowRightOutlined } from "@ant-design/icons";
import PageHeading from "../../components/PageHeading";
import { FUNDAMENTAL_CONCEPTS, KEY_INFO_FIELDS, ORDINALS } from "../../lib/legacyModel";
import { toFa } from "../../modules/declarations";
import { canWorkOnStep, currentEvaluation, getAnswers, setAnswer, type EvaluationProject } from "../../modules/evaluations";


/** Text area that saves every keystroke straight into the evaluation's answers. */
function Answer({ id, k, rows, placeholder, label }: { id: string; k: string; rows: number; placeholder: string; label?: string }) {
  const [v, setV] = useState(() => getAnswers(id)[k] ?? "");
  return <Input.TextArea aria-label={label ?? placeholder} rows={rows} value={v} placeholder={placeholder} style={{ marginBottom: 8 }} onChange={(e) => { setV(e.target.value); setAnswer(id, k, e.target.value); }} />;
}
function Line({ id, k, placeholder }: { id: string; k: string; placeholder: string }) {
  const [v, setV] = useState(() => getAnswers(id)[k] ?? "");
  return <Input aria-label={placeholder} value={v} placeholder={placeholder} style={{ marginBottom: 8 }} onChange={(e) => { setV(e.target.value); setAnswer(id, k, e.target.value); }} />;
}
const Num = ({ n }: { n: number | string }) => <Tag color="blue">{toFa(n)}</Tag>;

function Shell({ p, title, step, intro, children }: { p: EvaluationProject; title: string; step: string; intro?: ReactNode; children: ReactNode }) {
  const navigate = useNavigate();
  return (
    <div className="page-stack">
      <PageHeading title={`${title} · ${p.name}`} subtitle={step} extra={<Button icon={<ArrowRightOutlined />} onClick={() => navigate(`${evalBase()}/p/${p.id}`)}>بازگشت به پروژه</Button>} />
      {intro && <Card className="content-card"><Typography.Paragraph style={{ margin: 0 }}>{intro}</Typography.Paragraph></Card>}
      {children}
    </div>
  );
}

function KeyInfo({ p }: { p: EvaluationProject }) {
  return (
    <Shell p={p} title="اطلاعات کلیدی" step="گام ۱ از ۵ · قبل از ارزیابی انفرادی"
      intro="هر عضو تیم ارزیابی با مطالعه بخش اطلاعات کلیدی اظهارنامه و گردآوری سایر اطلاعات مرتبط، درک اولیه خود را از فضای کسب‌وکار و محدوده کاری سازمان ثبت و موارد ابهام را مشخص می‌کند. هدف، دریافت تصویری کلان از سازمان و شفاف‌سازی فضا، سابقه، محیط عملیاتی، ارتباطات، اهداف استراتژیک کلیدی و چالش‌های اصلی است.">
      {KEY_INFO_FIELDS.map(([n, g], i) => (
        <Card key={n} className="content-card" size="small" title={<Space><Num n={i + 1} /><b>{n}</b></Space>}>
          <Typography.Paragraph type="secondary">مصادیق راهنما: {g}</Typography.Paragraph>
          <b>خلاصه</b><Answer id={p.id} k={`ki.${i}.s`} rows={5} placeholder="خلاصه..." />
          <b>موارد ابهام</b><Answer id={p.id} k={`ki.${i}.q`} rows={3} placeholder="موارد ابهام..." />
        </Card>
      ))}
    </Shell>
  );
}

function FocusPoints({ p }: { p: EvaluationProject }) {
  return (
    <Shell p={p} title="نقاط تمرکز ارزیابی" step="گام ۲ از ۵"
      intro="با در نظر گرفتن مهم‌ترین چالش‌های سازمان، سه نقطه تمرکز را برای ارزیابی تعیین کنید. تیم ارزیابی نقاط استخراج‌شده را بررسی و روی سه نقطه به اتفاق نظر می‌رسد. علت انتخاب را قبل از ارزیابی انفرادی و یافته‌ها را بعد از آن بنویسید.">
      {[0, 1, 2].map((i) => (
        <Card key={i} className="content-card" size="small" title={<Space><Num n={i + 1} /><b>نقطه تمرکز {ORDINALS[i]}</b></Space>}>
          <Line id={p.id} k={`fp.${i}.t`} placeholder="عنوان نقطه تمرکز..." />
          <b>علت انتخاب موضوع فوق به عنوان نقطه تمرکز</b> <Typography.Text type="secondary">(قبل از ارزیابی انفرادی بنویسید)</Typography.Text>
          <Answer id={p.id} k={`fp.${i}.w`} rows={4} placeholder="علت انتخاب..." />
          <b>یافته‌های ارزیابی</b> <Typography.Text type="secondary">(بعد از ارزیابی انفرادی بنویسید)</Typography.Text>
          <Answer id={p.id} k={`fp.${i}.f`} rows={4} placeholder="یافته‌ها..." />
        </Card>
      ))}
    </Shell>
  );
}

function ManagementSummary({ p }: { p: EvaluationProject }) {
  return (
    <Shell p={p} title="خلاصه مدیریتی" step="گام ۳ از ۵ · بعد از اتمام ارزیابی تیمی نوشته می‌شود">
      <Card className="content-card" title={<Space><Num n={3} /><b>خلاصه مدیریتی</b></Space>}>
        <Answer id={p.id} k="ms" rows={14} placeholder="خلاصه مدیریتی..." />
      </Card>
    </Shell>
  );
}

function KeyPoints({ p }: { p: EvaluationProject }) {
  const [, force] = useState(0);
  const ans = getAnswers(p.id);
  return (
    <Shell p={p} title="نکات کلیدی" step="گام ۴ از ۵ · بعد از اتمام ارزیابی انفرادی نوشته می‌شود">
      {FUNDAMENTAL_CONCEPTS.map((n, i) => (
        <Card key={n} className="content-card" size="small" title={<Space><Num n={i + 1} /><b>{n}</b></Space>}>
          <Answer id={p.id} k={`kp.${i}`} rows={4} placeholder="نکته کلیدی..." />
        </Card>
      ))}
      <Card className="content-card" title={<Space><Tag color="purple">★</Tag><b>معرفی دو مورد از مفاهیم بنیادین برتر</b></Space>}>
        <Typography.Paragraph type="secondary">بعد از نگارش نکات کلیدی بنویسید.</Typography.Paragraph>
        {[0, 1].map((i) => (
          <div key={i}>
            <b>مفهوم بنیادین {ORDINALS[i]}</b>
            <Select style={{ width: "100%", display: "block", margin: "4px 0 8px" }} allowClear placeholder="— انتخاب —" aria-label={`مفهوم بنیادین ${ORDINALS[i]}`}
              defaultValue={ans[`cn.${i}.n`] || undefined} options={FUNDAMENTAL_CONCEPTS.map((x) => ({ value: x, label: x }))}
              onChange={(v) => { setAnswer(p.id, `cn.${i}.n`, v ?? ""); force((x) => x + 1); }} />
            <b>دلایل</b><Answer id={p.id} k={`cn.${i}.d`} rows={5} placeholder="دلایل..." />
          </div>
        ))}
      </Card>
    </Shell>
  );
}

const PAGES: Record<string, { step: number; C: (p: { p: EvaluationProject }) => ReactNode }> = {
  ki: { step: 0, C: KeyInfo }, fp: { step: 1, C: FocusPoints }, ms: { step: 2, C: ManagementSummary }, kp: { step: 3, C: KeyPoints },
};
/** The four text steps (ki, fp, ms, kp); the section comes from the route parameter. */
export default function EvalStep() {
  const { section = "" } = useParams();
  const page = PAGES[section];
  const p = currentEvaluation();
  if (!page || !p) return <Navigate to={evalBase()} replace />;
  if (!canWorkOnStep(p, page.step)) return <Navigate to={`${evalBase()}/p/${p.id}`} replace />;
  const C = page.C;
  return <C key={p.id} p={p} />;
}
