import { useEffect, useState } from "react";
import { readP } from "./legacySettings";
import { normalizeDashboardStyle, type DashboardStyle } from "./dashboardStyle";

/** The dashboard look chosen in «تنظیمات ← ظاهر و نمایش»; it applies to both environments and updates at once. */
export function useDashboardStyle(): DashboardStyle {
  const [v, setV] = useState<DashboardStyle>(() => normalizeDashboardStyle(readP().dash));
  useEffect(() => {
    const on = () => setV(normalizeDashboardStyle(readP().dash));
    window.addEventListener("nejat-prefs", on);
    return () => window.removeEventListener("nejat-prefs", on);
  }, []);
  return v;
}
