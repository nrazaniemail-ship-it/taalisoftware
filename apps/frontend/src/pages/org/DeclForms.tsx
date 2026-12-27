import { useCallback, useRef, useState, type ReactNode } from "react";
import { Navigate, Route, Routes, useNavigate, useParams } from "react-router";
import { Alert, Button, Card, Empty, Input, Modal, Popconfirm, Progress, Select, Space, Switch, Table, Tag, Typography } from "antd";
import { ArrowRightOutlined, DeleteOutlined, PlusOutlined } from "@ant-design/icons";
import PageHeading from "../../components/PageHeading";
import ResultChart from "../../design-system/ResultChart";
import {
  APPROACH_PARTS, CRITERIA, CRITERION_INTROS, DECL_LEVELS, KEY_INFO_FIELDS, PROJECT_ELEMENTS, RESULT_LETTERS, RESULT_SECTIONS,
} from "../../lib/legacyModel";
import { ROLE_LABEL, listPeople } from "../../lib/legacyPeople";
import { assignedSteps, completion, criterionProgress, listDeclarations, myLevel, resultProgress, setDeclarationMode, subProgress, toFa, type Declaration } from "../../lib/legacyDecl";
import { addLibraryFile } from "../../lib/legacyLibrary";
import { BOOKLET_PAGES, BOOKLET_PDF } from "../../lib/legacyBookText";
import { estimatePages, type PageEstimate } from "../../lib/legacyDeclPages";
import { isDocx, parseDocx } from "../../lib/legacyDeclFile";
import {
  addApproach, addPoint, addResult, canEditCriterion, currentDeclaration, currentPerson, findResult, levelTexts, listApproaches, listResults,
  applyParsedApproaches, removeApproach, removePoint, removeResult, setAssignee, setDeclarationLevel, setLevelText, setPoint, updateApproach, updateResult,
} from "../../lib/legacyDeclData";

const BASE = "/portal/legacy/dform";
const pct = (v: number) => Math.round(v * 100);
const fa = (n: number | string) => toFa(n);

/** Opens the booklet of the excellence model at the page of this subcriterion (results: the section). */
function BookLink({ c, s }: { c: number; s: number }) {
  const page = BOOKLET_PAGES[c]?.[s]?.[1];
  if (!page) return null;
  return <Button size="small" href={`${BOOKLET_PDF}#page=${page}`} target="_blank" rel="noopener noreferrer" aria-label="مطالعه در کتابچه">📘 مطالعه در کتابچه</Button>;
}

function PageTable({ decl }: { decl: Declaration }) {
  const Z = DECL_LEVELS[decl.lv]; if (!Z) return null;
  const e = estimatePages(decl), total = Object.values(e).reduce((a, b) => a + b, 0), z = (v: number) => fa((Math.round(v * 10) / 10).toString().replace(".", "٫"));
  const rows = [...Z.parts.map((q) => ({ key: q.k, title: `${q.l}) ${q.n}`, desc: q.d, mx: q.mx, v: e[q.k as keyof PageEstimate] })), { key: "all", title: "مجموع", desc: "", mx: Z.tot, v: total }];
  return (
    <>
      <Table size="small" pagination={false} style={{ marginTop: 8 }} rowKey="key" dataSource={rows} columns={[
        { title: "بخش", render: (_, r) => <div><b>{r.title}</b>{r.desc && <div><small style={{ opacity: 0.7 }}>{r.desc}</small></div>}<Progress size="small" status={r.v > r.mx + 0.05 ? "exception" : "normal"} percent={Math.min(100, r.mx ? Math.round((r.v / r.mx) * 100) : 0)} showInfo={false} /></div> },
        { title: "سقف", render: (_, r) => fa(r.mx) },
        { title: "تخمین", render: (_, r) => <span style={r.v > r.mx + 0.05 ? { color: "#ef4444", fontWeight: 700 } : undefined}>{z(r.v)}</span> },
      ]} />
      <Typography.Paragraph type="secondary" style={{ margin: "6px 0 0" }}>تخمین صفحات بر پایهٔ حجم متن و تعداد نمودار است؛ جلد و جدول مشخصات پروژه محاسبه نمی‌شود. هر بخش نباید از سقف خود و مجموع نباید از سقف کل بیشتر شود.</Typography.Paragraph>
    </>
  );
}

