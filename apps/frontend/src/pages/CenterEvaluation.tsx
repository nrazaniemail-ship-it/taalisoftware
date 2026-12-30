import { useEffect } from "react";
import { Tabs } from "antd";
import PageHeading from "../components/PageHeading";
import Evz from "./org/Evz";
import { Evaluators } from "./org/Dashboard";
import { setCenterMode } from "../modules/declarations";
import Eval360Cards from "../components/evaluation/Eval360Cards";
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
        <PageHeading title="ارزشیابی" subtitle="ارزشیابی پروژه‌هایی که در تیم آن‌ها هستید" />
        {user && <Eval360Cards personId={user.id} head={false} />}
      </div>
    );
  }
  return (
    <div className="page-stack">
      <PageHeading title="ارزشیابی" subtitle="ارزشیابی و عملکرد ارزیابان" />
      <Tabs
        destroyInactiveTabPane
        items={[
          { key: "cards", label: "پروژه‌های ارزشیابی", children: user ? <Eval360Cards personId={user.id} head /> : null },
          { key: "evz", label: "ارزشیابی دوره‌ای ۳۶۰", children: <Evz embedded /> },
          { key: "evperf", label: "عملکرد ارزیابان", children: <Evaluators /> },
          
        ]}
      />
    </div>
  );
}
