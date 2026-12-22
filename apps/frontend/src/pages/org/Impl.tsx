import { useMemo, useState } from "react";
import { Navigate, Route, Routes, useNavigate, useParams } from "react-router";
import { Alert, Button, Card, Empty, Form, Input, InputNumber, Modal, Popconfirm, Progress, Select, Space, Tag, Typography, message } from "antd";
import { ArrowRightOutlined, DeleteOutlined, EditOutlined, FileExcelOutlined, FilePdfOutlined, PlusOutlined, PrinterOutlined } from "@ant-design/icons";
import { CRITERIA } from "../../lib/legacyModel";
import PageHeading from "../../components/PageHeading";
import LegacyFrame from "../../portal/LegacyFrame";
import { toFa } from "../../lib/legacyDecl";
import {
  DEFAULT_GAP, GAP_IMPORTANCE, SUB_OPTIONS, addManager, getGapSettings, saveGapSettings, scoreGaps, addProject, availableEvaluations, averageOf, createBasket, evaluationProjectName, feedbackGaps, getBasket, listBaskets,
  listManagers, listProjects, removeBasket, removeManager, removeProject, saveProject, subLabel, toggleProjectOpen, updateBasket,
  type Basket, type ImproveProject, type ProjectForm,
} from "../../lib/legacyBasket";

const BASE = "/portal/legacy/impl";
const fa = (n: number | string) => toFa(Math.round(Number(n) || 0));
type ExportJob = { kind: "ibxl" | "ibpdf" | "ipprint"; id: string };

function useRefresh(): [number, () => void] { const [v, set] = useState(0); return [v, () => set((x) => x + 1)]; }

/** Modal that runs one of the old print/Excel generators on saved data. */
function ExportModal({ job, onClose }: { job: ExportJob | null; onClose: () => void }) {
  return (
    <Modal open={!!job} title="ساخت خروجی" footer={null} onCancel={onClose} width={720} destroyOnClose>
      {job && <LegacyFrame section="ibsk" title="خروجی سبد بهبود" height={420} query={{ run: job.kind, id: job.id }} />}
    </Modal>
  );
}