function AutoMode({ decl, onChange }: { decl: Declaration; onChange: () => void }) {
  const input = useRef<HTMLInputElement>(null), [note, setNote] = useState(""), [busy, setBusy] = useState(false), auto = decl.mode === "a";
  const upload = async (f: File) => {
    setBusy(true); setNote("در حال پردازش فایل...");
    try {
      try { await addLibraryFile(f); } catch { /* the library copy is optional */ }
      if (isDocx(f)) {
        const n = applyParsedApproaches(decl.id, await parseDocx(await f.arrayBuffer()));
        setNote(n ? `✔ ${fa(n)} رویکرد از فایل خوانده و در فرم قرار گرفت. بخش‌ها را بررسی و در صورت نیاز ویرایش کنید. (فایل در کتابخانه هم ذخیره شد.)` : "در این فایل ساختار «کد / عنوان رویکرد» پیدا نشد؛ فایل Word اظهارنامه را با همان قالب نمونه آپلود کنید.");
      } else setNote("پردازش خودکار فقط برای فایل Word (.docx) ممکن است. تصویر، اسکن و PDF نیاز به تشخیص متن (OCR) دارند که در این نسخه نیست؛ فایل در کتابخانه ذخیره شد. برای تکمیل خودکار، نسخهٔ Word اظهارنامه را آپلود کنید.");
    } catch (e) { setNote("پردازش ناموفق بود: " + (e instanceof Error ? e.message : "")); }
    setBusy(false); onChange();
  };
  return (
    <Card className="content-card" title="⚡ روش تکمیل اطلاعات">
      <Space direction="vertical" style={{ width: "100%" }}>
        <Select style={{ width: "100%", maxWidth: 260 }} value={auto ? "a" : "m"} aria-label="روش تکمیل اطلاعات" onChange={(v: "m" | "a") => { setDeclarationMode(decl.id, v); onChange(); }} options={[{ value: "m", label: "✍️ دستی" }, { value: "a", label: "⚡ خودکار" }]} />
        {auto ? (
          <>
            <Typography.Text type="secondary">فایل اظهارنامه را آپلود کنید؛ رویکردها و چهار بخش هر زیرمعیار از روی فایل خوانده و در فرم قرار می‌گیرد. پردازش خودکار برای فایل Word (.docx) انجام می‌شود.</Typography.Text>
            <input ref={input} type="file" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void upload(f); }} />
            <Button type="primary" loading={busy} onClick={() => input.current?.click()}>⬆️ آپلود فایل اظهارنامه</Button>
            {note && <Typography.Text type="secondary">{note}</Typography.Text>}
          </>
        ) : <Typography.Text type="secondary">در روش دستی، همهٔ بخش‌ها را خودتان وارد می‌کنید.</Typography.Text>}
      </Space>
    </Card>
  );
}


/** Re-reads storage after each change made on a page. */
function useRefresh(): [number, () => void] {
  const [v, set] = useState(0);
  return [v, useCallback(() => set((x) => x + 1), [])];
}

/** Text area that saves on every keystroke without re-rendering the whole page. */
function AutoText({ value, onSave, rows = 4, placeholder, label }: { value: string; onSave: (v: string) => void; rows?: number; placeholder?: string; label: string }) {
  const [v, setV] = useState(value);
  return <Input.TextArea aria-label={label} rows={rows} value={v} placeholder={placeholder} onChange={(e) => { setV(e.target.value); onSave(e.target.value); }} style={{ marginBottom: 8 }} />;
}

function Back({ to, children }: { to: string; children: ReactNode }) {
  const navigate = useNavigate();
  return <Button icon={<ArrowRightOutlined />} onClick={() => navigate(to)}>{children}</Button>;
}

function NoDecl() {
  return <Card className="content-card"><Empty description="اظهارنامه‌ای انتخاب نشده است."><Back to="/portal/legacy/decl">بازگشت به فهرست اظهارنامه</Back></Empty></Card>;
}

