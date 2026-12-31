import { useCallback, useEffect, useState } from "react";
import { Alert, Button, Card, Empty, Form, Input, Modal, Progress, Radio, Select, Space, Spin, Tag, Typography, message } from "antd";
import { FormOutlined, PlusOutlined } from "@ant-design/icons";
import { useNavigate } from "react-router";
import { useAuth } from "../../auth/AuthProvider";
import { toFa } from "../../modules/declarations";
import { loadProjectBundle, projectsService } from "../../modules/projects";
import { directoryService } from "../../modules/directory";
import { evTitle } from "./evTitle";
import { CardIconActions, ExportIcons } from "../common/CardKit";
import { runReport } from "../../lib/report/run";
import { centerProjectFullReport } from "../../lib/report/reports/centerProjectFull";
import { clickableRow } from "../../design-system/clickableRow";
import { STATUS_FA } from "./AssessorEvaluation";
import type { Eval360Card, PartState } from "./eval360Types";

const { Text } = Typography;
const PART: Record<string, { c: string; t: string }> = { none: { c: "default", t: "شروع‌نشده" }, draft: { c: "gold", t: "پیش‌نویس" }, done: { c: "green", t: "ثبت نهایی" } };
const ROLE: Record<Eval360Card["myRole"], string> = { head: "رئیس مرکز", lead_assessor: "سرارزیاب", assessor: "ارزیاب" };

const PartTag = ({ label, state }: { label: string; state: PartState | null }) => (state ? <Tag color={PART[state]!.c}>{label}: {PART[state]!.t}</Tag> : null);

interface Person { userId: string; fullName: string; roles: string[]; isActive: boolean }
interface LinkOpt { id: string; code: string; title: string; organizationName: string }

/** Head only: create a new evaluation project, from an existing assessment project (same team) or with a hand-picked team. */
function CreateEvalProject({ open, actorId, onClose, onCreated }: { open: boolean; actorId: string; onClose: () => void; onCreated: () => void }) {
  const { accessToken } = useAuth();
  const [form] = Form.useForm();
  const pickedLead = Form.useWatch("lead", form) as string | undefined;
  const [people, setPeople] = useState<Person[]>([]);
  const [links, setLinks] = useState<LinkOpt[]>([]);
  const [mode, setMode] = useState<"linked" | "manual">("manual");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  useEffect(() => {
    if (!open) return;
    directoryService.list<Person>(accessToken, { type: "assessor" }).then(setPeople).catch(() => setPeople([]));
    projectsService.list<LinkOpt>(accessToken).then(setLinks).catch(() => setLinks([]));
  }, [open, accessToken]);
  const submit = async () => {
    const v = await form.validateFields();
    setBusy(true); setErr("");
    try {
      await projectsService.createEvalProject(accessToken, { actorId, title: v.title, year: v.year ? Number(v.year) : undefined, ...(mode === "linked" ? { linkedProjectId: v.linked } : { leadAssessorId: v.lead, assessorIds: v.assessors }) });
      form.resetFields(); onCreated();
    } catch (e) { setErr(e instanceof Error ? e.message : "ایجاد انجام نشد."); } finally { setBusy(false); }
  };
  const active = people.filter((x) => x.isActive);
  return (
    <Modal open={open} title="ایجاد پروژه ارزشیابی جدید" okText="ایجاد" cancelText="انصراف" onOk={() => void submit()} onCancel={onClose} confirmLoading={busy} destroyOnClose>
      <Form form={form} layout="vertical">
        <Form.Item name="title" label="عنوان پروژه ارزشیابی" rules={[{ required: true, message: "عنوان را وارد کنید." }]}><Input maxLength={120} /></Form.Item>
        <Form.Item label="تیم"><Radio.Group value={mode} onChange={(e) => setMode(e.target.value)} options={[{ value: "manual", label: "انتخاب دستی تیم" }, { value: "linked", label: "از روی یک پروژه ارزیابی" }]} /></Form.Item>
        {mode === "linked" ? (
          <Form.Item name="linked" label="پروژه ارزیابی" rules={[{ required: true, message: "پروژه را انتخاب کنید." }]}><Select showSearch optionFilterProp="label" options={links.map((x) => ({ value: x.id, label: `${x.code} — ${x.organizationName}` }))} /></Form.Item>
        ) : (
          <>
            <Form.Item name="lead" label="سرارزیاب" rules={[{ required: true, message: "سرارزیاب را انتخاب کنید." }]}><Select showSearch optionFilterProp="label" onChange={(v: string) => { const cur = (form.getFieldValue("assessors") as string[] | undefined) ?? []; if (cur.includes(v)) form.setFieldValue("assessors", cur.filter((x) => x !== v)); }} options={active.filter((x) => x.roles.includes("lead_assessor")).map((x) => ({ value: x.userId, label: x.fullName }))} /></Form.Item>
            <Form.Item name="assessors" label="ارزیابان (۱ تا ۶ نفر)" rules={[{ required: true, type: "array", min: 1, max: 6, message: "یک تا شش ارزیاب انتخاب کنید." }]}><Select mode="multiple" optionFilterProp="label" options={active.filter((x) => x.roles.includes("assessor") && x.userId !== pickedLead).map((x) => ({ value: x.userId, label: x.fullName }))} /></Form.Item>
          </>
        )}
        <Form.Item name="year" label="سال (اختیاری)"><Input inputMode="numeric" maxLength={4} placeholder="۱۴۰۵" /></Form.Item>
        {err && <Alert type="error" showIcon message={err} />}
      </Form>
    </Modal>
  );
}

