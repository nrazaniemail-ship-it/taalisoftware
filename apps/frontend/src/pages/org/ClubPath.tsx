import PageHeading from "../../components/PageHeading";
import ExcellenceGuide from "../../components/common/ExcellenceGuide";
import { StepsStairs } from "../../components/common/StepsStairs";

/** «مسیر تعالی شما» in the Club: the nine steps of the assessment process and what each one means for the organization. */
export default function ClubPath() {
  return (
    <div className="page-stack">
      <PageHeading title="مسیر تعالی شما" subtitle="آشنایی با رویهٔ ارزیابی تعالی، گام‌به‌گام" />
      <StepsStairs />
      <ExcellenceGuide audience="club" />
    </div>
  );
}