/* ───────────────────────── فهرست سبدهای بهبود ───────────────────────── */
function BasketList() {
  const navigate = useNavigate();
  const [version, refresh] = useRefresh();
  const [msg, holder] = message.useMessage();
  const [editing, setEditing] = useState<Basket | null>(null);
  const [job, setJob] = useState<ExportJob | null>(null);
  const [form] = Form.useForm<{ name: string; date: string }>();
  const baskets = useMemo(() => (version >= 0 ? listBaskets() : []), [version]);
  const available = useMemo(() => (version >= 0 ? availableEvaluations() : []), [version]);

  const create = (evId: string) => {
    try { const id = createBasket(evId); refresh(); navigate(`${BASE}/b/${id}`); } catch (e) { msg.error(e instanceof Error ? e.message : "ثبت انجام نشد."); }
  };
  const openEdit = (b: Basket) => { setEditing(b); form.setFieldsValue({ name: b.name, date: b.date }); };

  return (
    <div className="page-stack">
      {holder}
      <PageHeading title="پروژه‌های بهبود" subtitle="برای هر پروژه ارزیابی یک سبد بهبود بسازید و پروژه‌های بهبود آن را تعریف کنید" />
      <Card className="content-card" title="ثبت سبد بهبود">
        {evaluationsEmpty(available.length, baskets.length)}
        {available.length > 0 && (
          <Select style={{ width: "100%", maxWidth: 480 }} placeholder="— انتخاب پروژه ارزیابی —" aria-label="انتخاب پروژه ارزیابی" onChange={create}
            options={available.map((p) => ({ value: p.id, label: `${p.name}${p.code ? ` · ${p.code}` : ""}` }))} />
        )}
      </Card>
      {baskets.length === 0 ? <Card className="content-card"><Empty description="هنوز سبد بهبودی ثبت نشده است." /></Card> : baskets.map((b) => {
        const l = listProjects(b.id), ev = evaluationProjectName(b.ev);
        return (
          <Card key={b.id} className="content-card" size="small"
            title={<Space wrap><Typography.Text strong>{b.name}</Typography.Text><Tag>{b.code}</Tag></Space>}
            extra={<Space wrap>
              <Button type="primary" onClick={() => navigate(`${BASE}/b/${b.id}`)}>ورود</Button>
              <Button icon={<FileExcelOutlined />} onClick={() => setJob({ kind: "ibxl", id: b.id })}>Excel</Button>
              <Button icon={<FilePdfOutlined />} onClick={() => setJob({ kind: "ibpdf", id: b.id })}>PDF</Button>
            </Space>}>
            <Typography.Paragraph type="secondary" style={{ margin: 0 }}>تاریخ: {b.date}{ev ? ` · پروژه ارزیابی: ${ev}` : ""}</Typography.Paragraph>
            <Typography.Paragraph type="secondary" style={{ margin: "4px 0" }}>{toFa(l.length)} پروژه بهبود · میانگین پیشرفت برنامه‌ای {fa(averageOf(l, "pp"))}٪ · فیزیکی {fa(averageOf(l, "pf"))}٪</Typography.Paragraph>
            <Space wrap>
              <Button size="small" icon={<PlusOutlined />} onClick={() => { const id = addProject(b.id); navigate(`${BASE}/b/${b.id}?edit=${id}`); }}>تعریف پروژه بهبود</Button>
              <Button size="small" icon={<EditOutlined />} onClick={() => openEdit(b)}>ویرایش</Button>
              <Popconfirm title="این سبد و همه پروژه‌های بهبود آن حذف شود؟" okText="حذف" cancelText="انصراف" okButtonProps={{ danger: true }} onConfirm={() => { removeBasket(b.id); refresh(); }}>
                <Button size="small" danger icon={<DeleteOutlined />}>حذف</Button>
              </Popconfirm>
            </Space>
          </Card>
        );
      })}
      <Modal open={!!editing} title="ویرایش سبد" okText="ذخیره" cancelText="انصراف" onCancel={() => setEditing(null)} onOk={() => form.submit()} destroyOnClose forceRender>
        <Form form={form} layout="vertical" onFinish={(v) => { if (editing) { updateBasket(editing.id, v); setEditing(null); refresh(); } }}>
          <Form.Item name="name" label="نام سبد" rules={[{ required: true, whitespace: true, message: "نام را وارد کنید" }]}><Input /></Form.Item>
          <Form.Item name="date" label="تاریخ"><Input /></Form.Item>
        </Form>
      </Modal>
      <ExportModal job={job} onClose={() => setJob(null)} />
    </div>
  );
}
function evaluationsEmpty(availableCount: number, basketCount: number) {
  if (availableCount > 0) return null;
  return <Alert type="info" showIcon message={basketCount ? "برای همه پروژه‌های ارزیابی موجود سبد بهبود ثبت شده است." : "ابتدا در لایه ارزیابی یک پروژه ثبت کنید."} />;
}

/* ───────────────────────── فرم پروژه بهبود ───────────────────────── */
const emptyActs = () => Array.from({ length: 5 }, () => ({ t: "", w: "", s: "", e: "" }));
const toForm = (p: ImproveProject): ProjectForm => ({
  name: p.name ?? "", sub: p.sub ?? "", mgr: p.mgr ?? "", pp: Number(p.pp) || 0, pf: Number(p.pf) || 0,
  unit: p.unit ?? "", goal: p.goal ?? "", own: p.own ?? "", start: p.start ?? "", end: p.end ?? "", est: p.est ?? "", rial: p.rial ?? "", fx: p.fx ?? "", src: p.src ?? "", prep: p.prep ?? "", appr: p.appr ?? "",
  acts: p.acts?.length ? p.acts.map((a) => ({ t: a.t ?? "", w: a.w ?? "", s: a.s ?? "", e: a.e ?? "" })) : emptyActs(),
});

