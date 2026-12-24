import { useEffect, useState, type ReactNode } from "react";
import { ConfigProvider, theme as antdTheme } from "antd";
import faIR from "antd/locale/fa_IR";
import { ensureGoogleFont } from "./legacyFonts";
import { FONT_SPECS, PALETTES, readP } from "./legacySettings";
import { familyOf, useUserFonts } from "./useUserFonts";

const DEFAULT_FAMILY = "Tahoma,Arial,sans-serif";

/** Applies «ظاهر و نمایش» (theme, palette, font, size) to the whole app. Re-reads on every settings change. */
export default function AppearanceProvider({ children }: { children: ReactNode }) {
  const [, bump] = useState(0);
  const { fonts } = useUserFonts();
  const [systemDark, setSystemDark] = useState(() => window.matchMedia?.("(prefers-color-scheme: dark)").matches ?? false);
  useEffect(() => {
    const on = () => bump((n) => n + 1);
    window.addEventListener("nejat-prefs", on);
    const mq = window.matchMedia?.("(prefers-color-scheme: dark)");
    const onMq = () => setSystemDark(!!mq?.matches);
    mq?.addEventListener?.("change", onMq);
    return () => { window.removeEventListener("nejat-prefs", on); mq?.removeEventListener?.("change", onMq); };
  }, []);

  const p = readP();
  const dark = p.theme === "dark" || (p.theme === "auto" && systemDark);
  const primary = PALETTES[p.pal]?.[1] ?? PALETTES.fc![1];
  const px = Math.min(24, Math.max(11, +p.px || 15));
  const family = familyOf(p.font, fonts) ?? familyOf("tahoma", fonts) ?? DEFAULT_FAMILY;
  useEffect(() => { ensureGoogleFont(p.font, FONT_SPECS[p.font]); }, [p.font]);
  useEffect(() => {
    const el = document.documentElement;
    el.dataset.theme = dark ? "dark" : "light";
    el.style.setProperty("--app-font", `${family},${DEFAULT_FAMILY}`);
    el.style.setProperty("--app-px", `${px}px`);
    el.style.setProperty("--brand", primary);
  }, [dark, family, px, primary]);

  return (
    <ConfigProvider
      direction="rtl"
      locale={faIR}
      theme={{ algorithm: dark ? antdTheme.darkAlgorithm : antdTheme.defaultAlgorithm, token: { colorPrimary: primary, fontSize: px, fontFamily: `${family},${DEFAULT_FAMILY}` } }}
    >
      {children}
    </ConfigProvider>
  );
}
