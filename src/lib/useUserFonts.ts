import { useCallback, useEffect, useState } from "react";
import { fontFamily, fontKey, registerUserFonts, type UserFont } from "./legacyFonts";
import { FONTS } from "./legacySettings";

/** User-added fonts (registered in this page so previews work) and helpers to list/choose them. */
export function useUserFonts() {
  const [fonts, setFonts] = useState<UserFont[]>([]);
  const reload = useCallback(async () => { setFonts(await registerUserFonts()); }, []);
  useEffect(() => { void reload(); }, [reload]);
  return { fonts, reload };
}

export function fontOptions(fonts: UserFont[], withDefault = false) {
  const builtIn = Object.entries(FONTS).map(([k, [l]]) => ({ value: k, label: l }));
  const groups = [
    ...(withDefault ? [{ value: "", label: "پیش‌فرض" }] : []),
    { label: "فونت‌های پیش‌فرض", options: builtIn },
  ];
  return fonts.length ? [...groups, { label: "📁 فونت‌های اضافه‌شده", options: fonts.map((f) => ({ value: fontKey(f.id), label: f.label })) }] : groups;
}

/** CSS font-family for a font key (built-in or user font). */
export function familyOf(key: string | undefined, fonts: UserFont[]): string | undefined {
  if (!key) return undefined;
  if (FONTS[key]) return FONTS[key]![1];
  const u = fonts.find((f) => fontKey(f.id) === key);
  return u ? fontFamily(u.id) : undefined;
}
