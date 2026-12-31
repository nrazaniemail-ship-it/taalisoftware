import { EXCELLENCE_PATH } from "./excellenceRules";

/** The project's 10 pre-defined steps (the 9 of «مسیر تعالی» + «اسناد و آرشیو») (see «مسیر تعالی»). Steps 2–7 are marked by the head / lead assessor and may run in parallel; step 1, 8 (result) and 9 (ارزشیابی ۳۶۰ درجه) are automatic. */
export type StepState = "wait" | "process" | "finish";
export const STEP_STATE_LABEL: Record<StepState, string> = { wait: "شروع نشده", process: "در حال انجام", finish: "انجام شد" };
export const STEP_TITLES: readonly string[] = EXCELLENCE_PATH;
/** A Center project has one more step than the excellence path: the tenth, «اسناد و آرشیو» (generate, approve and save the project's document). */
export const ARCHIVE_TITLE = "اسناد و آرشیو";
export const PROJECT_STEP_TITLES: readonly string[] = [...EXCELLENCE_PATH, ARCHIVE_TITLE];
/** The three parts of the tenth step, in order. */
export const ARCHIVE_PARTS: readonly string[] = ["تولید سند ارزیابی", "ارزیابی و تأیید سند", "ذخیره سند"];
/** Zero-based indexes a person may mark by hand (everything between «دریافت اظهارنامه» and «تعیین نتیجه نهایی»). */
export const MANUAL_STEPS: readonly number[] = [1, 2, 3, 4, 5, 6];
/** Zero-based indexes of the automatic steps. */
export const RESULT_STEP = 7;
export const EVAL_STEP = 8;
export const ARCHIVE_STEP = 9;
export const isStepState = (v: unknown): v is StepState => v === "wait" || v === "process" || v === "finish";

const OPEN = ["assessment_in_progress", "consensus", "completed"];

/** State of every step: the first and the result step come from the project's own status, the middle ones from the manual marks, the 360° evaluation from the filled forms (`evalState`). */
export function stepStates(status: string, marks?: Record<string, StepState>, evalState: StepState = "wait", archiveState: StepState = "wait"): StepState[] {
  const open = OPEN.includes(status);
  return PROJECT_STEP_TITLES.map((_, i) => {
    if (i === EVAL_STEP) return open ? evalState : "wait";
    if (i === ARCHIVE_STEP) return open ? archiveState : "wait";
    if (status === "completed") return "finish";
    if (i === 0) return open ? "finish" : status === "submitted" ? "process" : "wait";
    if (i === RESULT_STEP) return "wait";
    const m = marks?.[String(i)];
    if (isStepState(m) && open) return m;
    return i === 1 && open ? "process" : "wait";
  });
}
/** Progress of one step, 0–100, from its state and (when known) the real count of finished items. */
export function stepPercent(state: StepState, done?: number, total?: number): number {
  if (state === "finish") return 100;
  if (total && total > 0 && done !== undefined) return Math.min(99, Math.round((done / total) * 100));
  return state === "process" ? 50 : 0;
}
/** Share of finished steps, 0–100. */
export const progressOf = (states: StepState[]): number => Math.round((states.filter((s) => s === "finish").length / (states.length || 1)) * 100);