function ProjectModal({ basketId, project, onClose, onSaved }: { basketId: string; project: ImproveProject | null; onClose: () => void; onSaved: () => void }) {
  const [form] = Form.useForm<ProjectForm>();
  const [version, setVersion] = useState(0);
  const managers = useMemo(() => (version >= 0 ? listManagers() : []), [version]);
  const [mgrName, setMgrName] = useState(""), [mgrAbbr, setMgrAbbr] = useState("");
  const [msg, holder] = message.useMessage();
  const acts = Form.useWatch("acts", form) as ProjectForm["acts"] | undefined;
  const wsum = (acts ?? []).reduce((t, a) => t + (Number(String(a?.w ?? "0").replace(/[^\d.]/g, "")) || 0), 0);

  const addMgr = () => {
    try { const id = addManager(mgrName, mgrAbbr); form.setFieldValue("mgr", id); setMgrName(""); setMgrAbbr(""); setVersion((v) => v + 1); } catch (e) { msg.error(e instanceof Error ? e.message : "ثبت انجام نشد."); }
  };
  const submit = (v: ProjectForm) => {
    if (!project) return;
    saveProject(basketId, project.id, { ...toForm(project), ...v });
    onSaved();
  };
  return (
    <Modal open={!!project} title="فرم برنامه زمان‌بندی پروژه بهبود / اقدام سریع" width={760} okText="ثبت تغییرات" cancelText="انصراف" onCancel={onClose} onOk={() => form.submit()} destroyOnClose forceRender={false}>
      {holder}
      {project && (
        <Form form={form} layout="vertical" initialValues={toForm(project)} onFinish={submit} preserve={false}>
          <Typography.Paragraph type="secondary">کد پروژه (سال و حروف اختصاری مدیر متولی) هنگام ثبت ساخته می‌شود.</Typography.Paragraph>
          <Form.Item name="name" label="نام پروژه" rules={[{ required: true, whitespace: true, message: "نام پروژه را وارد کنید" }]}><Input /></Form.Item>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "0 12px" }}>
            <Form.Item name="unit" label="واحد سازمانی"><Input /></Form.Item>
            <Form.Item name="own" label="مسئول پروژه"><Input /></Form.Item>
            <Form.Item name="goal" label="هدف استراتژیک"><Input /></Form.Item>
            <Form.Item name="start" label="تاریخ شروع"><Input placeholder="۱۴۰۵/۰۱/۰۱" /></Form.Item>
            <Form.Item name="end" label="تاریخ پایان"><Input placeholder="۱۴۰۵/۱۲/۲۹" /></Form.Item>
            <Form.Item name="est" label="زمان برآوردی"><Input placeholder="مثلاً ۶ ماه" /></Form.Item>
            <Form.Item name="rial" label="بودجه ریالی"><Input /></Form.Item>
            <Form.Item name="fx" label="بودجه ارزی"><Input /></Form.Item>
            <Form.Item name="src" label="منبع تأمین"><Input /></Form.Item>
          </div>
          <Typography.Text strong>فعالیت‌های اصلی پروژه (بین ۵ تا ۷ فعالیت)</Typography.Text>
          <Form.List name="acts">
            {(fields, { add, remove }) => (
              <div style={{ marginTop: 8 }}>
                {fields.map((f, i) => (
                  <Space key={f.key} align="start" wrap style={{ display: "flex", marginBottom: 8 }}>
                    <Form.Item name={[f.name, "t"]} noStyle><Input style={{ width: 260 }} placeholder={`فعالیت ${toFa(i + 1)}`} aria-label={`فعالیت ${toFa(i + 1)}`} /></Form.Item>
                    <Form.Item name={[f.name, "w"]} noStyle><Input style={{ width: 70 }} placeholder="وزن" inputMode="numeric" aria-label="وزن" /></Form.Item>
                    <Form.Item name={[f.name, "s"]} noStyle><Input style={{ width: 110 }} placeholder="شروع" aria-label="زمان شروع" /></Form.Item>
                    <Form.Item name={[f.name, "e"]} noStyle><Input style={{ width: 110 }} placeholder="پایان" aria-label="زمان پایان" /></Form.Item>
                    <Button danger icon={<DeleteOutlined />} aria-label="حذف فعالیت" onClick={() => remove(f.name)} />
                  </Space>
                ))}
                <Space wrap>
                  <Button icon={<PlusOutlined />} disabled={fields.length >= 7} onClick={() => add({ t: "", w: "", s: "", e: "" })}>فعالیت</Button>
                  <Typography.Text type={wsum === 100 ? "success" : "secondary"}>جمع وزن‌ها: {toFa(wsum)} (باید ۱۰۰ باشد)</Typography.Text>
                </Space>
              </div>
            )}
          </Form.List>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "0 12px", marginTop: 12 }}>
            <Form.Item name="prep" label="تهیه‌کننده"><Input /></Form.Item>
            <Form.Item name="appr" label="تأییدکننده"><Input /></Form.Item>
          </div>
          <Form.Item name="sub" label="زیرمعیار مرتبط">
            <Select allowClear showSearch optionFilterProp="label" placeholder="— انتخاب زیرمعیار —" options={SUB_OPTIONS.map((g) => ({ label: g.group, options: g.items.map(([k, l]) => ({ value: k, label: l })) }))} />
          </Form.Item>
          <Form.Item label="متولی (مدیریت)">
            <Space direction="vertical" style={{ width: "100%" }}>
              <Space.Compact style={{ width: "100%" }}>
                <Form.Item name="mgr" noStyle>
                  <Select allowClear style={{ width: "100%" }} placeholder={managers.length ? "— انتخاب متولی —" : "هنوز مدیری تعریف نشده است"} options={managers.map((m) => ({ value: m.id, label: `${m.name} · ${m.abbr}` }))} />
                </Form.Item>
              </Space.Compact>
              <Space wrap>
                <Input value={mgrName} onChange={(e) => setMgrName(e.target.value)} placeholder="نام مدیریت (مثلاً امور مهندسی)" aria-label="نام مدیریت" style={{ width: 240 }} />
                <Input value={mgrAbbr} onChange={(e) => setMgrAbbr(e.target.value)} maxLength={8} placeholder="حروف اختصاری (ENG)" aria-label="حروف اختصاری" style={{ width: 160 }} />
                <Button icon={<PlusOutlined />} onClick={addMgr}>افزودن مدیر</Button>
                {managers.map((m) => (
                  <Popconfirm key={m.id} title={`مدیر «${m.name}» از فهرست حذف شود؟ (کد پروژه‌های قبلی تغییر نمی‌کند)`} okText="حذف" cancelText="انصراف" onConfirm={() => { removeManager(m.id); if (form.getFieldValue("mgr") === m.id) form.setFieldValue("mgr", ""); setVersion((v) => v + 1); }}>
                    <Tag closable onClose={(e) => e.preventDefault()} style={{ cursor: "pointer" }}>{m.abbr}</Tag>
                  </Popconfirm>
                ))}
              </Space>
            </Space>
          </Form.Item>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "0 12px" }}>
            <Form.Item name="pp" label="پیشرفت برنامه‌ای (٪)"><InputNumber min={0} max={100} style={{ width: "100%" }} /></Form.Item>
            <Form.Item name="pf" label="پیشرفت فیزیکی (٪)"><InputNumber min={0} max={100} style={{ width: "100%" }} /></Form.Item>
          </div>
        </Form>
      )}
    </Modal>
  );
}

