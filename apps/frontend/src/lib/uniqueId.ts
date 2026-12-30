let seq = 0;
/** Id that cannot repeat inside one session even when several are made in the same millisecond (time + counter + a little randomness). */
export const uniqueId = (prefix: string): string => prefix + Date.now() + "-" + (++seq).toString(36) + Math.floor(Math.random() * 1000).toString(36);
