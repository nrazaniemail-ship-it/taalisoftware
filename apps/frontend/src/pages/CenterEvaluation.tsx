import { Tabs } from "antd";
import LegacyFrame from "../portal/LegacyFrame";

/** «ارزشیابی» in the Center: the same evaluation layer as the organization portal, plus the lead-assessor performance report. */
export default function CenterEvaluation() {
  return (
    <Tabs
      destroyInactiveTabPane
      items={[
        { key: "evz", label: "ارزشیابی", children: <LegacyFrame center section="evz" title="ارزشیابی" /> },
        { key: "evperf", label: "عملکرد ارزیابان", children: <LegacyFrame center section="evperf" title="عملکرد ارزیابان" /> },
      ]}
    />
  );
}
