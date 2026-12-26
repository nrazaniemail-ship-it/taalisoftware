import { EXCELLENCE_PATH } from "./excellenceRules";

/** The project's 8 pre-defined steps (see «مسیر تعالی»). Steps 2–7 are marked by the head / lead assessor and may run in parallel. */
export type StepState = "wait" | "process" | "finish";
export const STEP_STATE_LABEL: Record<StepState, string> = { wait: "شروع نشده", process: "در حال انجام", finish: "انجام شد" };
export const STEP_TITLES: readonly string[] = EXCELLENCE_PATH;
/** Zero-based indexes a person may mark by hand (everything between «دریافت اظهارنامه» and «تعیین نتیجه نهایی»). */
export const MANUAL_STEPS: readonly number[] = [1, 2, 3, 4, 5, 6];
export const isStepState = (v: unknown): v is StepState => v === "wait" || v === "process" || v === "finish";

const OPEN = ["assessment_in_progress", "consensus", "completed"];

/** State of every step: the first and last come from the project's own status, the middle ones from the manual marks. */
export function stepStates(status: string, marks?: Record<string, StepState>): StepState[] {
  if (status === "completed") return STEP_TITLES.map(() => "finish");
  const open = OPEN.includes(status);
  return STEP_TITLES.map((_, i) => {
    if (i === 0) return open ? "finish" : status === "submitted" ? "process" : "wait";
    if (i === STEP_TITLES.length - 1) return "wait";
    const m = marks?.[String(i)];
    if (isStepState(m) && open) return m;
    return i === 1 && open ? "process" : "wait";
  });
}
/** Share of finished steps, 0–100. */
export const progressOf = (states: StepState[]): number => Math.round((states.filter((s) => s === "finish").length / (states.length || 1)) * 100);
