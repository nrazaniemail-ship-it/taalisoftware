import { useEffect, useState, type ReactNode } from "react";
import { Button, Card, Input, Typography } from "antd";
import { LockOutlined } from "@ant-design/icons";
import { lastSnapshot, readP, takeSnapshot } from "../lib/legacySettings";

/** Whether the PIN was already entered since the page was opened (a reload locks again). */
let unlocked = false;

/** App lock (settings → امنیت): asks for the PIN once each time the app is opened. It does not encrypt the data. */
export default function PinLock({ children }: { children: ReactNode }) {
  const lock = readP().lock as { on?: number; len?: number; pin?: string };
  const [open, setOpen] = useState(unlocked), [value, setValue] = useState(""), [error, setError] = useState("");
  // Automatic backup (settings → امنیت): a snapshot every `auto.min` minutes while the portal is open.
  useEffect(() => {
    const tick = () => {
      const a = readP().auto as { on?: number; min?: number } | undefined;
      if (!a?.on) return;
      const last = lastSnapshot();
      if (!last || Date.now() - last.t >= (+(a.min ?? 60) || 60) * 60000) takeSnapshot();
    };
    tick();
    const id = setInterval(tick, 30000);
    return () => clearInterval(id);
  }, []);
  if (!lock?.on || !lock.pin || open) return <>{children}</>;
  const submit = () => {
    if (value === lock.pin) { unlocked = true; setOpen(true); return; }
    setError("PIN نادرست است."); setValue("");
  };
  return (
    <div style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 16 }} dir="rtl">
      <Card style={{ width: "100%", maxWidth: 360, textAlign: "center" }}>
        <LockOutlined style={{ fontSize: 32 }} />
        <Typography.Title level={4}>برنامه قفل است</Typography.Title>
        <Typography.Paragraph type="secondary">PIN را وارد کنید.</Typography.Paragraph>
        <Input.Password autoFocus value={value} maxLength={lock.len ?? 4} inputMode="numeric" aria-label="PIN" onChange={(e) => { setValue(e.target.value.replace(/\D/g, "")); setError(""); }} onPressEnter={submit} />
        {error && <Typography.Paragraph type="danger" style={{ margin: "8px 0 0" }}>{error}</Typography.Paragraph>}
        <Button type="primary" block style={{ marginTop: 12 }} onClick={submit}>باز کردن</Button>
      </Card>
    </div>
  );
}
