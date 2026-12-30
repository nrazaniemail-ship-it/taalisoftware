import { Tabs } from "antd";
import PageHeading from "../../components/PageHeading";
import { ClubEvalCards } from "../../components/evaluation/ClubProjectEv";
import Evz from "./Evz";

/** «ارزشیابی میدانی» of the Club: one card per evaluation project; the period-based 360° layer stays as a second tab. */
export default function EvzHome() {
  return (
    <div className="page-stack">
      <PageHeading title="ارزشیابی میدانی" subtitle="ارزشیابی تیم ارزیابی هر پروژه و نظرسنجی دربارهٔ جایزه" />
      <Tabs destroyInactiveTabPane items={[
        { key: "cards", label: "پروژه‌های ارزشیابی", children: <ClubEvalCards /> },
        { key: "periods", label: "ارزشیابی دوره‌ای ۳۶۰", children: <Evz embedded /> },
      ]} />
    </div>
  );
}
