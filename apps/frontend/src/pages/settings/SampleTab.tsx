import { useState } from "react";
import { Alert, Button, Popconfirm, Space, Table, Typography } from "antd";
import { useNavigate } from "react-router";
import { useAuth } from "../../auth/AuthProvider";
import { apiRequest } from "../../lib/api";
import { useCenter } from "../../components/layout/CenterContext";
import { clearCenterSample } from "../../lib/multiYearSample";
import { runSampleCycle, SAMPLE_LEAD, SAMPLE_ORG, type SampleResult } from "../../lib/sampleCycle";

const { Paragraph, Text } = Typography;

/** Head only: builds one complete sample assessment cycle in the Center so every screen can be tried with real-looking data. */
export default function SampleTab() {
  const { accessToken } = useAuth();
  const { user } = useCenter();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<SampleResult | null>(null);

  const run = async () => {
    if (!user) return;
    setBusy(true); setError("");
    try { setResult(await runSampleCycle((path, init) => apiRequest(path, accessToken, init), user.id)); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "اجرای نمونه‌کار انجام نشد."); }
    finally { setBusy(false); }
  };

  const [clearing, setClearing] = useState(false);
  const [cleared, setCleared] = useState("");
  const clear = async () => {
    setClearing(true); setError(""); setCleared("");
    try {
      const r = await clearCenterSample((path, init) => apiRequest(path, accessToken, init));
      setResult(null);
      setCleared(`حذف شد: ${r.organizations.toLocaleString("fa-IR")} سازمان، ${r.projects.toLocaleString("fa-IR")} پروژه، ${r.submissions.toLocaleString("fa-IR")} سند و ${r.people.toLocaleString("fa-IR")} کاربر نمونه.`);
    } catch (reason) { setError(reason instanceof Error ? reason.message : "حذف نمونه‌کار انجام نشد."); }
    finally { setClearing(false); }
  };

  return (
    <Space direction="vertical" size={14} style={{ width: "100%" }}>
      <Paragraph type="secondary" style={{ margin: 0 }}>
        با یک کلیک، یک چرخهٔ کامل ارزیابی در مرکز ساخته می‌شود: سازمان «{SAMPLE_ORG}» با مسئول تعالی خودش، پروژهٔ ارزیابی با سرارزیاب «{SAMPLE_LEAD}» و سه ارزیاب، آپلود اظهارنامه و پذیرش آن، گزارش‌های ارزیابی، ارزشیابی سرارزیاب، گام‌های موازی و در پایان ثبت نتیجهٔ نهایی و تعیین سطح جایزه.
      </Paragraph>
      {error && <Alert type="error" showIcon message={error} />}
      <Button type="primary" loading={busy} onClick={() => void run()} disabled={!!result}>اجرای نمونه‌کار چرخهٔ ارزیابی</Button>
      {result && !result.created && <Alert type="info" showIcon message="نمونه‌کار قبلاً ساخته شده است." action={<Button size="small" onClick={() => navigate(`/projects/${result.projectId}`)}>ورود به پروژه</Button>} />}
      {result?.created && (
        <>
          <Alert type="success" showIcon message={`نمونه‌کار ساخته شد؛ پروژه تکمیل شد و امتیاز نهایی ${(result.score ?? 0).toLocaleString("fa-IR")} از ۱۰۰۰ ثبت شد.`}
            action={<Button size="small" onClick={() => navigate(`/projects/${result.projectId}`)}>ورود به پروژه</Button>} />
          <Text type="secondary">رمز موقت کاربران ساخته‌شده (برای ورود و دیدن محیط هر نقش؛ پس از آزمایش آن‌ها را تغییر دهید یا حذف کنید):</Text>
          <Table size="small" rowKey="name" pagination={false} dataSource={result.logins} columns={[
            { title: "کاربر", dataIndex: "name" }, { title: "نقش", dataIndex: "role" },
            { title: "رمز موقت", dataIndex: "code", render: (v: string) => <Text code copyable dir="ltr">{v}</Text> },
          ]} />
        </>
      )}
      <Popconfirm title="حذف نمونه‌کارهای مرکز؟" description="سازمان‌ها، پروژه‌ها، اسناد و کاربران ساخته‌شده برای نمونه‌کار (قدیمی و چندساله) حذف می‌شوند. داده‌های واقعی و مسئول مرکز حذف نمی‌شوند." okText="حذف" cancelText="انصراف" okButtonProps={{ danger: true }} onConfirm={() => void clear()}>
        <Button danger loading={clearing}>حذف نمونه‌کارها</Button>
      </Popconfirm>
      {cleared && <Alert type="success" showIcon message={cleared} />}
    </Space>
  );
}
