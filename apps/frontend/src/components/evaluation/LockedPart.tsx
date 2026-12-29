import { useEffect, useState, type ReactNode } from "react";
import { Alert, Button, ConfigProvider } from "antd";
import { EditOutlined } from "@ant-design/icons";

/** A handed-in (final) form is shown read-only with an «ویرایش» button; editing unlocks it, and the next final submit locks it again. */
export default function LockedPart({ done, children }: { done: boolean; children: ReactNode }) {
  const [editing, setEditing] = useState(false);
  useEffect(() => { if (done) setEditing(false); }, [done]);
  const locked = done && !editing;
  return (
    <>
      {done && (
        <Alert style={{ marginBottom: 12 }} type={locked ? "success" : "warning"} showIcon
          message={locked ? "این بخش ثبت نهایی شده است." : "در حال ویرایش؛ پس از پایان دوباره «ثبت نهایی» را بزنید."}
          action={locked ? <Button size="small" icon={<EditOutlined />} onClick={() => setEditing(true)}>ویرایش</Button> : undefined} />
      )}
      <ConfigProvider componentDisabled={locked}>{children}</ConfigProvider>
    </>
  );
}
