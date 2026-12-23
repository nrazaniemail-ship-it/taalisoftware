import { useEffect, useState } from "react";
import { readP } from "./legacySettings";

export type MenuLayout = "r" | "l" | "t" | "b";
/** Where the main menu sits: vertical right / vertical left / horizontal top / horizontal bottom. Set in «ظاهر و نمایش». */
export function useMenuLayout(): MenuLayout {
  const [v, setV] = useState<MenuLayout>(() => (readP().navw as MenuLayout) ?? "r");
  useEffect(() => {
    const on = () => setV((readP().navw as MenuLayout) ?? "r");
    window.addEventListener("nejat-prefs", on);
    return () => window.removeEventListener("nejat-prefs", on);
  }, []);
  return ["r", "l", "t", "b"].includes(v) ? v : "r";
}
