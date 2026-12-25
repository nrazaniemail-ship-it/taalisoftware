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
/** The fixed background chosen for the sign-in pages (square). The seven weekday frames stay in /login-themes for later use. */
export const LOGIN_MAIN_IMAGE = "login-themes/main.jpg";
export const LOGIN_MAIN_RATIO = 1;

export default function ThemedLogin({ children }: { children: ReactNode; date?: Date }) {
  const src = `${import.meta.env.BASE_URL}${LOGIN_MAIN_IMAGE}`;
  const style = { "--ar": LOGIN_MAIN_RATIO, backgroundImage: `url("${src}")` } as CSSProperties;
  return (
    <main className="login-stage">
      <div className="login-frame" style={style}>{children}</div>
    </main>
  );
}
