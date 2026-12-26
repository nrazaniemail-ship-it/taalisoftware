import { CLUB_DEFAULT, CLUB_LOCKED, CLUB_SECTIONS, canOpen, mergeMatrix, type AccessMatrix } from "./accessMatrix";
import { readP, setP } from "./legacySettings";
import { hasHead, type Person } from "./legacyPeople";

/** The Club's access table lives with the other settings (so backups carry it). */
export const clubMatrix = (): AccessMatrix => mergeMatrix((readP() as { acc?: unknown }).acc, CLUB_DEFAULT, CLUB_SECTIONS, CLUB_LOCKED);
export const saveClubMatrix = (m: AccessMatrix): void => setP("acc", mergeMatrix(m, CLUB_DEFAULT, CLUB_SECTIONS, CLUB_LOCKED));
/** Before any head exists (first run) everything is open. */
export const clubAllowed = (me: Person | null, section: string): boolean => (!hasHead() ? true : !!me && canOpen(clubMatrix(), [me.r], section));
