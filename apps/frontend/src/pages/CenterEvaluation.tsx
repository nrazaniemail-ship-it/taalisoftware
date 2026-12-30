import { Tabs } from "antd";
import PageHeading from "../components/PageHeading";
import Eval360Cards from "../components/evaluation/Eval360Cards";
import { useCenter } from "../components/layout/CenterContext";

/** «ارزشیابی» in the Center: only the evaluation-project cards. The head sees every project's card; a lead assessor sees only the cards of the projects he or she leads. */
export default function CenterEvaluation() {
  const { isHead, user } = useCenter();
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
      <PageHeading title="ارزشیابی" subtitle="کارت ارزشیابی پروژه‌ها" />
      <Tabs
        destroyInactiveTabPane
        items={[
          { key: "cards", label: "پروژه‌های ارزشیابی", children: user ? <Eval360Cards personId={user.id} head /> : null },
        ]}
      />
    </div>
  );
}