/** Declaration currently chosen with «ورود»; must be visible to the signed-in person. */
function useCurrent(): Declaration | null {
  const cur = currentDeclaration();
  return cur && listDeclarations().some((d) => d.id === cur.id) ? cur : null;
}

function Assignee({ decl, ci, onChange }: { decl: Declaration; ci: number; onChange: () => void }) {
  const people = listPeople();
  const me = currentPerson();
  const a = (decl.asg ?? {})[ci] ?? "";
  const assignee = people.find((x) => x.id === a);
  if (!people.length) return <Typography.Text type="secondary">👤 برای تخصیص انجام‌دهنده، ابتدا فهرست افراد را در تنظیمات تکمیل کنید.</Typography.Text>;
  if (myLevel() >= 2) {
    return (
      <Space wrap>
        <span>👤 انجام‌دهنده:</span>
        <Select style={{ minWidth: 220 }} value={a || undefined} allowClear placeholder="— تعیین نشده —" aria-label="انجام‌دهنده"
          options={people.map((x) => ({ value: x.id, label: `${x.n} (${ROLE_LABEL[x.r]})` }))}
          onChange={(v) => { setAssignee(decl.id, ci, v ?? ""); onChange(); }} />
      </Space>
    );
  }
  return (
    <Space wrap>
      <span>👤 انجام‌دهنده:</span>
      {a ? <b>{assignee?.n ?? "—"}</b> : <Typography.Text type="secondary">تعیین نشده</Typography.Text>}
      {a && me && a === me.id && <Button size="small" onClick={() => { setAssignee(decl.id, ci, ""); onChange(); }}>رها کردن</Button>}
      {!a && me && <Button size="small" onClick={() => { setAssignee(decl.id, ci, me.id); onChange(); }}>برعهده می‌گیرم</Button>}
    </Space>
  );
}

