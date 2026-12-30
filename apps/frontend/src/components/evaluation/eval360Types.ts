/** Shapes returned by the evaluation (ارزشیابی) endpoints of one project. Scores are 1–10. */
export interface Eval360Score { s: (number | null)[]; ov: number | null; sr: number | null; note: string }
export interface Eval360Parts { lead: PartState | null; peer: PartState | null; survey: PartState | null }
export type PartState = "none" | "draft" | "done";
export interface Eval360Card {
  projectId: string; kind: "project" | "evaluation"; code: string; title: string; organizationName: string; status: string; leadName: string;
  myRole: "head" | "lead_assessor" | "assessor"; open: boolean; parts: Eval360Parts;
  peerDone: number; surveyDone: number; members: number;
}
export interface Eval360Member { userId: string; fullName: string; role: "lead_assessor" | "assessor" }
export interface PeerFormData { sc: Record<string, Eval360Score>; cm: string[]; gen: string; eth: string; submitted: boolean; updatedAt: string }
export interface SurveyData { s: (number | null)[]; t11: string; y12: string; y13: string; y14: string; t15: string; nt: string; submitted: boolean; updatedAt: string }
export interface Eval360Results {
  rows: { fillerId: string; filler: string; fillerRole: string; targetId: string; target: string; s: (number | null)[]; avg: number; ov: number; sr: number; m2: number; o2: number }[];
  targets: { targetId: string; target: string; n: number; s: number[]; avg: number; ov: number; sr: number }[];
  surveys: { userId: string; fullName: string; role: string; s: (number | null)[]; m2: number; o2: number; t11: string; y12: string; y13: string; y14: string; t15: string; nt: string }[];
  surveyMean: number; surveyOverall: number;
}
export interface Eval360Detail extends Eval360Card {
  axes: { t: string; i: string[] }[]; questions: string[]; yesNo: [string, string][];
  team: Eval360Member[]; memberList: { personId: string; userId: string; fullName: string; role: "lead_assessor" | "assessor" }[]; targets: Eval360Member[]; isLead: boolean; isMember: boolean; isHead: boolean;
  peer: PeerFormData | null; survey: SurveyData | null; results: Eval360Results | null;
}
export interface EvalLogItem { at: string; userId: string; fullName: string; text: string }
