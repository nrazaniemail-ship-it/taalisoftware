import { useEffect } from "react";
import { Tabs } from "antd";
import PageHeading from "../components/PageHeading";
import Evz from "./org/Evz";
import { Evaluators } from "./org/Dashboard";
import { setCenterMode } from "../modules/declarations";
import { EvaluationCards } from "../components/evaluation/AssessorEvaluation";
import { useCenter } from "../components/layout/CenterContext";

/** «ارزشیابی» in the Center. The head sees the 360° layer, the lead-assessor report and every lead's cards; a lead assessor sees only the cards of the projects he or she leads. */
export default function CenterEvaluation() {
  const { isHead, user } = useCenter();
  useEffect(() => {
    if (!isHead) return;
    setCenterMode(true);
    return () => setCenterMode(false);
  }, [isHead]);
  if (!isHead) {
    return (
      <div className="page-stack">
        <PageHeading title="ارزشیابی" subtitle="ارزشیابی ارزیابان پروژه‌هایی که سرارزیاب آن‌ها هستید" />
        {user && <EvaluationCards personId={user.id} head={false} />}
      </div>
    );
  }
  return (
    <div className="page-stack">
      <PageHeading title="ارزشیابی" subtitle="ارزشیابی و عملکرد ارزیابان" />
      <Tabs
        destroyInactiveTabPane
        items={[
          { key: "evz", label: "ارزشیابی", children: <Evz embedded /> },
          { key: "evperf", label: "عملکرد ارزیابان", children: <Evaluators /> },
          { key: "cards", label: "کارت‌های سرارزیابان", children: user ? <EvaluationCards personId={user.id} head /> : null },
        ]}
      />
    </div>
  );
}