/** «ارزشیابی» cards: one per evaluation project the person takes part in (the head sees every project). A click opens the project's evaluation workspace. */
export default function Eval360Cards({ personId, head }: { personId: string; head: boolean }) {
  const { accessToken } = useAuth();
  const navigate = useNavigate();
  const [cards, setCards] = useState<Eval360Card[] | null>(null);
  const [error, setError] = useState("");
  const [api, holder] = message.useMessage();
  const [creating, setCreating] = useState(false);
  const [renaming, setRenaming] = useState<Eval360Card | null>(null);
  const [newTitle, setNewTitle] = useState("");
  const load = useCallback(() => {
    projectsService.eval360Cards<Eval360Card>(accessToken, personId, !head).then(setCards).catch((r: unknown) => { setCards([]); setError(r instanceof Error ? r.message : "بارگذاری انجام نشد."); });
  }, [personId, accessToken, head]);
  useEffect(() => { load(); }, [load]);
  const clear = async (c: Eval360Card) => {
    try { await projectsService.clearEval360(accessToken, c.projectId, personId); api.success("فرم‌های ارزشیابی حذف شد."); load(); }
    catch (e) { api.error(e instanceof Error ? e.message : "حذف انجام نشد."); }
  };
  const removeProject = async (c: Eval360Card) => {
    try { await projectsService.deleteEvalProject(accessToken, c.projectId, personId); api.success("پروژه ارزشیابی حذف شد."); load(); }
    catch (e) { api.error(e instanceof Error ? e.message : "حذف انجام نشد."); }
  };
  const doRename = async () => {
    if (!renaming || !newTitle.trim()) return;
    try { await projectsService.renameEvalProject(accessToken, renaming.projectId, { actorId: personId, title: newTitle.trim() }); setRenaming(null); load(); }
    catch (e) { api.error(e instanceof Error ? e.message : "ویرایش انجام نشد."); }
  };
  const exp = (c: Eval360Card) => () => loadProjectBundle(accessToken, c.projectId, personId, STATUS_FA[c.status] ?? c.status).then((b) => centerProjectFullReport(b, "evaluation"));
  if (error) return <Alert type="error" showIcon message={error} />;
  if (!cards) return <div className="data-state"><Spin /></div>;
  return (
    <>
      {holder}
      {head && <div style={{ marginBottom: 12 }}><Button type="primary" icon={<PlusOutlined />} onClick={() => setCreating(true)}>ایجاد پروژه ارزشیابی جدید</Button></div>}
      {head && <CreateEvalProject open={creating} actorId={personId} onClose={() => setCreating(false)} onCreated={() => { setCreating(false); load(); }} />}
      <Modal open={!!renaming} title="ویرایش عنوان پروژه ارزشیابی" okText="ذخیره" cancelText="انصراف" onOk={() => void doRename()} onCancel={() => setRenaming(null)} destroyOnClose><Input value={newTitle} onChange={(e) => setNewTitle(e.target.value)} maxLength={120} aria-label="عنوان" /></Modal>
      <Text type="secondary">{head ? "کارت ارزشیابی همهٔ پروژه‌ها؛ با ورود به هر کارت نتایج کلی و سوابق آن را می‌بینید." : "برای هر پروژه‌ای که در تیم آن هستید یک کارت دارید؛ با کلیک روی کارت، فضای ارزشیابی همان پروژه باز می‌شود."}</Text>
      {cards.length === 0 ? <Empty style={{ marginTop: 24 }} description={head ? "پروژه‌ای برای ارزشیابی ندارید." : "ارزشیابی‌ای برای انجام ندارید. کارت هر پروژه تا زمان ثبت نهایی ارزشیابی شما اینجا می‌ماند."} /> : (
        <div className="eval-cards">
          {cards.map((c) => {
            const open = () => navigate(`/evaluation/${c.projectId}`);
            const own = head && c.kind === "evaluation";
            return (
              <Card key={c.projectId} size="small" className="eval-card" hoverable title={evTitle(c.title)} extra={<Space size={4}><Tag color="blue">{ROLE[c.myRole]}</Tag><span onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()} role="presentation"><CardIconActions editLabel={own ? "ویرایش عنوان" : "ویرایش ارزشیابی"} onEdit={own ? () => { setNewTitle(c.title); setRenaming(c); } : open} onDelete={() => void (own ? removeProject(c) : clear(c))} deleteLabel={own ? "حذف پروژه" : "حذف فرم‌ها"} deleteTitle={own ? "پروژه ارزشیابی و همهٔ فرم‌هایش حذف شود؟" : c.myRole === "head" ? "همهٔ فرم‌های ارزشیابی این پروژه حذف شود؟" : "فرم‌های ارزشیابی شما در این پروژه حذف شود؟"} deleteDescription="فرم‌های ثبت‌شده پاک می‌شوند و در سوابق نشان داده می‌شود." okText="حذف" /></span></Space>} {...clickableRow(`ارزشیابی پروژه ${evTitle(c.title)}`, open)}>
                <Space direction="vertical" size={6} style={{ width: "100%" }}>
                  <Text type="secondary">{c.organizationName} · {c.code} · {STATUS_FA[c.status] ?? c.status}</Text>
                  <Text>سرارزیاب: <b>{c.leadName}</b></Text>
                  {c.myRole === "head" ? (
                    <>
                      <Progress size="small" percent={c.members ? Math.round((c.peerDone / c.members) * 100) : 0} format={() => `فرم ۱: ${toFa(c.peerDone)} از ${toFa(c.members)}`} />
                      <Progress size="small" percent={c.members ? Math.round((c.surveyDone / c.members) * 100) : 0} format={() => `فرم ۲: ${toFa(c.surveyDone)} از ${toFa(c.members)}`} />
                    </>
                  ) : (
                    <Space size={[4, 4]} wrap>
                      <PartTag label="ارزشیابی ارزیابان" state={c.parts.lead} />
                      <PartTag label="ارزشیابی همکاران" state={c.parts.peer} />
                      <PartTag label="نظرسنجی" state={c.parts.survey} />
                    </Space>
                  )}
                  {!c.open && <Text type="secondary">ارزشیابی پس از شروع ارزیابی میدانی باز می‌شود.</Text>}
                  <span onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()} role="presentation"><ExportIcons onExcel={() => void runReport(exp(c), "xlsx")} onPdf={() => void runReport(exp(c), "pdf")} onWord={() => void runReport(exp(c), "docx")} /></span>
                  <Button type="primary" icon={<FormOutlined />} onClick={(e) => { e.stopPropagation(); open(); }}>{c.myRole === "head" ? "ورود و ویرایش مراحل" : "ورود به ارزشیابی"}</Button>
                </Space>
              </Card>
            );
          })}
        </div>
      )}
    </>
  );
}
