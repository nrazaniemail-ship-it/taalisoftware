/** Where the Club's evaluation screens live. The Club mounts them at /portal/legacy/eval; the Center mounts one project's copy under /my-eval/:projectId. */
const DEFAULT_BASE = "/portal/legacy/eval";
let base = DEFAULT_BASE;
let home: string | undefined;
export const evalBase = (): string => base;
/** Id of the single evaluation shown in the Center (no project list there), or undefined in the Club. */
export const evalHome = (): string | undefined => home;
export function setEvalContext(nextBase?: string, nextHome?: string): void { base = nextBase ?? DEFAULT_BASE; home = nextHome; }
