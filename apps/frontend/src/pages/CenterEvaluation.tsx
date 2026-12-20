import { Card, Tabs } from "antd";
import PageHeading from "../components/PageHeading";
import LegacyFrame from "../portal/LegacyFrame";

/** «ارزشیابی» in the Center: the same evaluation layer as the organization club, plus the lead-assessor performance report. */
export default function CenterEvaluation() {
  return (
    <div className="page-stack">
      <PageHeading title="ارزشیابی" subtitle="ارزشیابی و عملکرد ارزیابان" />
      <Card className="content-card">
        <Tabs
          destroyInactiveTabPane
          items={[
            { key: "evz", label: "ارزشیابی", children: <LegacyFrame center section="evz" title="ارزشیابی" /> },
            { key: "evperf", label: "عملکرد ارزیابان", children: <LegacyFrame center section="evperf" title="عملکرد ارزیابان" /> },
          ]}
        />
      </Card>
    </div>
  );
}