/* ───────────────────────── یک سبد بهبود ───────────────────────── */
function BasketPage() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const [version, refresh] = useRefresh();
  const [editId, setEditId] = useState<string | null>(() => new URLSearchParams(window.location.search).get("edit"));
  const [job, setJob] = useState<ExportJob | null>(null);
  const [gapOpen, setGapOpen] = useState(false);
  const basket = getBasket(id);
  if (!basket) return <Navigate to={BASE} replace />;
  const list = version >= 0 ? listProjects(id) : [];
  const editing = list.find((p) => p.id === editId) ?? null;
  const gaps = feedbackGaps(basket);
  const sgaps = scoreGaps(basket);
  const G = getGapSettings();

  const closeEdit = () => {
    // a project that was never saved (no code) is dropped, like «انصراف» in the old app
    const p = list.find((x) => x.id === editId);
    if (p && !p.code) removeProject(id, p.id);
    setEditId(null); refresh();
  };

  return (
    <div className="page-stack">
      <PageHeading title={basket.name} subtitle={`کد ${basket.code} · ${basket.date}`} extra={<Button icon={<ArrowRightOutlined />} onClick={() => navigate(BASE)}>بازگشت</Button>} />
      <Card className="content-card">
        <Typography.Paragraph style={{ margin: 0 }}>{toFa(list.length)} پروژه بهبود · میانگین پیشرفت برنامه‌ای <b>{fa(averageOf(list, "pp"))}٪</b> · فیزیکی <b>{fa(averageOf(list, "pf"))}٪</b></Typography.Paragraph>
        <Space wrap style={{ marginTop: 8 }}>
          <Button icon={<FileExcelOutlined />} onClick={() => setJob({ kind: "ibxl", id })}>Excel</Button>
          <Button icon={<FilePdfOutlined />} onClick={() => setJob({ kind: "ibpdf", id })}>PDF</Button>
        </Space>
      </Card>
      {sgaps && (
        <Card className="content-card" size="small" title="شکاف‌های پیشنهادی بر پایه امتیاز" extra={<Button size="small" onClick={() => setGapOpen(true)}>⚙️ تعریف شکاف</Button>}>
          {sgaps.length === 0 ? <Typography.Text type="secondary">شکاف قابل‌توجهی (زیر {toFa(G.th)}٪) یا امتیازی برای پروژه ارزیابی ثبت نشده است.</Typography.Text> : sgaps.map((g) => (
            <div key={`${g.c}.${g.i}`} style={{ display: "flex", justifyContent: "space-between", gap: 8, marginBottom: 6 }}>
              <span>{g.count ? "✅" : "⚠️"} {subLabel(g.k) || g.k} <Typography.Text type="secondary">— تحقق {fa(g.p)}٪</Typography.Text></span>
              {g.count ? <Typography.Text type="secondary">{toFa(g.count)} پروژه</Typography.Text> : <Button size="small" onClick={() => setEditId(addProject(id, { sub: g.k }))}>➕ پروژه بهبود</Button>}
            </div>
          ))}
        </Card>
      )}
      {gaps.length > 0 && (
        <Card className="content-card" size="small" title="شکاف‌های پیشنهادی بر اساس بازخورد ارزیاب">
          {gaps.map((g) => (
            <div key={g.id} style={{ display: "flex", justifyContent: "space-between", gap: 8, marginBottom: 6 }}>
              <span>{g.count ? "✅" : "🔧"} {g.t.length > 90 ? `${g.t.slice(0, 90)}…` : g.t}{g.k && <Typography.Text type="secondary"> — {subLabel(g.k)}</Typography.Text>}</span>
              {g.count ? <Typography.Text type="secondary">{toFa(g.count)} پروژه</Typography.Text>
                : <Button size="small" onClick={() => setEditId(addProject(id, { sub: g.k, goal: g.t, fbid: g.id }))}>➕ پروژه بهبود</Button>}
            </div>
          ))}
        </Card>
      )}
      {list.filter((p) => p.code || p.id === editId).map((p) => {
        const open = p.open !== 0;
        return (
          <Card key={p.id} className="content-card" size="small"
            title={<Space wrap><b>{p.name || "بدون عنوان"}</b><Tag>{p.code || "—"}</Tag></Space>}
            extra={<Space wrap>
              <Button size="small" icon={<EditOutlined />} onClick={() => setEditId(p.id)}>ویرایش</Button>
              <Button size="small" onClick={() => { toggleProjectOpen(id, p.id); refresh(); }}>{open ? "بستن ▲" : "باز کردن ▼"}</Button>
              <Popconfirm title="این پروژه بهبود حذف شود؟" okText="حذف" cancelText="انصراف" okButtonProps={{ danger: true }} onConfirm={() => { removeProject(id, p.id); refresh(); }}><Button size="small" danger icon={<DeleteOutlined />} aria-label="حذف پروژه" /></Popconfirm>
            </Space>}>
            {open && <ProjectSummary p={p} onPrint={() => setJob({ kind: "ipprint", id: p.id })} />}
          </Card>
        );
      })}
      <Button type="dashed" icon={<PlusOutlined />} onClick={() => setEditId(addProject(id))}>تعریف پروژه بهبود</Button>
      <ProjectModal basketId={id} project={editing} onClose={closeEdit} onSaved={() => { setEditId(null); refresh(); }} />
      <Modal open={gapOpen} title="تعریف شکاف‌های پیشنهادی" footer={null} onCancel={() => { setGapOpen(false); refresh(); }} destroyOnClose>
        <GapSettingsForm onChange={refresh} />
      </Modal>
      <ExportModal job={job} onClose={() => setJob(null)} />
    </div>
  );
}

