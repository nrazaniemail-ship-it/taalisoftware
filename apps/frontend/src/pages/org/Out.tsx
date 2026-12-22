import { useState } from "react";
import { useNavigate } from "react-router";
import { Button, Card, Empty, Modal, Progress, Space, Typography } from "antd";
import PageHeading from "../../components/PageHeading";
import LegacyFrame from "../../portal/LegacyFrame";
import { CRITERIA } from "../../lib/legacyModel";
import { toFa } from "../../lib/legacyDecl";
import { awardText, criterionScore, evaluationCompletion, evaluationScore, listEvaluations } from "../../lib/legacyEval";

const fa = (n: number) => toFa(Math.round(n));
type Job = { kind: "xl" | "pdf" | "rdoc" | "pbk"; id: string };

function Bar({ name, v, max }: { name: string; v: number; max: number }) {
  return <div style={{ display: "flex", alignItems: "center", gap: 8 }}><span style={{ width: 140 }}>{name}</span><Progress style={{ flex: 1 }} size="small" showInfo={false} percent={max ? Math.min(100, Math.round((v / max) * 100)) : 0} strokeColor="#22c55e" trailColor="#fbeea0" /><span style={{ minWidth: 80 }}>{fa(v)}<small>/{fa(max)}</small></span></div>;
}

export default function Out() {
  const navigate = useNavigate();
  const [job, setJob] = useState<Job | null>(null);
  const list = listEvaluations(), mx = (l: string) => (l === "m" ? 1000 : 100);
  return (
    <div className="page-stack">
      <PageHeading title="خروجی" subtitle="خلاصهٔ امتیاز همهٔ پروژه‌ها و ساخت گزارش Excel، PDF و Word" />
      {!list.length ? (
        <Card className="content-card"><Empty description="هنوز پروژه‌ای ثبت نشده است."><Button type="primary" onClick={() => navigate("/portal/legacy/eval")}>ثبت پروژهٔ ارزیابی</Button></Empty></Card>
      ) : (
        <>
          <Card className="content-card" title="خلاصهٔ امتیاز همهٔ پروژه‌ها">
            <Space direction="vertical" style={{ width: "100%" }}>
              <Typography.Text type="secondary">رنگ زرد: امتیاز قابل اخذ · رنگ سبز: امتیاز اخذ‌شده</Typography.Text>
              {list.map((p) => <Bar key={p.id} name={p.name} v={evaluationScore(p)} max={mx(p.lvl)} />)}
            </Space>
          </Card>
          {list.map((p) => (
            <Card key={p.id} className="content-card" title={<span>📊 {p.name} <Typography.Text type="secondary">· کد {p.code} · {p.date}</Typography.Text></span>}>
              <Space direction="vertical" style={{ width: "100%" }}>
                <Typography.Text type="secondary">{awardText(p)} · تکمیل {fa(evaluationCompletion(p))}٪</Typography.Text>
                <Bar name="مجموع" v={evaluationScore(p)} max={mx(p.lvl)} />
                {p.lvl === "m" && CRITERIA.map((x, c) => <Bar key={x.n} name={x.n} v={criterionScore(p.id, c)} max={x.w} />)}
                <Space wrap>
                  <Button onClick={() => setJob({ kind: "xl", id: p.id })}>Excel</Button>
                  <Button onClick={() => setJob({ kind: "pdf", id: p.id })}>PDF</Button>
                  <Button onClick={() => setJob({ kind: "rdoc", id: p.id })}>Word</Button>
                  <Button onClick={() => setJob({ kind: "pbk", id: p.id })}>💾 پشتیبان</Button>
                </Space>
              </Space>
            </Card>
          ))}
        </>
      )}
      <Modal open={!!job} title="ساخت خروجی" footer={null} onCancel={() => setJob(null)} width={720} destroyOnClose>
        {job && <LegacyFrame section="proj" title="خروجی ارزیابی" height={420} query={{ run: job.kind, id: job.id }} />}
      </Modal>
    </div>
  );
}
