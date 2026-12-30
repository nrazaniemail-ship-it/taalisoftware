import { STEP_STATE_LABEL, STEP_TITLES, type StepState } from "../../lib/projectSteps";
import { COLORS } from "../../design-system/tokens";

const COLOR: Record<StepState | "plain", string> = { plain: COLORS.brand, wait: COLORS.brand, process: COLORS.warningStrong, finish: COLORS.success };

/** The bent orange arrow that links one step to the next one below it. */
const Arrow = () => (
  <svg viewBox="0 0 28 30" width="28" height="30" aria-hidden="true" style={{ flex: "none" }}>
    <path d="M4 0v18h12v-5l9 8-9 8v-5H0V0z" fill="#ed7d31" stroke="#1f2937" strokeWidth="0.6" />
  </svg>
);

/** The staircase of the nine steps; with a project's step states the boxes are coloured by progress. */
export function StepsStairs({ steps, withProject = false }: { steps?: StepState[]; withProject?: boolean }) {
  return (
    <div className="path-stairs" dir="ltr">
      {STEP_TITLES.map((title, i) => {
        const st = withProject ? steps?.[i] ?? "wait" : undefined;
        return (
          <div key={title} className="path-row" style={{ marginInlineStart: `calc(var(--path-step, 34px) * ${i})` }}>
            {i > 0 && <Arrow />}
            <div className="path-box" dir="rtl" style={{ background: COLOR[st ?? "plain"] }}>
              <span className="path-no">{(i + 1).toLocaleString("fa-IR")}</span>
              <span>{title}{st && <small>{STEP_STATE_LABEL[st]}</small>}</span>
            </div>
          </div>
        );
      })}
    </div>
  );
}