function GapSettingsForm({ onChange }: { onChange: () => void }) {
  const [g, setG] = useState(getGapSettings);
  const update = (n: typeof g) => { setG(n); saveGapSettings(n); onChange(); };
  const thresholds = [25, 40, 50, 60, 75, 90, 100];
  return (
    <Space direction="vertical" style={{ width: "100%" }}>
      <Typography.Paragraph type="secondary">این تنظیمات فقط «شکاف‌های پیشنهادی بر پایه امتیاز» را تعیین می‌کند. زیرمعیاری «شکاف» حساب می‌شود که درصد تحقق آن کمتر از آستانه باشد. اولویت = (۱۰۰ − درصد تحقق) × وزن زیرمعیار × ضریب اهمیت راهبردی معیار.</Typography.Paragraph>
      <b>آستانه شکاف (درصد تحقق)</b>
      <Select style={{ width: "100%" }} value={g.th} options={(thresholds.includes(g.th) ? thresholds : [...thresholds, g.th]).map((v) => ({ value: v, label: `کمتر از ${toFa(v)}٪` }))} onChange={(v) => update({ ...g, th: v })} />
      <b>حداکثر تعداد شکاف نمایش‌داده‌شده</b>
      <Select style={{ width: "100%" }} value={g.n >= 50 ? 99 : g.n} options={[3, 5, 8, 10, 15, 20, 99].map((v) => ({ value: v, label: v === 99 ? "همه" : toFa(v) }))} onChange={(v) => update({ ...g, n: v })} />
      <b>اهمیت راهبردی معیارها</b>
      {CRITERIA.map((x, c) => (
        <div key={x.n} style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <span style={{ flex: 1 }}>{toFa(c + 1)}. {x.n}</span>
          <Select style={{ width: 160 }} value={g.imp[c]} aria-label={`اهمیت ${x.n}`} options={GAP_IMPORTANCE.map(([v, l]) => ({ value: v, label: l }))} onChange={(v) => { const imp = [...g.imp]; imp[c] = v; update({ ...g, imp }); }} />
        </div>
      ))}
      <Button onClick={() => { saveGapSettings(null); setG({ ...DEFAULT_GAP, imp: [...DEFAULT_GAP.imp] }); onChange(); }}>↩ پیش‌فرض (۷۵٪ · ۸ مورد)</Button>
    </Space>
  );
}

