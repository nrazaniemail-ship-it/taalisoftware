import { useEffect, useState } from "react";
import { Alert, Card, Progress, Select, Space, Typography } from "antd";
import { useAuth } from "../auth/AuthProvider";
import PageHeading from "../components/PageHeading";
import { STEP_TITLES, type StepState } from "../lib/projectSteps";
import { StepsStairs } from "../components/common/StepsStairs";
import { projectsService } from "../modules/projects";

const { Text } = Typography;
interface ProjectRow { id: string; title: string; status: string; steps?: StepState[]; progress?: number }
/** The assessment process run by the Center as a staircase of the 9 steps; a click on a step opens its guide. Pick a project to colour the steps by its progress. Used inside «ضوابط ارزیابی ← مسیر تعالی». */
export function ExcellencePathPanel() {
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
      {error && <Alert type="error" showIcon message={error} />}
      <Card className="content-card" title="فرآیند ارزیابی — The Assessment Process"
        extra={<Select allowClear showSearch optionFilterProp="label" style={{ minWidth: 240 }} placeholder="نمایش وضعیت یک پروژه" value={projectId} onChange={setProjectId} options={projects.map((p) => ({ value: p.id, label: p.title }))} aria-label="پروژه" />}>
        {project && <Space direction="vertical" style={{ width: "100%", marginBottom: 12 }}>
          <Text type="secondary">{(project.steps ?? []).filter((x) => x === "finish").length.toLocaleString("fa-IR")} از {total.toLocaleString("fa-IR")} گام انجام شده است.</Text>
          <Progress percent={project.progress ?? 0} format={(v) => `${(v ?? 0).toLocaleString("fa-IR")}٪`} />
        </Space>}
        <StepsStairs steps={project?.steps} withProject={!!project} audience="center" />
      </Card>
    </div>
  );
}

/** Stand-alone page version (kept for the old «مسیر تعالی شما» address). */
export default function ExcellencePath() {
  return (
    <div className="page-stack">
      <PageHeading title="مسیر تعالی شما" subtitle="فرآیند ارزیابی سازمان‌ها توسط مرکز تعالی، گام‌به‌گام" />
      <ExcellencePathPanel />
    </div>
  );
}
