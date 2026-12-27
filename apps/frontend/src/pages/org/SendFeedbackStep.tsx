import { useState } from "react";
import { Button, Card, Space, Tag, Typography } from "antd";
import { EVAL_STEPS } from "../../modules/evaluations";
import { toFa } from "../../modules/declarations";
import { evalSlots } from "./evalBase";

/** Last step in the Center: sends this person's feedback report to the project card (the lead's and assessors' column «گزارش ارزیابی»). */
export default function SendFeedbackStep({ evaluationId }: { evaluationId: string }) {
  const send = evalSlots().send;
  const [busy, setBusy] = useState(false);
  const [sentAt, setSentAt] = useState<string | null>(send?.sentAt ?? null);
  if (!send) return null;
  return (
    <Card className="content-card" size="small" title={<Space wrap><Tag color="green">{toFa(EVAL_STEPS.length + 2)}</Tag><b>ارسال گزارش بازخورد</b>{sentAt ? <Tag color="green">ارسال‌شده ✓</Tag> : <Tag>ارسال‌نشده</Tag>}</Space>}>
      <Typography.Paragraph type="secondary">پس از پایان گام‌ها، گزارش بازخورد شما در کارت پروژه ثبت می‌شود و وضعیتش در جدول «گزارش ارزیابی ارزیابان و سرارزیاب» از «دریافت نشده» به «دریافت شد» تغییر می‌کند. می‌توانید دوباره (با نسخهٔ تازه) بفرستید.</Typography.Paragraph>
      {sentAt && <Typography.Paragraph>آخرین ارسال: {new Date(sentAt).toLocaleString("fa-IR")}</Typography.Paragraph>}
      <Button type="primary" loading={busy} onClick={() => { setBusy(true); void send.onSend(evaluationId).then(() => setSentAt(new Date().toISOString())).catch(() => undefined).finally(() => setBusy(false)); }}>ارسال گزارش بازخورد</Button>
    </Card>
  );
}

