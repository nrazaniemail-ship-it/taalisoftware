import { useState } from "react";
import { Alert, Button, Space, Table, Typography } from "antd";
import { useNavigate } from "react-router";
import { useAuth } from "../../auth/AuthProvider";
import { apiRequest } from "../../lib/api";
import { runClubSample, type ClubSampleResult } from "../../lib/clubSampleCycle";
import { SAMPLE_LEAD, SAMPLE_ORG } from "../../lib/sampleCycle";
import { toFa } from "../../modules/declarations";

const { Paragraph, Text } = Typography;

/** Head only: fills the Club with one complete sample cycle of «فولاد اکسین خوزستان», done by its lead assessor. */
export default function ClubSampleTab() {
  const { accessToken } = useAuth();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<ClubSampleResult | null>(null);

  const run = async () => {
    setBusy(true); setError("");
    try { setResult(await runClubSample((path, init) => apiRequest(path, accessToken, init))); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "اجرای نمونه‌کار انجام نشد."); }
    finally { setBusy(false); }
  };

  return (
    <Space direction="vertical" size={14} style={{ width: "100%" }}>
      <Paragraph type="secondary" style={{ margin: 0 }}>
        با یک کلیک، چرخهٔ کار باشگاه برای «{SAMPLE_ORG}» با نام «{SAMPLE_LEAD}» (سرارزیاب) ساخته می‌شود: تدوین اظهارنامه، پروژهٔ ارزیابی همراه با ارزیابی سال قبل برای مقایسه، کارت عملکرد ارزیابان و تدوینگران در «سرارزیاب»، سبد و پروژه‌های بهبود، و داده‌های بخش «تحلیل». در پایان، اظهارنامه به‌عنوان تنها خروجی باشگاه برای مرکز ارسال می‌شود.
        پیش‌نیاز: نمونه‌کار مرکز (تنظیمات مرکز ← نمونه‌کار) یک‌بار اجرا شده باشد.
      </Paragraph>
      {error && <Alert type="error" showIcon message={error} />}
      <Button type="primary" loading={busy} disabled={!!result} onClick={() => void run()}>اجرای نمونه‌کار باشگاه</Button>
      {result && !result.created && <Alert type="info" showIcon message="نمونه‌کار باشگاه قبلاً ساخته شده است." />}
      {result?.created && (
        <>
          <Alert type="success" showIcon message={`نمونه‌کار ساخته شد: اظهارنامه ${toFa(result.completion ?? 0)}٪ تکمیل، امتیاز ارزیابی ${toFa(Math.round(result.score ?? 0))} از ۱۰۰۰ (سال قبل ${toFa(Math.round(result.previousScore ?? 0))})، ${toFa(result.improvementProjects ?? 0)} پروژهٔ بهبود.`}
            description={<span>{result.award}<br />{result.sent ? "اظهارنامه برای مرکز ارسال شد." : `اظهارنامه برای مرکز ارسال نشد: ${result.sentNote ?? ""}`}</span>}
            action={<Space direction="vertical"><Button size="small" onClick={() => navigate("/portal/legacy/decl")}>اظهارنامه‌ها</Button><Button size="small" onClick={() => navigate("/portal/legacy/eval")}>ارزیابی</Button></Space>} />
          <Text type="secondary">رمز کاربران ساخته‌شده (پس از آزمایش تغییر دهید یا حذف کنید):</Text>
          <Table size="small" rowKey="name" pagination={false} dataSource={result.logins} columns={[
            { title: "کاربر", dataIndex: "name" }, { title: "نقش", dataIndex: "role" },
            { title: "رمز", dataIndex: "code", render: (v: string) => <Text code copyable dir="ltr">{v}</Text> },
          ]} />
        </>
      )}
    </Space>
  );
}