/* ───────────────────────────── نمای کلی اظهارنامه ───────────────────────────── */
function Overview() {
  const navigate = useNavigate();
  const [, refresh] = useRefresh();
  const decl = useCurrent();
  if (!decl) return <NoDecl />;
  const total = completion(decl);
  const Z = DECL_LEVELS[decl.lv];
  const L = levelTexts(decl);
  const save = (t: Parameters<typeof setLevelText>[1]) => (v: string) => setLevelText(decl.id, t, v);

  const changeLevel = (nv: string) => {
    if (nv === decl.lv) return;
    if (!decl.lv) { setDeclarationLevel(decl.id, nv); refresh(); return; }
    Modal.confirm({
      title: "تغییر سطح اظهارنامه",
      content: `سطح از «${DECL_LEVELS[decl.lv]?.n}» به «${DECL_LEVELS[nv]?.n}» تغییر کند؟ ساختار و محدودیت‌ها عوض می‌شود (داده‌های واردشده حفظ می‌شود).`,
      okText: "بله، تغییر کند", cancelText: "انصراف",
      onOk: () => { setDeclarationLevel(decl.id, nv); refresh(); },
    });
  };

  return (
    <div className="page-stack">
      <PageHeading title={decl.name} subtitle={`کد ${decl.code} · ${decl.date}`} extra={<Back to="/portal/legacy/decl">بازگشت</Back>} />
      <Card className="content-card">
        <Progress percent={total} format={(p) => `${fa(p ?? 0)}٪`} />
        <Typography.Paragraph type="secondary" style={{ margin: 0 }}>پیشرفت کل اظهارنامه · فرم را گام‌به‌گام (معیار به معیار) تکمیل کنید. تقسیم کار: {fa(assignedSteps(decl))} از {fa(7)} گام تخصیص یافته است.</Typography.Paragraph>
      </Card>

      <AutoMode decl={decl} onChange={refresh} />

      <Card className="content-card" title="📜 سطح اظهارنامه">
        <Select style={{ width: "100%", maxWidth: 420 }} value={decl.lv || undefined} placeholder="— انتخاب سطح (الزامی) —" aria-label="سطح اظهارنامه"
          options={Object.entries(DECL_LEVELS).map(([k, l]) => ({ value: k, label: l.n }))} onChange={changeLevel} />
        {Z ? (
          <>
          <Typography.Paragraph type="secondary" style={{ marginTop: 8 }}>
            حداکثر {fa(Z.tot)} صفحه ({Z.parts.map((q) => `${q.l} ${fa(q.mx)}`).join("، ")}) · {Z.rule} · مهلت ارسال: {Z.dl}
          </Typography.Paragraph>
          <PageTable decl={decl} />
          </>
        ) : <Alert style={{ marginTop: 8 }} type="error" showIcon message="این پروژه هنوز سطح ندارد؛ سطح را انتخاب کنید تا چارچوب و محدودیت‌ها اعمال شود." />}
      </Card>

      {Z && decl.lv !== "c" && (
        <Card className="content-card" title={`🗝️ الف) اطلاعات کلیدی (تا ${fa(Z.parts[0]!.mx)} صفحه)`}>
          <Typography.Paragraph type="secondary">{Z.parts[0]!.d}</Typography.Paragraph>
          {KEY_INFO_FIELDS.map(([n, g], i) => (
            <div key={n}><b>{n}</b><div><Typography.Text type="secondary">{g}</Typography.Text></div><AutoText label={n} rows={5} value={L.k[i]!} onSave={save({ key: "k", i })} /></div>
          ))}
        </Card>
      )}

      {Z && decl.lv === "c" && (
        <>
          {(["a", "b", "c"] as const).map((k, i) => (
            <Card key={k} className="content-card" title={`📝 ${Z.parts[i]!.l}) ${Z.parts[i]!.n} (تا ${fa(Z.parts[i]!.mx)} صفحه)`}>
              <Typography.Paragraph type="secondary">{Z.parts[i]!.d}</Typography.Paragraph>
              <AutoText label={Z.parts[i]!.n} rows={6} value={L[k]} onSave={save({ key: k })} />
            </Card>
          ))}
          <Card className="content-card" title={`🧩 د) ${Z.parts[3]!.n} (تا ${fa(Z.parts[3]!.mx)} صفحه)`}>
            <Typography.Paragraph type="secondary">{Z.parts[3]!.d}</Typography.Paragraph>
            {L.pr.map((x, i) => (
              <div key={i} style={{ marginBottom: 12 }}>
                <b>پروژه {fa(i + 1)}</b>
                <Input aria-label="عنوان پروژه" placeholder="عنوان پروژه بهبود" defaultValue={x.n} onChange={(e) => setLevelText(decl.id, { key: "prn", i }, e.target.value)} style={{ margin: "4px 0 8px" }} />
                {PROJECT_ELEMENTS.map((l, j) => <div key={l}><Typography.Text type="secondary">{l}</Typography.Text><AutoText label={`${l} پروژه ${i + 1}`} rows={3} value={x.e[j]!} onSave={save({ key: "pre", i, j })} /></div>)}
              </div>
            ))}
          </Card>
        </>
      )}

      {decl.lv !== "c" && CRITERIA.map((x, ci) => {
        const p = criterionProgress(decl.id, ci);
        const name = (decl.asg ?? {})[ci] ? listPeople().find((q) => q.id === (decl.asg ?? {})[ci])?.n : "";
        return (
          <Card key={x.n} className="content-card" size="small"
            title={<Space wrap><Tag color="blue">{fa(ci + 1)}</Tag><b>معیار {fa(ci + 1)}: {x.n}</b>{name && <Tag>👤 {name}</Tag>}</Space>}>
            <Typography.Paragraph type="secondary">{CRITERION_INTROS[ci]}</Typography.Paragraph>
            <Typography.Paragraph type="secondary" style={{ margin: 0 }}>{fa(ci === 6 ? 5 : x.s.length)} {ci === 6 ? "زیرمعیار نتایج" : "زیرمعیار"} · وزن {fa(x.w)} امتیاز</Typography.Paragraph>
            <Progress percent={pct(p)} format={(v) => `${fa(v ?? 0)}٪`} />
            <div style={{ margin: "8px 0" }}><Assignee decl={decl} ci={ci} onChange={refresh} /></div>
            {canEditCriterion(decl, ci)
              ? <Button type="primary" onClick={() => navigate(`${BASE}/c/${ci}`)}>ورود به گام {fa(ci + 1)}</Button>
              : <Typography.Text type="secondary">🔒 این گام به شما محول نشده است.</Typography.Text>}
          </Card>
        );
      })}

      {decl.lv === "a" && (
        <Card className="content-card" title="📖 د) تعریف واژه‌های خاص و تخصصی (حداکثر ۱ صفحه)">
          <AutoText label="واژه‌ها" rows={5} value={L.gl} placeholder="واژه و تعریف..." onSave={save({ key: "gl" })} />
        </Card>
      )}
    </div>
  );
}

