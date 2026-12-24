import type { ReactNode } from "react";

/** One Persian illuminated (tazhib) frame per weekday, Saturday first: day-0 = شنبه … day-6 = جمعه. */
export const LOGIN_THEME_NAMES = ["شنبه — تهران و تذهیب", "یکشنبه — طاق اصفهان", "دوشنبه — گل و فیروزه", "سه‌شنبه — طاق لاجورد", "چهارشنبه — سیمرغ", "پنجشنبه — کوه و مسجد", "جمعه — گل زرین"] as const;

/** Index of today's theme (0 = Saturday). JavaScript counts Sunday as 0, so shift by one. */
export function loginThemeIndex(date: Date = new Date()): number {
  return (date.getDay() + 1) % 7;
}

/** Page for the two sign-in screens: today's decorative frame as a banner, with the form card overlapping its lower edge. */
export default function ThemedLogin({ children, date }: { children: ReactNode; date?: Date }) {
  const src = `${import.meta.env.BASE_URL}login-themes/day-${loginThemeIndex(date)}.jpg`;
  return (
    <main className="login-stage">
      <div className="login-frame">
        <div className="login-banner" aria-hidden="true" style={{ backgroundImage: `url("${src}")` }} />
        <div className="login-body">{children}</div>
      </div>
    </main>
  );
}
