import { useEffect, useMemo, useState } from "react";
import { Alert, Avatar, Button, Card, Col, Row, Space, Statistic, Tag, Typography } from "antd";
import { ArrowRightOutlined, TrophyOutlined } from "@ant-design/icons";
import { useNavigate } from "react-router";
import { useAuth } from "../auth/AuthProvider";
import YearButtons from "../components/common/YearButtons";
import { faYear, jalaliYear, projectYear, yearsOf } from "../lib/years";
import { AWARD_GROUP_LABEL, AWARD_ORDER, THRESHOLDS, awardKey, awardOf, type Award, type AwardKey } from "../lib/excellenceRules";
import { projectsService } from "../modules/projects";

const { Title, Text } = Typography;
const fa = (n: number | string) => String(n).replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[Number(d)]!);

export interface FinishedProject {
  id: string; code: string; title: string; status: string; organizationName: string; organizationLogo?: string | null;
  result?: { level: "m" | "c"; score: number; enablers?: number; results?: number; kpPct?: number; completedAt?: string };
}
interface FinRow { project: FinishedProject; award: Award; key: AwardKey; score: number; max: number }

const COLOR: Record<string, string> = { gold: "#d4a017", silver: "#8e9aa8", crystal: "#46a9cc", star: "#e8892b", commitment: "#3f9d62", none: "#b5bcc4" };
const groupOf = (k: AwardKey) => (k.startsWith("star") ? "star" : k);

/** Score bar on the 0–1000 scale with the award thresholds marked (the commitment level is out of 100). */
function ScoreBar({ row }: { row: FinRow }) {
  const { score, max } = row, pct = Math.min(100, (score / max) * 100);
  const marks = max === 1000 ? [THRESHOLDS.star1, THRESHOLDS.crystal, THRESHOLDS.silver, THRESHOLDS.gold] : [60];
  return (
    <div className="cp-bar" role="img" aria-label={`امتیاز ${fa(score)} از ${fa(max)}`}>
      <div className="cp-bar-fill" style={{ width: `${pct}%`, background: COLOR[groupOf(row.key)] }} />
      {marks.map((m) => <i key={m} className="cp-bar-mark" style={{ insetInlineStart: `${(m / max) * 100}%` }} />)}
    </div>
  );
}

function ProjectRow({ row, onOpen }: { row: FinRow; onOpen: () => void }) {
  const { project: p, award } = row;
  return (
    <div className="cp-row" role="button" tabIndex={0} onClick={onOpen} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onOpen(); } }} aria-label={`${p.organizationName}، ${p.title}، ${award.label}`}>
      <Space size={8} className="cp-name">
        {p.organizationLogo ? <Avatar shape="square" size={28} src={p.organizationLogo} alt="" /> : <Avatar shape="square" size={28} icon={<TrophyOutlined />} />}
        <span><Text strong>{p.organizationName}</Text><br /><Text type="secondary" className="table-subtext">{p.title}</Text></span>
      </Space>
      <ScoreBar row={row} />
      <Space size={6} className="cp-score" wrap>
        <Text strong>{fa(row.score)}</Text><Text type="secondary">از {fa(row.max)}</Text>
        <Tag color={COLOR[groupOf(row.key)]}>{award.group === "star" ? `${"★".repeat(award.stars ?? 1)} ${award.label}` : award.label}</Tag>
      </Space>
      {award.note && <Text type="secondary" className="table-subtext cp-note">{award.note}</Text>}
    </div>
  );
}