/* ───────────────────────────── یک معیار ───────────────────────────── */
function Criterion() {
  const navigate = useNavigate();
  const { c } = useParams();
  const [, refresh] = useRefresh();
  const decl = useCurrent();
  const ci = Number(c);
  if (!decl) return <NoDecl />;
  if (!Number.isInteger(ci) || ci < 0 || ci > 6) return <Navigate to={BASE} replace />;
  if (!canEditCriterion(decl, ci)) return <Card className="content-card"><Alert type="warning" showIcon message="این گام به شما محول نشده است." action={<Back to={BASE}>بازگشت</Back>} /></Card>;
  const x = CRITERIA[ci]!;
  const subs = ci < 6 ? x.s.map((s) => s[0]) : RESULT_SECTIONS.map((r) => r[0]);
  return (
    <div className="page-stack">
      <PageHeading title={`معیار ${fa(ci + 1)}: ${x.n}`} subtitle={decl.name} extra={<Back to={BASE}>بازگشت</Back>} />
      <Card className="content-card"><Typography.Paragraph type="secondary">{CRITERION_INTROS[ci]}</Typography.Paragraph><Assignee decl={decl} ci={ci} onChange={refresh} /></Card>
      {subs.map((n, i) => {
        const p = ci < 6 ? subProgress(decl.id, ci, i) : RESULT_SECTIONS[i]![1].reduce((t, _, q) => t + resultProgress(decl.id, i, q), 0) / RESULT_SECTIONS[i]![1].length;
        return (
          <Card key={n} className="content-card" size="small" title={<Space wrap><Tag color="blue">{fa(ci + 1)}-{fa(i + 1)}</Tag><b>{n}</b></Space>}>
            <Progress percent={pct(p)} format={(v) => `${fa(v ?? 0)}٪`} />
            <Space wrap style={{ marginTop: 8 }}><Button type="primary" onClick={() => navigate(`${BASE}/c/${ci}/s/${i}`)}>ورود به زیرمعیار</Button><BookLink c={ci} s={i} /></Space>
          </Card>
        );
      })}
    </div>
  );
}

/* ───────────────────────────── یک زیرمعیار ───────────────────────────── */
function ApproachList({ decl, c, s }: { decl: Declaration; c: number; s: number }) {
  const [, refresh] = useRefresh();
  const list = listApproaches(decl.id, c, s);
  return (
    <>
      {list.map((a, n) => {
        const code = `${fa(c + 1)}-${fa(s + 1)}-${fa(n + 1)}`;
        const filled = a.x.filter((v) => v.trim()).length;
        const open = a.open !== 0;
        return (
          <Card key={a.id} className="content-card" size="small"
            title={<Space wrap><b>{a.t || "بدون عنوان"}</b><Tag>کد {code}</Tag><Tag color={filled === 4 ? "green" : "default"}>{fa(filled)} از ۴ بخش</Tag></Space>}
            extra={<Space>
              <Button size="small" onClick={() => { updateApproach(decl.id, c, s, a.id, { open: open ? 0 : 1 }); refresh(); }}>{open ? "بستن ▲" : "باز کردن ▼"}</Button>
              <Popconfirm title="این رویکرد حذف شود؟" okText="حذف" cancelText="انصراف" okButtonProps={{ danger: true }} onConfirm={() => { removeApproach(decl.id, c, s, a.id); refresh(); }}><Button size="small" danger icon={<DeleteOutlined />} aria-label="حذف رویکرد" /></Popconfirm>
            </Space>}>
            {open && (
              <div>
                <Typography.Text type="secondary">کد / عنوان رویکرد: {code}</Typography.Text>
                <Input aria-label="عنوان رویکرد" placeholder="عنوان رویکرد..." defaultValue={a.t} onChange={(e) => updateApproach(decl.id, c, s, a.id, { t: e.target.value })} style={{ margin: "4px 0 12px" }} />
                {APPROACH_PARTS.map((l, j) => <div key={l}><b>{l}</b><AutoText label={l} rows={4} value={a.x[j]!} onSave={(v) => updateApproach(decl.id, c, s, a.id, { part: { j, v } })} /></div>)}
              </div>
            )}
          </Card>
        );
      })}
      <Button type="dashed" icon={<PlusOutlined />} onClick={() => { addApproach(decl.id, c, s); refresh(); }}>تعریف رویکرد</Button>
    </>
  );
}

