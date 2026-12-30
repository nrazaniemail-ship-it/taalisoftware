import { useState } from "react";
import { Alert, Button, InputNumber, Popconfirm, Space, Table, Typography } from "antd";
import { useNavigate } from "react-router";
import { useAuth } from "../../auth/AuthProvider";
import { useCenter } from "../../components/layout/CenterContext";
import { apiRequest } from "../../lib/api";
import { runClubSample, type ClubSampleResult } from "../../lib/clubSampleCycle";
import { ALL_COMPANIES, MAX_COMPANIES, MAX_CYCLES, MAX_YEARS, clearCenterSample, clearClubSample, runMultiYearSample, yearsFor, type MultiYearResult } from "../../lib/multiYearSample";
import { runSampleCycle, SAMPLE_LEAD, SAMPLE_ORG, type SampleResult } from "../../lib/sampleCycle";
import { toFa } from "../../modules/declarations";

const { Paragraph, Text } = Typography;

type Env = "club" | "center";
type Key = "single" | "multi";
interface Login { name: string; role: string; code: string }

const ALL_NAMES = ALL_COMPANIES.map((c) => c.name);

/**
 * «نمونه‌کار» of Settings, the same table in the Club and in the Center:
 * row 1 is the single-company sample (one cycle of «شرکت ملی فولاد ایران»), row 2 is the multi-year sample whose
 * number of years and companies can be changed. Each row has its own update (run) and delete button.
 * Delete only removes the sample data of the environment the tab is in.
 */
