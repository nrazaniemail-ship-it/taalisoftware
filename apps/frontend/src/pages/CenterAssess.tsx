import { useEffect, useState } from "react";
import { Alert, Button, Card, Empty, Progress, Segmented, Space, Spin, Tag, Typography } from "antd";
import { EyeOutlined, FormOutlined } from "@ant-design/icons";
import { useNavigate } from "react-router";
import PageHeading from "../components/PageHeading";
import { useCenter } from "../components/layout/CenterContext";
import { useAuth } from "../auth/AuthProvider";
import { STATUS_FA } from "../components/evaluation/AssessorEvaluation";
import { linkedEvaluation } from "../lib/centerEvalLink";
import { evaluationCompletion, getEvaluation } from "../modules/evaluations";
import { toFa } from "../modules/declarations";
import { directoryService } from "../modules/directory";
import { projectsService } from "../modules/projects";

interface Line { project: { id: string; title: string; code: string; organizationName: string; status: string }; role: string }
interface ProjectRow { id: string; title: string; code: string; organizationName: string; status: string; team?: { userId: string; role: string }[] }
type Filter = "all" | "running" | "done";

/** «ارزیابی»: like «ارزشیابی», the Center head sees every assessment project (finished and unfinished); an assessor or lead assessor sees the projects in which he or she is named. */
export default function CenterAssess() {
  const { user, isHead } = useCenter();
  const { accessToken } = useAuth();
  const navigate = useNavigate();
  const [lines, setLines] = useState<Line[] | null>(null);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  useEffect(() => {
    if (!user) return;
    let live = true;
    const done = (r: Line[]) => { if (live) setLines(r); };
    const fail = (e: unknown) => { if (live) { setLines([]); setError(e instanceof Error ? e.message : "بارگذاری انجام نشد."); } };
    if (isHead) {
      projectsService.list<ProjectRow>(accessToken)
        .then((rows) => done(rows.filter((p) => p.status !== "cancelled").map((p) => ({ project: p, role: p.team?.find((t) => t.userId === user.id)?.role === "lead_assessor" ? "سرارزیاب" : p.team?.some((t) => t.userId === user.id) ? "ارزیاب" : "" }))))
        .catch(fail);
    } else {
      directoryService.profile<{ tasks: Line[]; history: Line[] }>(accessToken, user.id)
        .then((p) => done([...p.tasks, ...p.history].filter((x) => x.project.status !== "cancelled")))
        .catch(fail);
    }
    return () => { live = false; };
  }, [user, accessToken, isHead]);
  const shown = (lines ?? []).filter((l) => filter === "all" || (filter === "done") === (l.project.status === "completed"));

  return (
    <div className="page-stack">
      <PageHeading title="ارزیابی" subtitle={isHead ? "همهٔ پروژه‌های ارزیابی؛ تکمیل‌شده و تکمیل‌نشده" : "ارزیابی اظهارنامهٔ پروژه‌هایی که در آن‌ها به‌عنوان ارزیاب یا سرارزیاب وظیفه دارید"} />
      <Segmented value={filter} onChange={(v) => setFilter(v as Filter)} aria-label="فیلتر پروژه‌ها" options={[{ value: "all", label: "همه" }, { value: "running", label: "تکمیل‌نشده" }, { value: "done", label: "تکمیل‌شده" }]} />
      {error && <Alert type="error" showIcon message={error} />}
      {!lines && <div className="data-state"><Spin size="large" /></div>}
      {lines && shown.length === 0 && !error && <Empty description={isHead || lines.length ? "پروژه‌ای با این فیلتر یافت نشد." : "در حال حاضر پروژه‌ای به شما محول نشده است."} />}
      <div className="eval-cards">
        {shown.map((l) => {
          const mine = l.role !== "";
          const id = user && mine ? linkedEvaluation(l.project.id, user.id) : null;
          const ev = id ? getEvaluation(id) : null;
          const pct = ev ? Math.round(evaluationCompletion(ev)) : 0;
          return (
            <Card key={l.project.id} size="small" className="eval-card" title={l.project.title} extra={<Space size={4}>{mine && <Tag color={l.role === "سرارزیاب" ? "purple" : "blue"}>{l.role}</Tag>}{l.project.status === "completed" && <Tag color="green">تکمیل‌شده</Tag>}</Space>}>
              <Space direction="vertical" size={4} style={{ width: "100%" }}>
                <Typography.Text type="secondary">{l.project.organizationName} · {l.project.code} · {STATUS_FA[l.project.status] ?? l.project.status}</Typography.Text>
                {mine && <Progress size="small" percent={pct} format={() => (ev ? `${toFa(pct)}٪ تکمیل` : "شروع نشده")} />}
                <Space wrap>
                  {mine && <Button type="primary" icon={<FormOutlined />} onClick={() => navigate(`/assess/${l.project.id}`)}>{ev ? "ادامهٔ ارزیابی" : "ورود به ارزیابی"}</Button>}
                  {isHead && <Button icon={<EyeOutlined />} onClick={() => navigate(`/projects/${l.project.id}`)}>مشاهدهٔ پروژه</Button>}
                </Space>
              </Space>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
