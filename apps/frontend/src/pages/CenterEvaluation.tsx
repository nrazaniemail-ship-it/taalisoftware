import { useEffect } from "react";
import { Tabs } from "antd";
import PageHeading from "../components/PageHeading";
import Evz from "./org/Evz";
import { Evaluators } from "./org/Dashboard";
import { setCenterMode } from "../lib/legacyDecl";

/** «ارزشیابی» in the Center: the 360° evaluation layer plus the lead-assessor performance report (acts as head evaluator). */
export default function CenterEvaluation() {
  setCenterMode(true);
  useEffect(() => () => setCenterMode(false), []);
  return (
    <div className="page-stack">
      <PageHeading title="ارزشیابی" subtitle="ارزشیابی و عملکرد ارزیابان" />
      <Tabs
        destroyInactiveTabPane
        items={[
          { key: "evz", label: "ارزشیابی", children: <Evz embedded /> },
          { key: "evperf", label: "عملکرد ارزیابان", children: <Evaluators /> },
        ]}
      />
    </div>
  );
}
