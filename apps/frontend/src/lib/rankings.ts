/**
 * «رتبه‌بندی ارزیابان»: per award cycle, assessors and lead assessors are ranked separately.
 * Order: first the award level of the project they worked on (زرین ← سیمین ← بلورین ← تقدیرنامه‌ها ← …),
 * then, inside one level, the score they earned in the evaluation (ارزشیابی) operation. Equal level and score share a rank.
 * Pure functions only (no storage, no React) so they are easy to test and reuse in the backend later.
 */
import { AWARD_ORDER, type AwardKey } from "./excellenceRules";

export type RankRole = "lead_assessor" | "assessor";
export interface RankEntry { userId: string; fullName: string; role: RankRole; projectId: string; projectTitle: string; organizationName: string; /** null = the project has no result yet */ award: AwardKey | null; /** mean overall score from the 360° evaluation, 0 when none */ score: number }
export interface RankedEntry extends RankEntry { /** null = not ranked yet (project without result) */ rank: number | null }

/** 0 = best level; null (no result yet) is worse than any level. */
export const tierOf = (k: AwardKey | null): number => (k === null ? AWARD_ORDER.length : AWARD_ORDER.indexOf(k));
const byQuality = (a: RankEntry, b: RankEntry) => tierOf(a.award) - tierOf(b.award) || b.score - a.score || a.fullName.localeCompare(b.fullName, "fa");

/** One entry per person and role: the best project of that person in the cycle. */
export function bestPerRole(entries: RankEntry[]): RankEntry[] {
  const best = new Map<string, RankEntry>();
  for (const e of entries) {
    const k = `${e.userId}|${e.role}`;
    const cur = best.get(k);
    if (!cur || byQuality(e, cur) < 0) best.set(k, e);
  }
  return [...best.values()];
}

/** Ranks one cycle. Rows come back ordered by quality (level, then score); ranks are per role with «competition» ties (1, 1, 3). */
export function rankCycle(entries: RankEntry[]): RankedEntry[] {
  const rows = bestPerRole(entries).sort(byQuality);
  const out: RankedEntry[] = [];
  for (const role of ["lead_assessor", "assessor"] as const) {
    const list = rows.filter((r) => r.role === role && r.award !== null);
    list.forEach((r, i) => {
      const prev = i ? list[i - 1]! : null;
      const same = prev && prev.award === r.award && prev.score === r.score;
      out.push({ ...r, rank: same ? out.find((x) => x.userId === prev!.userId && x.role === role)!.rank : i + 1 });
    });
  }
  const ranked = new Set(out.map((x) => `${x.userId}|${x.role}`));
  const pending = rows.filter((r) => !ranked.has(`${r.userId}|${r.role}`)).map((r) => ({ ...r, rank: null as number | null }));
  return [...out, ...pending].sort(byQuality);
}

export interface LatestRank { rank: number; year: number; role: RankRole }
/** Latest rank of each person: from the most recent cycle (by year) in which he or she has a rank. */
export function latestRanks(cycles: { year: number; rows: RankedEntry[] }[]): Record<string, LatestRank> {
  const out: Record<string, LatestRank> = {};
  for (const c of cycles.slice().sort((a, b) => b.year - a.year)) {
    const seen = new Set<string>();
    for (const r of c.rows) {
      if (r.rank === null || out[r.userId] || seen.has(r.userId + "|" + r.role)) continue;
      const mine = c.rows.filter((x) => x.userId === r.userId && x.rank !== null);
      const top = mine.reduce((a, b) => (b.rank! < a.rank! ? b : a));
      out[r.userId] = { rank: top.rank!, year: c.year, role: top.role };
      seen.add(r.userId + "|" + r.role);
    }
  }
  return out;
}

export interface Candidate { userId: string; /** latest rank (0 or undefined = no rank yet) */ rank?: number; organizationId?: string | null }
const rankKey = (c: Candidate) => (c.rank && c.rank > 0 ? c.rank : Number.POSITIVE_INFINITY);
const sortCands = (l: Candidate[]) => l.slice().sort((a, b) => (rankKey(a) === rankKey(b) ? a.userId.localeCompare(b.userId) : rankKey(a) < rankKey(b) ? -1 : 1));

/** Where in the ranked list the team should come from: 0 = the very top (organisation with the top award), 1 = the bottom. Unknown award → the middle. */
export const awardPosition = (k: AwardKey | null): number => (k === null ? 0.5 : Math.min(1, Math.max(0, tierOf(k) / (AWARD_ORDER.length - 1))));

function window(list: Candidate[], count: number, f: number): Candidate[] {
  const l = sortCands(list);
  if (l.length <= count) return l;
  const start = Math.round(f * (l.length - count));
  return l.slice(start, start + count);
}

/**
 * Suggests a lead assessor and three assessors for an organization from its award level in its latest cycle:
 * the higher the award, the higher-ranked the suggested people. People of the organization itself are never suggested.
 * The suggestion is optional: the Center head may change every pick.
 */
export function recommendTeam(args: { orgId: string; orgAward: AwardKey | null; leads: Candidate[]; assessors: Candidate[]; assessorCount?: number }): { leadId: string | null; assessorIds: string[] } {
  const f = awardPosition(args.orgAward);
  const free = (l: Candidate[]) => l.filter((c) => c.organizationId !== args.orgId);
  const lead = window(free(args.leads), 1, f)[0] ?? null;
  const assessors = window(free(args.assessors).filter((c) => c.userId !== lead?.userId), args.assessorCount ?? 3, f);
  return { leadId: lead?.userId ?? null, assessorIds: assessors.map((c) => c.userId) };
}
