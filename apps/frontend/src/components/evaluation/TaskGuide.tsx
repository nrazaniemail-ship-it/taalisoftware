import { useEffect, useState } from "react";
import { Alert, Button, Card, Space, Typography } from "antd";
import { CheckCircleFilled, CompassOutlined } from "@ant-design/icons";
import { useLocation, useNavigate } from "react-router";
import { useAuth } from "../../auth/AuthProvider";
import { useCenter } from "../layout/CenterContext";
import { projectsService } from "../../modules/projects";
import { toFa } from "../../modules/declarations";
import { evaluationCompletion, getEvaluation } from "../../modules/evaluations";
import { linkedEvaluation } from "../../lib/centerEvalLink";
import { GUIDE_TASK_TOTAL, buildGuideTasks, type GuideCard, type GuideReport, type GuideTask } from "../../lib/taskGuide";

const { Text, Title } = Typography;
const GREEN = { background: "#52c41a", borderColor: "#52c41a", color: "#fff" } as const;

/** «هدایتگر» (shown on the landing pages «/» and «/assess»): greets an assessor / lead assessor and lists, project by project, the tasks given to him or her as buttons that open the right place; a button turns green when its task is done. */
export default function TaskGuide() {
  const { accessToken } = useAuth();
  const { user } = useCenter();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const landing = pathname === "/" || pathname === "/assess";
  const roles = user?.roles ?? [];
  const isHead = roles.includes("center_head");
  const applies = landing && !!user && !isHead && (roles.includes("assessor") || roles.includes("lead_assessor"));
  const [tasks, setTasks] = useState<GuideTask[] | null>(null);
  useEffect(() => {
    if (!applies || !user) return;
    let live = true;
    (async () => {
      try {
        const cards = (await projectsService.eval360Cards<GuideCard>(accessToken, user.id)).filter((c) => c.kind !== "evaluation" && c.status !== "cancelled");
        const reports: Record<string, GuideReport | undefined> = {};
        await Promise.all(cards.map(async (c) => { reports[c.projectId] = (await projectsService.assessorReports<GuideReport & { userId: string }>(accessToken, c.projectId).catch(() => [])).find((r) => r.userId === user.id); }));
        const completion: Record<string, number> = {};
        for (const c of cards) { const id = linkedEvaluation(c.projectId, user.id); const ev = id ? getEvaluation(id) : null; completion[c.projectId] = ev ? Math.round(evaluationCompletion(ev)) : 0; }
        if (live) setTasks(buildGuideTasks(cards, reports, completion));
      } catch { if (live) setTasks([]); }
    })();
    return () => { live = false; };
  }, [applies, user, accessToken, pathname]);
  if (!applies || !tasks) return null;
  const done = tasks.filter((t) => t.done).length;
  const projects = [...new Set(tasks.map((t) => t.projectId))];
  return (
    <Card className="content-card" style={{ marginBottom: 16 }} aria-label="هدایتگر وظایف">
      <Space direction="vertical" size={10} style={{ width: "100%" }}>
        <Title level={4} style={{ margin: 0 }}><CompassOutlined /> {user?.fullName}، خوش آمدید</Title>
        {tasks.length === 0 ? <Text type="secondary">در حال حاضر وظیفه‌ای از پروژه‌ها به شما سپرده نشده است.</Text> : (
          <>
            <Text type="secondary">{toFa(done)} از {toFa(tasks.length)} وظیفهٔ شما انجام شده است؛ برای انجام هر وظیفه روی دکمهٔ آن بزنید. دکمهٔ انجام‌شده سبز می‌شود.</Text>
            {projects.map((pid) => {
              const mine = tasks.filter((t) => t.projectId === pid);
              return (
                <div key={pid}>
                  <Text strong>{mine[0]!.projectTitle}</Text> <Text type="secondary">— نقش شما: {mine[0]!.roleLabel}</Text>
                  <div style={{ marginTop: 6 }}><Space wrap>{mine.map((t) => (
                    <Button key={t.key} icon={t.done ? <CheckCircleFilled /> : undefined} style={t.done ? GREEN : undefined} onClick={() => navigate(t.to)}>{t.label}</Button>
                  ))}</Space></div>
                </div>
              );
            })}
            {done === tasks.length && <Alert type="success" showIcon message={`همهٔ وظایف شما (${toFa(GUIDE_TASK_TOTAL(tasks))} وظیفه) به‌طور کامل انجام شد. از همکاری و زحمات شما سپاسگزاریم.`} />}
          </>
        )}
      </Space>
    </Card>
  );
}
