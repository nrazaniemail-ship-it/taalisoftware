import PageHeading from "../../components/PageHeading";
import { StepsStairs } from "../../components/common/StepsStairs";

/** «مسیر تعالی شما» in the Club: the staircase of the nine steps; a click on a step opens what it means for the organization. */
export default function ClubPath() {
  return (
    <div className="page-stack">
      <PageHeading title="مسیر تعالی شما" subtitle="آشنایی با رویهٔ ارزیابی تعالی، گام‌به‌گام؛ روی هر گام بزنید تا راهنمای آن را ببینید" />
      <StepsStairs audience="club" />
    </div>
  );
}
