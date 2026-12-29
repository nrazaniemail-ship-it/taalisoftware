import { useCallback, useEffect, useState } from "react";
import { Alert, Button, Spin, Tabs } from "antd";
import { ArrowRightOutlined } from "@ant-design/icons";
import { useNavigate, useParams } from "react-router";
import PageHeading from "../components/PageHeading";
import { useCenter } from "../components/layout/CenterContext";
import { useAuth } from "../auth/AuthProvider";
import { projectsService } from "../modules/projects";
import LeadEvaluation from "./LeadEvaluation";
import LockedPart from "../components/evaluation/LockedPart";
import { EvalLogCard, Eval360ResultsView, PeerForm, SurveyForm } from "../components/evaluation/Eval360Forms";
import type { Eval360Detail } from "../components/evaluation/eval360Types";

/** The evaluation workspace of one project: tabs depend on the person's role in it (backend enforces who sees what). */
export default function ProjectEvaluation() {
  const { projectId = "" } = useParams();
  const navigate = useNavigate();
  const { user } = useCenter();
  const { accessToken } = useAuth();
  const [detail, setDetail] = useState<Eval360Detail | null>(null);
  const [error, setError] = useState("");
  const [tick, setTick] = useState(0);
  const load = useCallback(async () => {
    if (!user) return;
    try { setDetail(await projectsService.eval360<Eval360Detail>(accessToken, projectId, user.id)); setError(""); }
    catch (e) { setError(e instanceof Error ? e.message : "بارگذاری انجام نشد."); }
  }, [projectId, accessToken, user]);
  useEffect(() => { void load(); }, [load]);
  const saved = (d: Eval360Detail) => { setDetail(d); setTick((t) => t + 1); };

  if (error) return <div className="page-stack"><Alert type="error" showIcon message={error} /><Button onClick={() => navigate("/evaluation")}>بازگشت به کارت‌ها</Button></div>;
  if (!detail || !user) return <div className="data-state"><Spin /></div>;
  const closed = !detail.open;
  const items = [
    ...(detail.isLead ? [{ key: "lead", label: "ارزشیابی ارزیابان (سرارزیاب)", children: closed ? <Alert type="info" showIcon message="ارزشیابی پس از شروع ارزیابی میدانی باز می‌شود." /> : <LockedPart done={detail.parts.lead === "done"}><LeadEvaluation embedded projectId={projectId} /></LockedPart> }] : []),
    ...(detail.isMember && !detail.isLead ? [{ key: "peer", label: "ارزشیابی همکاران (فرم ۱)", children: closed ? <Alert type="info" showIcon message="ارزشیابی پس از شروع ارزیابی میدانی باز می‌شود." /> : <LockedPart done={detail.parts.peer === "done"}><PeerForm detail={detail} actorId={user.id} onSaved={saved} /></LockedPart> }] : []),
    ...(detail.isMember ? [{ key: "survey", label: "نظرسنجی جایزه (فرم ۲)", children: closed ? <Alert type="info" showIcon message="ارزشیابی پس از شروع ارزیابی میدانی باز می‌شود." /> : <LockedPart done={detail.parts.survey === "done"}><SurveyForm detail={detail} actorId={user.id} onSaved={saved} /></LockedPart> }] : []),
    ...(detail.results ? [{ key: "results", label: "نتایج کلی", children: <Eval360ResultsView results={detail.results} axes={detail.axes} questions={detail.questions as string[]} yesNo={detail.yesNo} /> }] : []),
    { key: "log", label: "سوابق", children: <EvalLogCard projectId={projectId} reload={tick} /> },
  ];
  return (
    <div className="page-stack">
      <PageHeading title={`ارزشیابی — ${detail.title}`} subtitle={`${detail.organizationName} · ${detail.code}`}
        extra={<Button icon={<ArrowRightOutlined />} onClick={() => navigate("/evaluation")}>بازگشت به کارت‌ها</Button>} />
      <Tabs destroyInactiveTabPane items={items} />
    </div>
  );
}
