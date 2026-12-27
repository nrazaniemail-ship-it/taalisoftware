import { useEffect, useMemo, useState } from "react";
import { Alert, Button, Space, message } from "antd";
import { useNavigate, useParams } from "react-router";
import { ArrowRightOutlined } from "@ant-design/icons";
import Evaluation from "./org/Evaluation";
import { setEvalContext, setEvalSlots } from "./org/evalBase";
import { setCenterMode } from "../modules/declarations";
import { ensureCenterEvaluation } from "../lib/centerEvalLink";
import { awardText, evaluationCompletion, evaluationScore, getEvaluation } from "../modules/evaluations";
import { evaluationReport } from "../lib/report/reports/evaluation";
import { useCenter } from "../components/layout/CenterContext";
import DeclarationPanel from "../components/evaluation/DeclarationPanel";
import { useAuth } from "../auth/AuthProvider";
import { projectsService } from "../modules/projects";
import { directoryService } from "../modules/directory";

interface Line { project: { id: string; title: string } }
interface ReportRow { userId: string; sentAt: string | null }

/** «ارزیابی» of one project for an assessor / lead assessor: the same evaluation screens as the Club, with the declaration file on top and «ارسال گزارش بازخورد» as the last step. */
export default function MyEvaluation() {
  const { projectId = "" } = useParams();
  const navigate = useNavigate();
  const { user } = useCenter();
  const { accessToken } = useAuth();
  const [title, setTitle] = useState<string | null>(null);
  const [sentAt, setSentAt] = useState<string | null | undefined>(undefined);
  const [denied, setDenied] = useState(false);

  useEffect(() => {
    if (!user) return;
    let live = true;
    directoryService.profile<{ person: { userId: string }; tasks: Line[]; history: Line[] }>(accessToken, user.id).then(async (p) => {
      const line = [...p.tasks, ...p.history].find((x) => x.project.id === projectId);
      if (!live) return;
      if (!line) { setDenied(true); return; }
      const rows = await projectsService.assessorReports<ReportRow>(accessToken, projectId);
      if (!live) return;
      setTitle(line.project.title); setSentAt(rows.find((r) => r.userId === p.person.userId)?.sentAt ?? null);
    }).catch(() => { if (live) setDenied(true); });
    return () => { live = false; };
  }, [user, accessToken, projectId]);

  const evalId = useMemo(() => (title && user ? ensureCenterEvaluation(projectId, user.id, title, user.fullName) : null), [title, user, projectId]);
  const slots = useMemo(() => ({
    declaration: <DeclarationPanel projectId={projectId} />,
    send: sentAt === undefined ? undefined : {
      sentAt,
      onSend: async (id: string) => {
        const ev = getEvaluation(id); const doc = evaluationReport(id);
        if (!user || !ev || !doc) { void message.error("گزارش ساخته نشد؛ ابتدا ارزیابی را شروع کنید."); throw new Error("no report"); }
        try {
          await projectsService.saveAssessorReport(accessToken, projectId, {
            actorId: user.id, doc,
            summary: { evalName: ev.name, level: ev.lvl, score: evaluationScore(ev), completion: evaluationCompletion(ev), award: ev.lvl === "m" ? awardText(ev) : "" },
          });
          void message.success("گزارش بازخورد شما در کارت پروژه ثبت شد.");
        } catch (e) { void message.error(e instanceof Error ? e.message : "ارسال انجام نشد."); throw e; }
      },
    },
  }), [projectId, sentAt, user, accessToken]);

  useEffect(() => {
    if (!evalId) return;
    setCenterMode(true);
    return () => { setCenterMode(false); setEvalContext(); };
  }, [evalId]);

  if (denied) return <Alert type="error" showIcon message="این پروژه جزو پروژه‌های شما نیست." />;
  if (!evalId || sentAt === undefined) return null;
  // the module-level context must be set before the screens render
  setEvalContext(`/assess/${projectId}`, evalId);
  setEvalSlots(slots);
  return (
    <Space direction="vertical" style={{ width: "100%" }}>
      <Button icon={<ArrowRightOutlined />} onClick={() => navigate("/assess")}>بازگشت به پروژه‌های ارزیابی من</Button>
      <Evaluation />
    </Space>
  );
}
