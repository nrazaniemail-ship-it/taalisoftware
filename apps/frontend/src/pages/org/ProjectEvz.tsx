import { useState } from "react";
import { Alert, Button, Tabs } from "antd";
import { ArrowRightOutlined } from "@ant-design/icons";
import { useNavigate, useParams } from "react-router";
import LockedPart from "../../components/evaluation/LockedPart";
import PageHeading from "../../components/PageHeading";
import { ClubEvalLog, ClubPeerForm, ClubResults, ClubSurveyForm } from "../../components/evaluation/ClubProjectEv";
import * as E from "../../modules/evaluations";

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
    ...(member ? [{ key: "peer", label: lead ? "ارزشیابی ارزیابان (سرارزیاب)" : "ارزشیابی همکاران (فرم ۱)", children: closed ? shut : <LockedPart done={E.peerState(project, me) === "done"}><ClubPeerForm project={project} me={me} onChange={re} /></LockedPart> }] : []),
    ...(member ? [{ key: "survey", label: "نظرسنجی جایزه (فرم ۲)", children: closed ? shut : <LockedPart done={E.surveyState(project.id, me) === "done"}><ClubSurveyForm project={project} me={me} onChange={re} /></LockedPart> }] : []),
    ...(head ? [{ key: "results", label: "نتایج کلی", children: <ClubResults project={project} /> }] : []),
    { key: "log", label: "سوابق", children: <ClubEvalLog pid={project.id} /> },
  ];
  return (
    <div className="page-stack">
      <PageHeading title={`ارزشیابی — ${project.name}`} subtitle={`${project.code} · ${project.date}`} extra={back} />
      <Tabs destroyInactiveTabPane items={items} />
    </div>
  );
}