function ProjectSummary({ p, onPrint }: { p: ImproveProject; onPrint: () => void }) {
  const mgr = listManagers().find((m) => m.id === p.mgr);
  const acts = (p.acts ?? []).filter((a) => a.t || a.w || a.s || a.e);
  return (
    <>
      <Typography.Paragraph type="secondary" style={{ margin: 0 }}>زیرمعیار مرتبط: <b>{subLabel(p.sub) || "—"}</b></Typography.Paragraph>
      <Typography.Paragraph type="secondary" style={{ margin: 0 }}>متولی: <b>{mgr ? `${mgr.name} (${mgr.abbr})` : "—"}</b></Typography.Paragraph>
      <div style={{ marginTop: 8 }}>پیشرفت برنامه‌ای <Progress percent={Math.round(Number(p.pp) || 0)} format={(v) => `${toFa(v ?? 0)}٪`} /></div>
      <div>پیشرفت فیزیکی <Progress percent={Math.round(Number(p.pf) || 0)} status="active" strokeColor="#16a34a" format={(v) => `${toFa(v ?? 0)}٪`} /></div>
      <Typography.Paragraph type="secondary" style={{ margin: "4px 0" }}>
        {[["واحد", p.unit], ["مسئول", p.own], ["هدف", p.goal], ["شروع", p.start], ["پایان", p.end], ["برآورد", p.est], ["بودجه ریالی", p.rial], ["بودجه ارزی", p.fx], ["منبع", p.src]].filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`).join(" · ") || "اطلاعات فرم هنوز تکمیل نشده است."}
      </Typography.Paragraph>
      {acts.length > 0 && <ol style={{ margin: "4px 0", paddingInlineStart: 20 }}>{acts.map((a, i) => <li key={i}>{a.t}{a.w && ` — وزن ${a.w}`}{(a.s || a.e) && ` (${a.s || "؟"} تا ${a.e || "؟"})`}</li>)}</ol>}
      <Button icon={<PrinterOutlined />} onClick={onPrint}>چاپ / PDF فرم</Button>
    </>
  );
}

export default function Impl() {
  return (
    <Routes>
      <Route index element={<BasketList />} />
      <Route path="b/:id" element={<BasketPage />} />
      <Route path="*" element={<Navigate to={BASE} replace />} />
    </Routes>
  );
}