function ResultSections({ decl, s }: { decl: Declaration; s: number }) {
  const navigate = useNavigate();
  const [, refresh] = useRefresh();
  return (
    <>
      {RESULT_SECTIONS[s]![1].map((pn, pi) => {
        const rows = listResults(decl.id, s, pi);
        return (
          <Card key={pn} className="content-card" size="small" title={<Space wrap><Tag color="purple">{RESULT_LETTERS[pi]}</Tag><b>{fa(`7-${s + 1}-${pi + 1}`)} {pn}</b></Space>}
            extra={<Button size="small" icon={<PlusOutlined />} onClick={() => { addResult(decl.id, s, pi); refresh(); }}>تعریف نتیجه</Button>}>
            {rows.length === 0 && <Typography.Text type="secondary">هنوز نتیجه‌ای تعریف نشده است.</Typography.Text>}
            {rows.map((r, n) => (
              <Card key={r.id} size="small" style={{ marginTop: 8 }}
                title={<Space wrap><b>{r.name || "بدون عنوان"}</b><Tag>{fa(`7-${s + 1}-${pi + 1}-${n + 1}`)}</Tag>{r.key ? <Tag color="gold">⭐ کلیدی</Tag> : null}<Tag>{r.unit}</Tag></Space>}
                extra={<Space>
                  <Button size="small" type="primary" onClick={() => navigate(`${BASE}/r/${r.id}`)}>📈 نمودار</Button>
                  <Popconfirm title="این نتیجه حذف شود؟" okText="حذف" cancelText="انصراف" okButtonProps={{ danger: true }} onConfirm={() => { removeResult(decl.id, r.id); refresh(); }}><Button size="small" danger icon={<DeleteOutlined />} aria-label="حذف نتیجه" /></Popconfirm>
                </Space>}>
                <ResultChart pts={r.pts} keyIndicator={!!r.key} />
              </Card>
            ))}
          </Card>
        );
      })}
    </>
  );
}

function Sub() {
  const { c, s } = useParams();
  const decl = useCurrent();
  const ci = Number(c), si = Number(s);
  if (!decl) return <NoDecl />;
  const maxS = ci === 6 ? RESULT_SECTIONS.length : CRITERIA[ci]?.s.length ?? 0;
  if (!Number.isInteger(ci) || ci < 0 || ci > 6 || !Number.isInteger(si) || si < 0 || si >= maxS) return <Navigate to={BASE} replace />;
  if (!canEditCriterion(decl, ci)) return <Card className="content-card"><Alert type="warning" showIcon message="این گام به شما محول نشده است." action={<Back to={BASE}>بازگشت</Back>} /></Card>;
  const title = ci === 6 ? RESULT_SECTIONS[si]![0] : CRITERIA[ci]!.s[si]![0];
  return (
    <div className="page-stack">
      <PageHeading title={`${fa(ci + 1)}-${fa(si + 1)} ${title}`} subtitle={decl.name} extra={<Space><BookLink c={ci} s={si} /><Back to={`${BASE}/c/${ci}`}>بازگشت</Back></Space>} />
      {ci < 6 && <Alert type="info" showIcon message="برای هر رویکرد، چهار بخش «شرح رویکرد و جاری‌سازی»، «ارزیابی و اصلاح»، «شواهد تکمیلی» و «ارتباطات و نتایج کلیدی» را تکمیل کنید." />}
      {ci < 6 ? <ApproachList decl={decl} c={ci} s={si} /> : <ResultSections decl={decl} s={si} />}
    </div>
  );
}

