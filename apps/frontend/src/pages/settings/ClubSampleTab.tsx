import { useState } from "react";
import { Alert, Button, Divider, Popconfirm, Space, Table, Typography } from "antd";
import { useNavigate } from "react-router";
import { useAuth } from "../../auth/AuthProvider";
import { useCenter } from "../../components/layout/CenterContext";
import { apiRequest } from "../../lib/api";
import { runClubSample, type ClubSampleResult } from "../../lib/clubSampleCycle";
import { clearClubSample, runMultiYearSample, type MultiYearResult } from "../../lib/multiYearSample";
import { SAMPLE_LEAD, SAMPLE_ORG } from "../../lib/sampleCycle";
import { toFa } from "../../modules/declarations";

const { Paragraph, Text } = Typography;

/** Head only: fills the Club with one complete sample cycle of «فولاد اکسین خوزستان», done by its lead assessor. */
export default function ClubSampleTab() {
  const { accessToken } = useAuth();
  const { user } = useCenter();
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

  const [myBusy, setMyBusy] = useState(false);
  const [myMsg, setMyMsg] = useState("");
  const [myError, setMyError] = useState("");
  const [my, setMy] = useState<MultiYearResult | null>(null);

  const runMulti = async () => {
    if (!user) return;
    setMyBusy(true); setMyError(""); setMyMsg("");
    try { setMy(await runMultiYearSample((path, init) => apiRequest(path, accessToken, init), user.id, setMyMsg)); }
    catch (reason) { setMyError(reason instanceof Error ? reason.message : "اجرای نمونه‌کار چندساله انجام نشد."); }
    finally { setMyBusy(false); setMyMsg(""); }
  };

  const [cleared, setCleared] = useState("");
  const clear = () => {
    setError(""); setMyError(""); setCleared("");
    try {
      const r = clearClubSample();
      setResult(null); setMy(null);
      setCleared(`حذف شد: ${toFa(r.declarations)} اظهارنامه، ${toFa(r.evaluations)} ارزیابی، ${toFa(r.baskets)} سبد بهبود و ${toFa(r.people)} کاربر نمونه.`);
    } catch (reason) { setError(reason instanceof Error ? reason.message : "حذف نمونه‌کار انجام نشد."); }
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
      <Divider style={{ margin: "8px 0" }} />
      <Paragraph type="secondary" style={{ margin: 0 }}>
        نمونه‌کار چندساله (داده‌های فرضی): برای سال‌های ۱۴۰۳، ۱۴۰۴ و ۱۴۰۵ و برای پنج شرکت فولادی، چرخهٔ کامل باشگاه (اظهارنامه، ارزیابی میدانی سرارزیاب، تحلیل و پروژه‌های بهبود) انجام می‌شود؛ سپس اظهارنامهٔ هر چرخه به مرکز ارسال و در مرکز پذیرش، ارزیابی و امتیازدهی نهایی می‌شود. اجرای دوباره، موارد موجود را تکرار نمی‌کند. اجرا چند دقیقه طول می‌کشد.
      </Paragraph>
      {myError && <Alert type="error" showIcon message={myError} />}
      <Button loading={myBusy} onClick={() => void runMulti()}>اجرای نمونه‌کار چندساله (۳ سال × ۵ شرکت)</Button>
      {myBusy && myMsg && <Text type="secondary">{myMsg}</Text>}
      {my && (
        <>
          <Alert type="success" showIcon message={`چرخه‌های جدید باشگاه: ${toFa(my.clubCycles)}، چرخه‌های جدید مرکز: ${toFa(my.centerCycles)}، ردشده (موجود): ${toFa(my.skipped)}`} />
          <div className="table-scroll-region">
            <Table size="small" rowKey={(r) => `${r.company}-${r.year}`} pagination={false} dataSource={my.rows} columns={[
              { title: "شرکت", dataIndex: "company" },
              { title: "سال", dataIndex: "year", render: (v: number) => toFa(v) },
              { title: "امتیاز", dataIndex: "score", render: (v: number) => toFa(Math.round(v)) },
              { title: "سطح", dataIndex: "award" },
              { title: "ارسال", dataIndex: "sent", render: (v: boolean) => (v ? "بله" : "خیر") },
              { title: "تکمیل در مرکز", dataIndex: "completed", render: (v: boolean) => (v ? "بله" : "خیر") },
            ]} />
          </div>
          {my.logins.length > 0 && (
            <>
              <Text type="secondary">رمز کاربران جدید (پس از آزمایش تغییر دهید یا حذف کنید):</Text>
              <Table size="small" rowKey="name" pagination={false} dataSource={my.logins} columns={[
                { title: "کاربر", dataIndex: "name" }, { title: "نقش", dataIndex: "role" },
                { title: "رمز", dataIndex: "code", render: (v: string) => <Text code copyable dir="ltr">{v}</Text> },
              ]} />
            </>
          )}
        </>
      )}
      <Popconfirm title="حذف نمونه‌کارهای باشگاه؟" description="اظهارنامه‌ها، ارزیابی‌ها، سبد و پروژه‌های بهبود و کاربران ساخته‌شده برای نمونه‌کار حذف می‌شوند. داده‌های واقعی حذف نمی‌شوند." okText="حذف" cancelText="انصراف" okButtonProps={{ danger: true }} onConfirm={clear}>
        <Button danger>حذف نمونه‌کارها</Button>
      </Popconfirm>
      {cleared && <Alert type="success" showIcon message={cleared} />}
    </Space>
  );
}
