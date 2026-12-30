import type { CSSProperties, ReactNode } from "react";

/** One Persian illuminated (tazhib) frame per weekday, Saturday first: day-0 = شنبه … day-6 = جمعه. */
export const LOGIN_THEME_NAMES = ["شنبه — مسجد و کوه", "یکشنبه — تذهیب لاجوردی", "دوشنبه — شکوفهٔ فیروزه‌ای", "سه‌شنبه — محراب و پرنده", "چهارشنبه — تذهیب هندسی", "پنجشنبه — قاب گل کرم", "جمعه — آویزهای زینتی"] as const;

/** Width ÷ height of each frame image; the Saturday frame is portrait, the others are square. */
export const LOGIN_THEME_RATIOS = [2 / 3, 1, 1, 1, 1, 1, 1] as const;

/** Index of today's theme (0 = Saturday). JavaScript counts Sunday as 0, so shift by one. */
export function loginThemeIndex(date: Date = new Date()): number {
  return (date.getDay() + 1) % 7;
}

/** Page for the two sign-in screens: today's decorative frame as the page background, with the form in its open centre. */
export default function ThemedLogin({ children, date }: { children: ReactNode; date?: Date }) {
  const i = loginThemeIndex(date);
  const src = `${import.meta.env.BASE_URL}login-themes/day-${i}.jpg`;
  const style = { "--ar": LOGIN_THEME_RATIOS[i], backgroundImage: `url("${src}")` } as CSSProperties;
  return (
    <main className="login-stage" style={{ "--stage-bg": `url("${src}")` } as CSSProperties}>
      <div className="login-frame" style={style}>{children}</div>
    </main>
  );
}
