/** Short e-mail invitation sent with a new sign-in password, in both the Center and the Club. */

export type InvitationPortal = "center" | "club";

const PORTAL_NAME: Record<InvitationPortal, string> = { center: "مرکز تعالی سازمانی", club: "باشگاه تعالی سازمان‌ها" };

/** Address of the app itself (the «نجات» link), including the deployment's base path. */
export function appLink(origin: string = typeof window === "undefined" ? "" : window.location.origin, base: string = import.meta.env.BASE_URL || "/"): string {
  try { return new URL(base, origin || "http://localhost").href; } catch { return origin + base; }
}

export interface InvitationInput { name: string; code: string; portal: InvitationPortal; roleLabel?: string; link?: string }

/** Subject and plain-text body of the invitation: who invites, where to sign in (link) and the password. */
export function invitationEmail({ name, code, portal, roleLabel, link }: InvitationInput): { subject: string; body: string } {
  const url = link ?? appLink();
  const lines = [
    `${name} عزیز، سلام`,
    `شما به ${PORTAL_NAME[portal]} در نرم‌افزار جامع ارزیابی تعالی (نجات) دعوت شده‌اید${roleLabel ? ` (${roleLabel})` : ""}.`,
    "",
    `لینک ورود: ${url}`,
    "در صفحهٔ ورود، نام خود را انتخاب و رمز زیر را وارد کنید.",
    `رمز ورود: ${code}`,
    "",
    "با احترام",
  ];
  return { subject: `دعوت به ${PORTAL_NAME[portal]} | نجات`, body: lines.join("\n") };
}

/** mailto: address that opens the user's mail program with the invitation filled in. */
export function invitationMailto(email: string, input: InvitationInput): string {
  const { subject, body } = invitationEmail(input);
  return `mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}
