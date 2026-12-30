import { useCallback, useEffect, useState } from "react";
import { Alert, Button, Select, Space, Spin, Tabs } from "antd";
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
import { evTitle } from "../components/evaluation/evTitle";

/** The head fills or edits one stage for a team member: pick the member, then the same form opens in his name (logged under the head's name). */
function MemberPane({ kind, head, projectId, actorId, token }: { kind: "lead" | "peer" | "survey"; head: Eval360Detail; projectId: string; actorId: string; token: string | null }) {
  const list = head.memberList.filter((m) => (kind === "lead" ? m.role === "lead_assessor" : kind === "peer" ? m.role === "assessor" : true));
  const [sel, setSel] = useState(list[0]?.personId ?? "");
  const [d, setD] = useState<Eval360Detail | null>(null);
  const [err, setErr] = useState("");
  useEffect(() => {
    if (!sel) return;
    let live = true;
    projectsService.eval360<Eval360Detail>(token, projectId, actorId, sel).then((x) => { if (live) { setD(x); setErr(""); } }).catch((e: unknown) => { if (live) setErr(e instanceof Error ? e.message : "بارگذاری انجام نشد."); });
    return () => { live = false; };
  }, [sel, projectId, actorId, token]);
  if (!list.length) return <Alert type="info" showIcon message="عضوی برای این مرحله در تیم نیست." />;
  const part = kind === "lead" ? d?.parts.lead : kind === "peer" ? d?.parts.peer : d?.parts.survey;
  return (
    <Space direction="vertical" size={12} style={{ width: "100%" }}>
      <Space wrap>ثبت و ویرایش به نام: <Select style={{ minWidth: 220 }} value={sel} onChange={setSel} options={list.map((m) => ({ value: m.personId, label: m.fullName }))} aria-label="عضو تیم" /></Space>
      {err && <Alert type="error" showIcon message={err} />}
      {d && !d.open ? <Alert type="info" showIcon message="ارزشیابی پس از شروع ارزیابی میدانی باز می‌شود." /> : d && (
        <LockedPart key={`${kind}-${sel}-${part ?? ""}`} done={part === "done"}>
          {kind === "lead" ? <LeadEvaluation embedded projectId={projectId} asId={sel} /> : kind === "peer" ? <PeerForm key={sel} detail={d} actorId={actorId} asId={sel} onSaved={setD} /> : <SurveyForm key={sel} detail={d} actorId={actorId} asId={sel} onSaved={setD} />}
        </LockedPart>
      )}
    </Space>
  );
}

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
  const headActs = detail.isHead && !detail.isMember;
  const items = [
    ...(headActs ? [
      { key: "lead", label: "ارزشیابی ارزیابان (سرارزیاب)", children: <MemberPane kind="lead" head={detail} projectId={projectId} actorId={user.id} token={accessToken} /> },
      { key: "peer", label: "ارزشیابی همکاران (فرم ۱)", children: <MemberPane kind="peer" head={detail} projectId={projectId} actorId={user.id} token={accessToken} /> },
      { key: "survey", label: "نظرسنجی جایزه (فرم ۲)", children: <MemberPane kind="survey" head={detail} projectId={projectId} actorId={user.id} token={accessToken} /> },
    ] : []),
    ...(detail.isLead ? [{ key: "lead", label: "ارزشیابی ارزیابان (سرارزیاب)", children: closed ? <Alert type="info" showIcon message="ارزشیابی پس از شروع ارزیابی میدانی باز می‌شود." /> : <LockedPart done={detail.parts.lead === "done"}><LeadEvaluation embedded projectId={projectId} /></LockedPart> }] : []),
    ...(detail.isMember && !detail.isLead ? [{ key: "peer", label: "ارزشیابی همکاران (فرم ۱)", children: closed ? <Alert type="info" showIcon message="ارزشیابی پس از شروع ارزیابی میدانی باز می‌شود." /> : <LockedPart done={detail.parts.peer === "done"}><PeerForm detail={detail} actorId={user.id} onSaved={saved} /></LockedPart> }] : []),
    ...(detail.isMember ? [{ key: "survey", label: "نظرسنجی جایزه (فرم ۲)", children: closed ? <Alert type="info" showIcon message="ارزشیابی پس از شروع ارزیابی میدانی باز می‌شود." /> : <LockedPart done={detail.parts.survey === "done"}><SurveyForm detail={detail} actorId={user.id} onSaved={saved} /></LockedPart> }] : []),
    ...(detail.results ? [{ key: "results", label: "نتایج کلی", children: <Eval360ResultsView results={detail.results} axes={detail.axes} questions={detail.questions as string[]} yesNo={detail.yesNo} /> }] : []),
    { key: "log", label: "سوابق", children: <EvalLogCard projectId={projectId} reload={tick} /> },
  ];
  return (
    <div className="page-stack">
      <PageHeading title={`ارزشیابی — ${evTitle(detail.title)}`} subtitle={`${detail.organizationName} · ${detail.code}`}
        extra={<Button icon={<ArrowRightOutlined />} onClick={() => navigate("/evaluation")}>بازگشت به کارت‌ها</Button>} />
      <Tabs destroyInactiveTabPane items={items} />
    </div>
  );
}
