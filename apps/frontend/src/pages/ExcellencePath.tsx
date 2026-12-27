import { useEffect, useState } from "react";
import { Alert, Card, Progress, Select, Space, Typography } from "antd";
import { useAuth } from "../auth/AuthProvider";
import PageHeading from "../components/PageHeading";
import { STEP_STATE_LABEL, STEP_TITLES, type StepState } from "../lib/projectSteps";
import { projectsService } from "../modules/projects";
import { COLORS } from "../design-system/tokens";

const { Text } = Typography;
interface ProjectRow { id: string; title: string; status: string; steps?: StepState[]; progress?: number }
const COLOR: Record<StepState | "plain", string> = { plain: COLORS.brand, wait: COLORS.brand, process: COLORS.warningStrong, finish: COLORS.success };

/** The bent orange arrow that links one step to the next one below it. */
const Arrow = () => (
  <svg viewBox="0 0 28 30" width="28" height="30" aria-hidden="true" style={{ flex: "none" }}>
    <path d="M4 0v18h12v-5l9 8-9 8v-5H0V0z" fill="#ed7d31" stroke="#1f2937" strokeWidth="0.6" />
  </svg>
);

/** «مسیر تعالی شما»: the assessment process run by the Center, step by step (staircase of the 8 steps). Pick a project to colour the steps by its progress. */
export default function ExcellencePath() {
  const { accessToken } = useAuth();
  const [projects, setProjects] = useState<ProjectRow[]>([]);
  const [projectId, setProjectId] = useState<string>();
  const [error, setError] = useState("");
  useEffect(() => {
    projectsService.list<ProjectRow>(accessToken).then((r) => setProjects(r.filter((p) => p.status !== "cancelled"))).catch((e: unknown) => setError(e instanceof Error ? e.message : "بارگذاری پروژه‌ها انجام نشد."));
  }, [accessToken]);
  const project = projects.find((p) => p.id === projectId);
  const total = STEP_TITLES.length;

  return (
    <div className="page-stack">
      <PageHeading title="مسیر تعالی شما" subtitle="فرآیند ارزیابی سازمان‌ها توسط مرکز تعالی، گام‌به‌گام" />
      {error && <Alert type="error" showIcon message={error} />}
      <Card className="content-card" title="فرآیند ارزیابی — The Assessment Process"
        extra={<Select allowClear showSearch optionFilterProp="label" style={{ minWidth: 240 }} placeholder="نمایش وضعیت یک پروژه" value={projectId} onChange={setProjectId} options={projects.map((p) => ({ value: p.id, label: p.title }))} aria-label="پروژه" />}>
        {project && <Space direction="vertical" style={{ width: "100%", marginBottom: 12 }}>
          <Text type="secondary">{(project.steps ?? []).filter((x) => x === "finish").length.toLocaleString("fa-IR")} از {total.toLocaleString("fa-IR")} گام انجام شده است.</Text>
          <Progress percent={project.progress ?? 0} format={(v) => `${(v ?? 0).toLocaleString("fa-IR")}٪`} />
        </Space>}
        <div className="path-stairs" dir="ltr">
          {STEP_TITLES.map((title, i) => {
            const st = project ? project.steps?.[i] ?? "wait" : undefined;
            return (
              <div key={title} className="path-row" style={{ marginInlineStart: `calc(var(--path-step, 34px) * ${i})` }}>
                {i > 0 && <Arrow />}
                <div className="path-box" dir="rtl" style={{ background: COLOR[st ?? "plain"] }}>
                  <span className="path-no">{(i + 1).toLocaleString("fa-IR")}</span>
                  <span>{title}{st && <small>{STEP_STATE_LABEL[st]}</small>}</span>
                </div>
              </div>
            );
          })}
        </div>
      </Card>
    </div>
  );
}
