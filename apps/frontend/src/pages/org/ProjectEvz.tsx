import { useEffect, useState } from "react";
import { Alert, Button, Select, Space, Tabs } from "antd";
import { ArrowRightOutlined } from "@ant-design/icons";
import { useNavigate, useParams } from "react-router";
import LockedPart from "../../components/evaluation/LockedPart";
import PageHeading from "../../components/PageHeading";
import { ClubEvalLog, ClubPeerForm, ClubResults, ClubSurveyForm } from "../../components/evaluation/ClubProjectEv";
import { evTitle } from "../../components/evaluation/evTitle";
import type { Person } from "../../lib/legacyPeople";
import * as E from "../../modules/evaluations";

/** The Club head fills one stage for a chosen team member; the log records «(به نام …)». */
function HeadPane({ kind, project, head, re }: { kind: "lead" | "peer" | "survey"; project: E.EvaluationProject; head: Person; re: () => void }) {
  const list = E.projectTeam(project).filter((x) => (kind === "lead" ? x.r === "h" : kind === "peer" ? x.r !== "h" : true));
  const [sel, setSel] = useState(list[0]?.id ?? "");
  const who = list.find((x) => x.id === sel) ?? null;
  useEffect(() => { E.setActingFor(head.n); return () => E.setActingFor(null); }, [head.n]);
  if (!list.length) return <Alert type="info" showIcon message="عضوی برای این مرحله در تیم نیست." />;
  return (
    <Space direction="vertical" size={12} style={{ width: "100%" }}>
      <Space wrap>ثبت و ویرایش به نام: <Select style={{ minWidth: 220 }} value={sel} onChange={setSel} options={list.map((x) => ({ value: x.id, label: x.n }))} aria-label="عضو تیم" /></Space>
      {who && (project.open === 0 ? <Alert type="info" showIcon message="این پروژه بسته است." /> : (
        <LockedPart key={`${kind}-${who.id}`} done={(kind === "survey" ? E.surveyState(project.id, who) : E.peerState(project, who)) === "done"}>
          {kind === "survey" ? <ClubSurveyForm project={project} me={who} onChange={re} /> : <ClubPeerForm project={project} me={who} onChange={re} />}
        </LockedPart>
      ))}
    </Space>
  );
}

/** ارزشیابی of one Club evaluation project: tabs depend on the person's role in the project. */
export default function ProjectEvz() {
  const { projectId = "" } = useParams();
  const navigate = useNavigate();
  const [, setT] = useState(0), re = () => setT((x) => x + 1);
  const me = E.currentMember(), project = E.getEvaluation(projectId);
  const back = <Button icon={<ArrowRightOutlined />} onClick={() => navigate("/portal/legacy/evz")}>بازگشت به کارت‌ها</Button>;
  if (!me || !project) return <div className="page-stack"><Alert type="error" showIcon message="این پروژه در دسترس شما نیست." />{back}</div>;
  const member = E.isProjectMember(project, me), lead = E.isProjectLead(project, me), head = E.canSeeProjectResults(me);
  if (!member && !head) return <div className="page-stack"><Alert type="error" showIcon message="این پروژه جزو پروژه‌های ارزشیابی شما نیست." />{back}</div>;
  const closed = project.open === 0;
  const shut = <Alert type="info" showIcon message="این پروژه بسته است." />;
  const items = [
    ...(head && !member ? [
      { key: "lead", label: "ارزشیابی ارزیابان (سرارزیاب)", children: <HeadPane kind="lead" project={project} head={me} re={re} /> },
      { key: "peer", label: "ارزشیابی همکاران (فرم ۱)", children: <HeadPane kind="peer" project={project} head={me} re={re} /> },
      { key: "survey", label: "نظرسنجی جایزه (فرم ۲)", children: <HeadPane kind="survey" project={project} head={me} re={re} /> },
    ] : []),
    ...(member ? [{ key: "peer", label: lead ? "ارزشیابی ارزیابان (سرارزیاب)" : "ارزشیابی همکاران (فرم ۱)", children: closed ? shut : <LockedPart done={E.peerState(project, me) === "done"}><ClubPeerForm project={project} me={me} onChange={re} /></LockedPart> }] : []),
    ...(member ? [{ key: "survey", label: "نظرسنجی جایزه (فرم ۲)", children: closed ? shut : <LockedPart done={E.surveyState(project.id, me) === "done"}><ClubSurveyForm project={project} me={me} onChange={re} /></LockedPart> }] : []),
    ...(head ? [{ key: "results", label: "نتایج کلی", children: <ClubResults project={project} /> }] : []),
    { key: "log", label: "سوابق", children: <ClubEvalLog pid={project.id} /> },
  ];
  return (
    <div className="page-stack">
      <PageHeading title={`ارزشیابی — ${evTitle(project.name)}`} subtitle={`${project.code} · ${project.date}`} extra={back} />
      <Tabs destroyInactiveTabPane items={items} />
    </div>
  );
}
