import { useEffect, type ReactNode } from "react";
import { lastSnapshot, readP, saveAutoBackupToFolder, takeSnapshot } from "../lib/legacySettings";

/** Automatic backup (settings → امنیت و پشتیبان‌گیری): a snapshot every `auto.min` minutes while the portal is open; also written to the chosen backup folder when allowed. */
export default function AutoBackup({ children }: { children: ReactNode }) {
  useEffect(() => {
    const tick = () => {
      const a = readP().auto as { on?: number; min?: number } | undefined;
      if (!a?.on) return;
      const last = lastSnapshot();
      if (!last || Date.now() - last.t >= (+(a.min ?? 60) || 60) * 60000) { takeSnapshot(); void saveAutoBackupToFolder(); }
    };
    tick();
    const id = setInterval(tick, 30000);
    return () => clearInterval(id);
  }, []);
  return <>{children}</>;
}
