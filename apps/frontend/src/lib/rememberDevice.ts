/**
 * «ورود خودکار»: after a successful sign-in the person may ask to be remembered on this device. The password is NEVER stored:
 * the device keeps a random token, and the other side keeps only a hash of it. The token stops working when the person signs out,
 * changes the password, or forgets the device.
 */
export type RememberEnv = "center" | "club";
export interface Remembered { personId: string; token: string }
const KEY = (env: RememberEnv) => `nejat.remember.${env}`;

export function newDeviceToken(): string {
  const a = new Uint8Array(24);
  try { crypto.getRandomValues(a); } catch { for (let i = 0; i < a.length; i++) a[i] = Math.floor(Math.random() * 256); }
  return Array.from(a, (b) => b.toString(16).padStart(2, "0")).join("");
}
export function getRemembered(env: RememberEnv): Remembered | null {
  try {
    const v = JSON.parse(localStorage.getItem(KEY(env)) || "null") as Remembered | null;
    return v && typeof v.personId === "string" && typeof v.token === "string" ? v : null;
  } catch { return null; }
}
export function saveRemembered(env: RememberEnv, r: Remembered): void { try { localStorage.setItem(KEY(env), JSON.stringify(r)); } catch { /* storage unavailable */ } }
export function forgetRemembered(env: RememberEnv): void { try { localStorage.removeItem(KEY(env)); } catch { /* ignore */ } }
