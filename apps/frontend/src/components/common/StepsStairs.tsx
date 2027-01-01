import { useState, type ReactNode } from "react";
import { AuditOutlined, CheckCircleOutlined, EnvironmentOutlined, ExperimentOutlined, FileTextOutlined, ReadOutlined, RadarChartOutlined, TeamOutlined, TrophyOutlined } from "@ant-design/icons";
import { STEP_STATE_LABEL, STEP_TITLES, type StepState } from "../../lib/projectSteps";
import { COLORS } from "../../design-system/tokens";
import { STEP_GUIDE } from "./stepGuide";

const COLOR: Record<StepState | "plain", string> = { plain: COLORS.brand, wait: COLORS.brand, process: COLORS.warningStrong, finish: COLORS.success };
/** One icon per step, related to what the step is about (same order as the excellence path). */
export const STEP_ICONS: ReactNode[] = [
  <FileTextOutlined key="0" />, <ReadOutlined key="1" />, <TeamOutlined key="2" />, <EnvironmentOutlined key="3" />, <CheckCircleOutlined key="4" />,
  <ExperimentOutlined key="5" />, <AuditOutlined key="6" />, <TrophyOutlined key="7" />, <RadarChartOutlined key="8" />,
];

/** The bent orange arrow that links one step to the next one below it. */
const Arrow = () => (
  <svg viewBox="0 0 28 30" width="28" height="30" aria-hidden="true" style={{ flex: "none" }}>
    <path d="M4 0v18h12v-5l9 8-9 8v-5H0V0z" fill="#ed7d31" stroke="#1f2937" strokeWidth="0.6" />
  </svg>
);

/**
 * The staircase of the nine steps with the step-by-step guide merged in: each box has an icon behind its title and opens its own
 * guide (what happens, who does it, the organization's part, the output) when clicked. With a project's step states the boxes are coloured by progress.
 */
export function StepsStairs({ steps, withProject = false, audience = "center" }: { steps?: StepState[]; withProject?: boolean; audience?: "center" | "club" }) {
  const [open, setOpen] = useState<number | null>(null);
  return (
    <div className="path-stairs" dir="ltr">
      {STEP_TITLES.map((title, i) => {
        const st = withProject ? steps?.[i] ?? "wait" : undefined;
        const g = STEP_GUIDE[i]!;
        const shown = open === i;
        return (
          <div key={title}>
            <div className="path-row" style={{ marginInlineStart: `calc(var(--path-step, 34px) * ${i})` }}>
              {i > 0 && <Arrow />}
              <button type="button" className={`path-box${shown ? " is-open" : ""}`} dir="rtl" style={{ background: COLOR[st ?? "plain"] }} aria-expanded={shown} aria-controls={`path-guide-${i}`} onClick={() => setOpen(shown ? null : i)}>
                <span className="path-no">{(i + 1).toLocaleString("fa-IR")}</span>
                <span className="path-title">{title}{st && <small>{STEP_STATE_LABEL[st]}</small>}</span>
                <span className="path-icon" aria-hidden="true">{STEP_ICONS[i]}</span>
              </button>
            </div>
            {shown && (
              <div className="path-guide" id={`path-guide-${i}`} dir="rtl" role="region" aria-label={`راهنمای گام ${(i + 1).toLocaleString("fa-IR")}`} style={{ marginInlineStart: `calc(var(--path-step, 34px) * ${i} + 30px)` }}>
                <p className="path-guide-what">{g.what}</p>
                <p><b>چه کسی انجام می‌دهد:</b> {g.who}</p>
                <p><b>{audience === "club" ? "نقش سازمان شما:" : "نقش سازمان:"}</b> {g.org}</p>
                <p><b>خروجی گام:</b> {g.out}</p>
              </div>
            )}
          </div>
        );
      })}
      <div className="path-hint" dir="rtl">برای دیدن راهنمای هر گام، روی جعبهٔ آن بزنید.</div>
    </div>
  );
}
