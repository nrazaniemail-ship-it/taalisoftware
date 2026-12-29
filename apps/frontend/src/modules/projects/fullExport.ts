import { projectsService } from "./service";
import { submissionsService } from "../submissions";
import type { ProjectBundle } from "../../lib/report/reports/centerProjectFull";

type Rec = ProjectBundle["project"];
interface DocRow { id: string; kind: string; title: string; status: string; submittedAt: string; submittedByName: string; reviewNote: string | null }
interface Rep { fullName: string; role: string; received: boolean; sentAt: string | null; summary: ProjectBundle["reports"][number]["summary"] }
const soft = async <T>(f: () => Promise<T>): Promise<T | null> => { try { return await f(); } catch { return null; } };

/** Loads everything a project card holds (parts the person may not read are left out, not failed). */
export async function loadProjectBundle(token: string | null, id: string, actorId: string | undefined, statusLabel: string): Promise<ProjectBundle> {
  const project = await projectsService.get<Rec>(token, id);
  const [docs, reports, eval360, log] = await Promise.all([
    soft(() => submissionsService.list<DocRow>(token, { projectId: id })), soft(() => projectsService.assessorReports<Rep>(token, id)),
    actorId ? soft(() => projectsService.eval360<NonNullable<ProjectBundle["eval360"]> & { isLead?: boolean; isHead?: boolean }>(token, id, actorId)) : Promise.resolve(null),
    soft(() => projectsService.eval360Log<{ at: string; fullName: string; text: string }>(token, id)),
  ]);
  // the lead assessor's evaluation of the assessors is for the lead and the head only
  const assessorEval = eval360 && (eval360.isLead || eval360.isHead) ? await soft(() => projectsService.assessorEval<ProjectBundle["assessorEval"] & object>(token, id)) : null;
  const withContent = await Promise.all((docs ?? []).map(async (d) => ({ ...d, payload: (await soft(() => submissionsService.get<{ payload: unknown }>(token, d.id)))?.payload ?? null })));
  return { project, statusLabel, docs: withContent, reports: (reports ?? []).map((r) => ({ fullName: r.fullName, role: r.role, received: r.received, sentAt: r.sentAt, summary: r.summary })), assessorEval: assessorEval ?? null, eval360: eval360 ?? null, log: log ?? [] };
}