export default function SamplesPanel({ env }: { env: Env }) {
  const { accessToken } = useAuth();
  const { user } = useCenter();
  const navigate = useNavigate();
  const [years, setYears] = useState(3);
  const [companies, setCompanies] = useState(5);
  const [busy, setBusy] = useState<Key | "">("");
  const [progress, setProgress] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [single, setSingle] = useState<{ club?: ClubSampleResult; center?: SampleResult } | null>(null);
  const [multi, setMulti] = useState<MultiYearResult | null>(null);
  const call = <T,>(path: string, init?: { method?: string; body?: unknown; orgId?: string | null }) => apiRequest<T>(path, accessToken, init);

  const fail = (reason: unknown, fallback: string) => setError(reason instanceof Error ? reason.message : fallback);

  const runSingle = async () => {
    setBusy("single"); setError(""); setNotice("");
    try {
      if (env === "club") setSingle({ club: await runClubSample() });
      else {
        if (!user) throw new Error("برای اجرای نمونه‌کار مرکز باید با کاربر مرکز وارد شده باشید.");
        setSingle({ center: await runSampleCycle(call, user.id) });
      }
    } catch (reason) { fail(reason, "اجرای نمونه‌کار انجام نشد."); }
    finally { setBusy(""); }
  };

  const runMulti = async () => {
    setBusy("multi"); setError(""); setNotice(""); setProgress("");
    try { setMulti(await runMultiYearSample(call, env === "center" ? user?.id : undefined, setProgress, { yearCount: years, companyCount: companies, env })); }
    catch (reason) { fail(reason, "اجرای نمونه‌کار چندساله انجام نشد."); }
    finally { setBusy(""); setProgress(""); }
  };

  const remove = async (key: Key) => {
    setError(""); setNotice("");
    const names = key === "single" ? [SAMPLE_ORG] : ALL_NAMES;
    try {
      if (env === "club") {
        const r = clearClubSample(names);
        setNotice(`حذف شد: ${toFa(r.declarations)} اظهارنامه، ${toFa(r.evaluations)} ارزیابی، ${toFa(r.baskets)} سبد بهبود و ${toFa(r.people)} کاربر نمونه.`);
      } else {
        const r = await clearCenterSample(call, names);
        setNotice(`حذف شد: ${toFa(r.organizations)} سازمان، ${toFa(r.projects)} پروژه، ${toFa(r.submissions)} سند و ${toFa(r.people)} کاربر نمونه.`);
      }
      if (key === "single") setSingle(null); else setMulti(null);
    } catch (reason) { fail(reason, "حذف نمونه‌کار انجام نشد."); }
  };

  const deleteButton = (key: Key, what: string) => (
    <Popconfirm placement="bottom" title={`حذف ${what}؟`} description={`داده‌های ساخته‌شدهٔ نمونه‌کار در ${env === "club" ? "باشگاه" : "مرکز"} حذف می‌شود؛ داده‌های واقعی حذف نمی‌شود.`} okText="حذف" cancelText="انصراف" okButtonProps={{ danger: true }} onConfirm={() => void remove(key)}>
      <Button danger size="small">حذف نمونه‌کار</Button>
    </Popconfirm>
  );

  const tooMany = years * companies > MAX_CYCLES;
  const rows = [
    {
      key: "single" as Key,
      title: `نمونه‌کار تک‌شرکتی — «${SAMPLE_ORG}» (۱۴۰۵)`,
      years: <Text type="secondary">{toFa(1)}</Text>,
      companies: <Text type="secondary">{toFa(1)}</Text>,
      run: <Button type="primary" size="small" loading={busy === "single"} disabled={!!busy} onClick={() => void runSingle()}>{env === "club" ? "اجرای نمونه‌کار باشگاه" : "اجرای نمونه‌کار مرکز"}</Button>,
      del: deleteButton("single", `نمونه‌کار «${SAMPLE_ORG}»`),
    },
    {
      key: "multi" as Key,
      title: "نمونه‌کار چندساله (داده‌های فرضی)",
      years: <InputNumber size="small" min={1} max={MAX_YEARS} value={years} onChange={(v) => setYears(Math.max(1, Math.min(MAX_YEARS, Math.round(Number(v)) || 1)))} aria-label="تعداد سال" style={{ width: 64 }} />,
      companies: <InputNumber size="small" min={1} max={MAX_COMPANIES} value={companies} onChange={(v) => setCompanies(Math.max(1, Math.min(MAX_COMPANIES, Math.round(Number(v)) || 1)))} aria-label="تعداد شرکت" style={{ width: 64 }} />,
      run: <Button type="primary" size="small" loading={busy === "multi"} disabled={!!busy || tooMany} onClick={() => void runMulti()}>بروزرسانی</Button>,
      del: deleteButton("multi", "نمونه‌کارهای چندساله"),
    },
  ];

  const logins: Login[] = [...(single?.club?.logins ?? []), ...(single?.center?.logins ?? []), ...(multi?.logins ?? [])];
  const yearsText = yearsFor(years).map(toFa).join("، ");

  return (
    <Space direction="vertical" size={14} style={{ width: "100%" }}>
      <Paragraph type="secondary" style={{ margin: 0 }}>
        {env === "club"
          ? <>نمونه‌کار باشگاه با داده‌های فرضی، چرخهٔ کامل باشگاه را می‌سازد: اظهارنامه، ارزیابی میدانی سرارزیاب «{SAMPLE_LEAD}»، تحلیل و پروژه‌های بهبود. این نمونه‌کار هیچ داده‌ای به مرکز نمی‌فرستد و با نمونه‌کار مرکز ارتباطی ندارد.</>
          : <>نمونه‌کار مرکز با داده‌های فرضی، چرخهٔ کامل مرکز را می‌سازد: سازمان، پروژه، دریافت و پذیرش اظهارنامه، ارزیابی، ارزشیابی و امتیاز نهایی. این نمونه‌کار از داده‌های باشگاه استفاده نمی‌کند و با نمونه‌کار باشگاه ارتباطی ندارد.</>}
        {" "}دو ردیف نمونه‌کار مستقل از هم‌اند: «بروزرسانی» چندساله، نمونه‌کار تک‌شرکتی را اجرا نمی‌کند و برعکس. موارد موجود تکرار نمی‌شوند؛ افزایش تعداد سال یا شرکت فقط موارد تازه را می‌افزاید. دکمهٔ حذف، فقط نمونه‌کار همین محیط ({env === "club" ? "باشگاه" : "مرکز"}) را پاک می‌کند.
      </Paragraph>
      {error && <Alert type="error" showIcon closable onClose={() => setError("")} message={error} />}
      {notice && <Alert type="success" showIcon closable onClose={() => setNotice("")} message={notice} />}
      <div className="table-scroll-region">
        <Table size="small" pagination={false} rowKey="key" dataSource={rows} columns={[
          { title: "نمونه‌کار", dataIndex: "title" },
          { title: "تعداد سال", dataIndex: "years", width: 90 },
          { title: "تعداد شرکت", dataIndex: "companies", width: 100 },
          { title: "بروزرسانی", dataIndex: "run", width: 150 },
          { title: "حذف", dataIndex: "del", width: 110 },
        ]} />
      </div>
      {tooMany && <Alert type="warning" showIcon message={`حاصل‌ضرب سال × شرکت حداکثر ${toFa(MAX_CYCLES)} چرخه می‌تواند باشد (حافظهٔ مرورگر محدود است؛ هر ۱۵ چرخه حدود یک دقیقه طول می‌کشد).`} />}
      {busy === "multi" && progress && <Text type="secondary">{progress}</Text>}
      <Text type="secondary">سال‌های نمونه‌کار چندساله: {yearsText}؛ شرکت‌ها: {toFa(companies)} شرکت فولادی (از فهرست {toFa(MAX_COMPANIES)} شرکت فرضی).</Text>

      {single?.club && !single.club.created && <Alert type="info" showIcon message="نمونه‌کار باشگاه قبلاً ساخته شده است." />}
      {single?.club?.created && (
        <Alert type="success" showIcon message={`نمونه‌کار ساخته شد: اظهارنامه ${toFa(single.club.completion ?? 0)}٪ تکمیل، امتیاز ارزیابی ${toFa(Math.round(single.club.score ?? 0))} از ۱۰۰۰، ${toFa(single.club.improvementProjects ?? 0)} پروژهٔ بهبود.`}
          description={<span>{single.club.award}</span>}
          action={<Space direction="vertical"><Button size="small" onClick={() => navigate("/portal/legacy/decl")}>اظهارنامه‌ها</Button><Button size="small" onClick={() => navigate("/portal/legacy/eval")}>ارزیابی</Button></Space>} />
      )}
      {single?.center && !single.center.created && <Alert type="info" showIcon message="نمونه‌کار مرکز قبلاً ساخته شده است." action={<Button size="small" onClick={() => navigate(`/projects/${single.center!.projectId}`)}>ورود به پروژه</Button>} />}
      {single?.center?.created && (
        <Alert type="success" showIcon message={`نمونه‌کار ساخته شد؛ پروژه تکمیل شد و امتیاز نهایی ${toFa(Math.round(single.center.score ?? 0))} از ۱۰۰۰ ثبت شد.`}
          action={<Button size="small" onClick={() => navigate(`/projects/${single.center!.projectId}`)}>ورود به پروژه</Button>} />
      )}

      {multi && (
        <>
          <Alert type="success" showIcon message={`چرخه‌های جدید: ${toFa(env === "club" ? multi.clubCycles : multi.centerCycles)}، ردشده (موجود): ${toFa(multi.skipped)}`} />
          <div className="table-scroll-region">
            <Table size="small" rowKey={(r) => `${r.company}-${r.year}`} pagination={false} dataSource={multi.rows} columns={[
              { title: "شرکت", dataIndex: "company" },
              { title: "سال", dataIndex: "year", render: (v: number) => toFa(v) },
              { title: "امتیاز", dataIndex: "score", render: (v: number) => toFa(Math.round(v)) },
              { title: "سطح", dataIndex: "award" },
              ...(env === "center" ? [{ title: "تکمیل پروژه", dataIndex: "completed", render: (v: boolean) => (v ? "بله" : "خیر") }] : []),
            ]} />
          </div>
        </>
      )}
      {logins.length > 0 && (
        <>
          <Text type="secondary">کاربران جدید (رمز پیش‌فرض؛ هر کاربر می‌تواند آن را تغییر دهد):</Text>
          <Table size="small" rowKey="name" pagination={false} dataSource={logins} columns={[
            { title: "کاربر", dataIndex: "name" }, { title: "نقش", dataIndex: "role" },
            { title: "رمز", dataIndex: "code", render: (v: string) => <Text code copyable dir="ltr">{v}</Text> },
          ]} />
        </>
      )}
    </Space>
  );
}