/* ───────────────────────────── تعریف نمودار و شاخص ───────────────────────────── */
function ResultEditor() {
  const { rid = "" } = useParams();
  const [, refresh] = useRefresh();
  const decl = useCurrent();
  if (!decl) return <NoDecl />;
  const found = findResult(decl.id, rid);
  if (!found) return <Navigate to={BASE} replace />;
  const { row, key } = found;
  const section = Number(key.split(".")[0]);
  const back = `${BASE}/c/6/s/${Number.isFinite(section) ? section : 0}`;
  const num = (v: string) => v.replace(/[^\d.\-٫]/g, "");
  return (
    <div className="page-stack">
      <PageHeading title="تعریف نمودار و شاخص" subtitle={`${row.name || "بدون عنوان"}${row.key ? " · کلیدی" : ""}`} extra={<Back to={back}>بازگشت</Back>} />
      <Card className="content-card" title="مشخصات شاخص">
        <Space direction="vertical" style={{ width: "100%" }}>
          <Input aria-label="عنوان شاخص" placeholder="عنوان شاخص (مثلاً رضایت کلی مشتریان از کیفیت محصول)" defaultValue={row.name} onChange={(e) => updateResult(decl.id, rid, { name: e.target.value })} />
          <Input aria-label="واحد" placeholder="واحد (درصد)" defaultValue={row.unit} onChange={(e) => updateResult(decl.id, rid, { unit: e.target.value })} />
          <Space><Switch checked={!!row.key} onChange={(v) => { updateResult(decl.id, rid, { key: v ? 1 : 0 }); refresh(); }} aria-label="شاخص کلیدی" /> ⭐ شاخص کلیدی (نمودار نارنجی)</Space>
        </Space>
      </Card>
      <Card className="content-card" title="داده‌های نمودار">
        <Table size="small" pagination={false} rowKey={(_, i) => `${row.pts.length}-${i}`} dataSource={row.pts} locale={{ emptyText: "ردیفی نیست" }}
          columns={[
            { title: "سال", render: (_, q, i) => <Input aria-label="سال" defaultValue={q.y} onChange={(e) => setPoint(decl.id, rid, i, "y", e.target.value)} /> },
            { title: "عملکرد", render: (_, q, i) => <Input aria-label="عملکرد" inputMode="decimal" defaultValue={q.a} onChange={(e) => { const v = num(e.target.value); setPoint(decl.id, rid, i, "a", v); refresh(); }} /> },
            { title: "هدف", render: (_, q, i) => <Input aria-label="هدف" inputMode="decimal" defaultValue={q.t} onChange={(e) => { const v = num(e.target.value); setPoint(decl.id, rid, i, "t", v); refresh(); }} /> },
            { title: "", width: 56, render: (_, __, i) => <Popconfirm title="این ردیف حذف شود؟" okText="حذف" cancelText="انصراف" okButtonProps={{ danger: true }} onConfirm={() => { removePoint(decl.id, rid, i); refresh(); }}><Button danger size="small" icon={<DeleteOutlined />} aria-label="حذف ردیف" /></Popconfirm> },
          ]} />
        <Button type="dashed" icon={<PlusOutlined />} style={{ marginTop: 8 }} onClick={() => { addPoint(decl.id, rid); refresh(); }}>افزودن سال</Button>
      </Card>
      <Card className="content-card" title="پیش‌نمایش نمودار"><ResultChart pts={row.pts} keyIndicator={!!row.key} /></Card>
    </div>
  );
}

export default function DeclForms() {
  return (
    <Routes>
      <Route index element={<Overview />} />
      <Route path="c/:c" element={<Criterion />} />
      <Route path="c/:c/s/:s" element={<Sub />} />
      <Route path="r/:rid" element={<ResultEditor />} />
      <Route path="*" element={<Navigate to={BASE} replace />} />
    </Routes>
  );
}