/** Finished assessment projects, grouped by the level the organization reached (statues, stars, certificates …). */
export default function CompletedProjects() {
  const { accessToken } = useAuth();
  const navigate = useNavigate();
  const [projects, setProjects] = useState<FinishedProject[] | null>(null);
  const [error, setError] = useState("");
  const [year, setYear] = useState(jalaliYear());

  useEffect(() => {
    let live = true;
    projectsService.list<FinishedProject>(accessToken)
      .then((p) => { if (live) setProjects(p); })
      .catch((e: unknown) => { if (live) setError(e instanceof Error ? e.message : "بارگذاری انجام نشد."); });
    return () => { live = false; };
  }, [accessToken]);

  const all = useMemo<FinRow[]>(() => (projects ?? []).filter((p) => p.status === "completed" && p.result).map((p) => {
    const r = p.result!, award = awardOf({ level: r.level, score: r.score, enablers: r.enablers, results: r.results, kpPct: r.kpPct });
    return { project: p, award, key: awardKey(award), score: r.score, max: r.level === "c" ? 100 : 1000 };
  }).sort((a, b) => b.score / b.max - a.score / a.max), [projects]);
  const years = useMemo(() => yearsOf(all.map((r) => projectYear(r.project))), [all]);
  const counts = useMemo(() => { const c: Record<number, number> = {}; for (const r of all) c[projectYear(r.project)] = (c[projectYear(r.project)] ?? 0) + 1; return c; }, [all]);
  const rows = useMemo(() => all.filter((r) => projectYear(r.project) === year), [all, year]);
  const groups = AWARD_ORDER.map((k) => ({ key: k, items: rows.filter((r) => r.key === k) })).filter((g) => g.items.length);
  const count = (pred: (k: AwardKey) => boolean) => rows.filter((r) => pred(r.key)).length;
  const open = (id: string) => navigate(`/projects/${id}`);

  return (
    <div className="page-stack">
      <div className="page-heading">
        <div><Title level={2}>پروژه‌های ارزیابی تکمیل‌شده</Title><Text type="secondary">سازمان‌ها بر پایهٔ امتیاز کسب‌شده در ارزیابی، به تفکیک سطح (تندیس، تقدیرنامهٔ ستاره‌دار، گواهینامه)</Text></div>
        <Button icon={<ArrowRightOutlined />} onClick={() => navigate("/")}>بازگشت به داشبورد</Button>
      </div>
      {error && <Alert type="error" showIcon message={error} />}
      <Card className="content-card" size="small" title="سابقهٔ دوره‌ها" loading={projects === null}>
        <YearButtons years={years} value={year} onChange={setYear} counts={counts} />
        <Text type="secondary" className="table-subtext" style={{ display: "block", marginTop: 8 }}>پروژه‌های ارزیابی تکمیل‌شدهٔ سال {faYear(year)}{year === jalaliYear() ? " (سال جاری)" : ""}؛ برای دیدن سال‌های گذشته روی دکمهٔ همان سال بزنید.</Text>
      </Card>
      <Row gutter={[16, 16]}>
        <Col xs={12} md={6}><Card className="metric-card" loading={projects === null}><Statistic formatter={(v) => fa(Number(v))} title={`پروژه‌های تکمیل‌شدهٔ ${faYear(year)}`} value={rows.length} /></Card></Col>
        <Col xs={12} md={6}><Card className="metric-card" loading={projects === null}><Statistic formatter={(v) => fa(Number(v))} title="سازمان‌های تندیس‌گیر" value={count((k) => k === "gold" || k === "silver" || k === "crystal")} /></Card></Col>
        <Col xs={12} md={6}><Card className="metric-card" loading={projects === null}><Statistic formatter={(v) => fa(Number(v))} title="سازمان‌های ستاره‌گیر (تقدیرنامه)" value={count((k) => k.startsWith("star"))} /></Card></Col>
        <Col xs={12} md={6}><Card className="metric-card" loading={projects === null}><Statistic formatter={(v) => fa(Number(v))} title="گواهینامهٔ تعهد به تعالی" value={count((k) => k === "commitment")} /></Card></Col>
      </Row>
      <Card className="content-card" title="نمودار امتیاز سازمان‌ها" loading={projects === null}>
        {rows.length === 0 ? <Text type="secondary">در سال {faYear(year)} پروژهٔ ارزیابی تکمیل‌شده‌ای با نتیجهٔ ثبت‌شده وجود ندارد.</Text> : (
          <>
            <div className="cp-legend" aria-hidden="true">
              <span><i style={{ background: COLOR.star }} />ستاره‌دار (۲۵۱ تا ۵۰۰)</span><span><i style={{ background: COLOR.crystal }} />بلورین (۵۰۱ تا ۶۰۰)</span>
              <span><i style={{ background: COLOR.silver }} />سیمین (۶۰۱ تا ۷۰۰)</span><span><i style={{ background: COLOR.gold }} />زرین (۷۰۱ تا ۱۰۰۰)</span>
            </div>
            <div className="cp-groups">
              {groups.map((g) => (
                <section key={g.key} className="cp-group" aria-label={AWARD_GROUP_LABEL[g.key]}>
                  <h3><span style={{ background: COLOR[groupOf(g.key)] }} className="cp-dot" />{AWARD_GROUP_LABEL[g.key]} <Tag>{fa(g.items.length)} سازمان</Tag></h3>
                  {g.items.map((r) => <ProjectRow key={r.project.id} row={r} onOpen={() => open(r.project.id)} />)}
                </section>
              ))}
            </div>
          </>
        )}
      </Card>
    </div>
  );
}
