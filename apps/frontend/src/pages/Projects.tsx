import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Alert, Avatar, Button, Card, Col, Form, Input, Modal, Popover, Progress, Row, Select, Space, Statistic, Steps, Table, Tag, Typography, message } from "antd";
import type { ColumnsType } from "antd/es/table";
import { ArrowRightOutlined, OrderedListOutlined, PlusOutlined, RocketOutlined, TeamOutlined, UserOutlined } from "@ant-design/icons";
import { useNavigate, useParams } from "react-router";
import { useAuth } from "../auth/AuthProvider";
import { CardIconActions, ExportIcons } from "../components/common/CardKit";
import { runReport } from "../lib/report/run";
import { centerProjectsReport } from "../lib/report/reports/projects";
import { centerProjectFullReport } from "../lib/report/reports/centerProjectFull";
import DataState from "../components/common/DataState";
import { PROJECT_STEP_TITLES, STEP_STATE_LABEL, type StepState } from "../lib/projectSteps";
import { loadProjectBundle, projectsService } from "../modules/projects";
import { useCenter } from "../components/layout/CenterContext";
import { organizationsService } from "../modules/organizations";
import { directoryService } from "../modules/directory";
import { closeOrConfirm } from "../components/common/confirmUnsaved";
import PersonName from "../components/common/PersonName";
import { awardKey, awardOf, AWARD_LEVELS, type AwardKey } from "../lib/excellenceRules";
import { recommendTeam } from "../lib/rankings";

const { Title, Text } = Typography;

interface CenterOrg { id: string; code: string; displayName: string; status: string }
interface CenterPerson { userId: string; fullName: string; isActive: boolean; roles: string[]; organizationId?: string | null }
interface TeamMember { userId: string; fullName: string; role: "lead_assessor" | "assessor" }
interface CenterProject {
  jury?: { userId: string; fullName: string }[]; scientific?: { userId: string; fullName: string }[];
  id: string; code: string; title: string; status: string; organizationId: string;
  organizationName: string; modelTitle: string; modelVersion: string; team: TeamMember[];
  organizationLogo?: string | null; officer?: { userId: string; fullName: string } | null;
  steps?: StepState[]; progress?: number; year?: number;
  result?: { level: "m" | "c"; score: number; enablers?: number; results?: number; kpPct?: number } | null;
}
interface CycleRow { id: string; name: string; year: number }

/** Status of the 8 steps, opened from the button at the top of a project card. */
function StepsPopover({ project }: { project: CenterProject }) {
  const steps = project.steps ?? PROJECT_STEP_TITLES.map(() => "wait" as StepState);
  const done = steps.filter((x) => x === "finish").length;
  return (
    <Popover trigger="click" placement="bottom" title={`وضعیت گام‌ها — ${done.toLocaleString("fa-IR")} از ${PROJECT_STEP_TITLES.length.toLocaleString("fa-IR")} انجام شده`} content={
      <Steps direction="vertical" size="small" current={-1} style={{ maxWidth: 260 }} items={PROJECT_STEP_TITLES.map((t, i) => ({ title: t, description: STEP_STATE_LABEL[steps[i] ?? "wait"], status: steps[i] ?? "wait" }))} />
    }>
      <Button size="small" icon={<OrderedListOutlined />}>وضعیت گام‌ها</Button>
    </Popover>
  );
}

const STATUS_LABELS: Record<string, string> = {
  draft: "آماده شروع", statement_in_progress: "تدوین اظهارنامه", submitted: "اظهارنامه دریافت شد",
  assessment_in_progress: "در حال ارزیابی", consensus: "اجماع", completed: "تکمیل‌شده", cancelled: "لغو شده",
};

/** Center-defined projects (GET/POST /center/projects); each is bound to one organization. */
export default function Projects() {
  const { cycleId = "" } = useParams();
  const [cycle, setCycle] = useState<CycleRow | null | undefined>(undefined);
  const { accessToken } = useAuth();
  const { user, ranks } = useCenter();
  const [activeOrgId, setActiveOrgId] = useState("");
  const navigate = useNavigate();
  const [form] = Form.useForm();
  const pickedLead = Form.useWatch("leadAssessorId", form) as string | undefined;
  const pickedAssessors = Form.useWatch("assessorIds", form) as string[] | undefined;
  const [rows, setRows] = useState<CenterProject[]>([]);
  const [orgs, setOrgs] = useState<CenterOrg[]>([]);
  const [people, setPeople] = useState<CenterPerson[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [editing, setEditing] = useState<CenterProject | null>(null);
  const [saving, setSaving] = useState(false);
  const [messageApi, contextHolder] = message.useMessage();

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const [projectRows, orgRows, directory, cycleRows] = await Promise.all([
        projectsService.list<CenterProject>(accessToken),
        organizationsService.listAs<CenterOrg>(accessToken),
        directoryService.list<CenterPerson>(accessToken).catch(() => [] as CenterPerson[]),
        cycleId ? projectsService.cycles<CycleRow>(accessToken) : Promise.resolve([] as CycleRow[]),
      ]);
      setCycle(cycleId ? cycleRows.find((c) => c.id === cycleId) ?? null : undefined);
      setRows(projectRows); setOrgs(orgRows); setPeople(directory);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "بارگذاری پروژه‌ها انجام نشد.");
    } finally { setLoading(false); }
  }, [accessToken, cycleId]);
  useEffect(() => { void load(); }, [load]);

  const activePeople = people.filter(person => person.isActive);
  const headOptions = activePeople.filter(person => person.roles.includes("lead_assessor"));
  const assessorOptions = activePeople.filter(person => person.roles.includes("assessor"));
  const jurorOptions = activePeople.filter(person => person.roles.includes("juror"));
  const teamLocked = !!editing && (editing.status === "completed" || editing.status === "cancelled");
  const visibleRows = rows.filter(item => item.status !== "cancelled" && (!cycle || item.year === cycle.year) && (!activeOrgId || item.organizationId === activeOrgId));

  // ---- suggested team: from the organization's award level in its latest cycle; the head may accept, change or clear it
  const teamTouched = useRef(false);
  const [suggestion, setSuggestion] = useState<{ orgName: string; award: string; leadId: string | null; assessorIds: string[] } | null>(null);
  const orgAwardOf = useCallback((orgId: string): { key: AwardKey | null; year: number | null } => {
    const done = rows.filter(r => r.organizationId === orgId && r.status === "completed" && r.result).sort((a, b) => (b.year ?? 0) - (a.year ?? 0))[0];
    return done?.result ? { key: awardKey(awardOf(done.result)), year: done.year ?? null } : { key: null, year: null };
  }, [rows]);
  const suggestFor = useCallback((orgId: string) => {
    const { key } = orgAwardOf(orgId);
    const cands = (list: CenterPerson[]) => list.map(person => ({ userId: person.userId, rank: ranks[person.userId], organizationId: person.organizationId }));
    const r = recommendTeam({ orgId, orgAward: key, leads: cands(headOptions), assessors: cands(assessorOptions) });
    const org = orgs.find(o => o.id === orgId);
    return { orgName: org?.displayName ?? "", award: key ? (AWARD_LEVELS.find(x => x.key === key)?.title ?? "") : "", ...r };
  }, [orgAwardOf, ranks, headOptions, assessorOptions, orgs]);
  const applySuggestion = (sg: { leadId: string | null; assessorIds: string[] }) => { form.setFieldsValue({ leadAssessorId: sg.leadId ?? undefined, assessorIds: sg.assessorIds }); };
  const onOrgPicked = (orgId: string) => {
    if (editing || !orgId) return;
    const sg = suggestFor(orgId);
    setSuggestion(sg);
    if (!teamTouched.current) applySuggestion(sg);
  };
  const suggestedIds = useMemo(() => new Set([suggestion?.leadId, ...(suggestion?.assessorIds ?? [])].filter(Boolean) as string[]), [suggestion]);
  const personOption = (person: CenterPerson) => ({ value: person.userId, searchText: person.fullName, label: <span><PersonName userId={person.userId} name={person.fullName} />{suggestedIds.has(person.userId) && <Tag color="green" style={{ marginInlineStart: 6 }}>توصیه‌شده</Tag>}</span> });

  const scopeLabel = cycle ? `${cycle.name}${activeOrgId ? ` · ${orgs.find(o => o.id === activeOrgId)?.displayName ?? ""}` : ""}` : activeOrgId ? `سازمان: ${orgs.find(o => o.id === activeOrgId)?.displayName ?? ""}` : "همه سازمان‌ها";
  const toExportRow = (p: CenterProject) => ({
    code: p.code, title: p.title, organizationName: p.organizationName, status: STATUS_LABELS[p.status] ?? p.status,
    officerName: p.officer?.fullName ?? "", leadName: p.team.filter(m => m.role === "lead_assessor").map(m => m.fullName).join("، "),
    assessorNames: p.team.filter(m => m.role === "assessor").map(m => m.fullName),
  });
  const exportRows = () => centerProjectsReport(visibleRows.map(toExportRow), scopeLabel);
  const exportOne = (p: CenterProject) => async () => centerProjectFullReport(await loadProjectBundle(accessToken, p.id, user?.id, STATUS_LABELS[p.status] ?? p.status));

  const closeModal = () => { setCreateOpen(false); setEditing(null); setSuggestion(null); teamTouched.current = false; form.resetFields(); };

  const submit = async (values: { organizationId: string; title: string; leadAssessorId: string; assessorIds: string[]; juryIds?: string[]; scientificIds?: string[] }) => {
    const teamChanged = !editing || teamTouched.current;
    if (!teamLocked && teamChanged && new Set([values.leadAssessorId, ...(values.assessorIds ?? [])]).size !== 4) {
      messageApi.error("سرارزیاب و سه ارزیاب باید چهار فرد متفاوت باشند."); return;
    }
    setSaving(true);
    try {
      if (editing) {
        const locked = editing.status === "completed" || editing.status === "cancelled" || !teamChanged;
        await projectsService.update(accessToken, editing.id, locked ? { title: values.title } : { title: values.title, actorId: user?.id, leadAssessorId: values.leadAssessorId, assessorIds: values.assessorIds, juryIds: values.juryIds ?? [], scientificIds: values.scientificIds ?? [] });
        messageApi.success("پروژه ذخیره شد.");
      } else {
        await projectsService.create(accessToken, { ...values, year: cycle?.year });
        messageApi.success("پروژه ایجاد شد و برای سازمان در دسترس است.");
      }
      closeModal(); await load();
    } catch (reason) {
      messageApi.error(reason instanceof Error ? reason.message : "ذخیره انجام نشد.");
    } finally { setSaving(false); }
  };

  const cancelProject = async (project: CenterProject) => {
    try {
      await projectsService.cancel(accessToken, project.id);
      messageApi.success("پروژه لغو شد."); await load();
    } catch (reason) { messageApi.error(reason instanceof Error ? reason.message : "لغو انجام نشد."); }
  };

  const openPerson = (userId: string) => navigate(`/directory/${userId}`);
  const openEdit = (project: CenterProject) => { setEditing(project); teamTouched.current = false; form.setFieldsValue({ title: project.title, organizationId: project.organizationId, leadAssessorId: project.team.find(m => m.role === "lead_assessor")?.userId, assessorIds: project.team.filter(m => m.role === "assessor").map(m => m.userId), juryIds: (project.jury ?? []).map(m => m.userId), scientificIds: (project.scientific ?? []).map(m => m.userId) }); setCreateOpen(true); };

  if (cycle === null) return <div className="page-stack"><Alert type="error" showIcon message="این دوره پیدا نشد." /><Button icon={<ArrowRightOutlined />} onClick={() => navigate("/projects")}>بازگشت به دوره‌ها</Button></div>;
  return <div className="page-stack">
    {contextHolder}
    <div><Button icon={<ArrowRightOutlined />} onClick={() => navigate("/projects")}>بازگشت به دوره‌ها</Button></div>
    <div className="page-heading"><div><Title level={2}>{cycle ? cycle.name : "پروژه‌های ارزیابی تعالی"}</Title><Text type="secondary">پرونده اصلی هر سازمان؛ سازمان‌ها اسناد خود را به همین پروژه‌ها ارسال می‌کنند.</Text></div>
      <ExportIcons className="inline-icons" onExcel={() => void runReport(exportRows, "xlsx")} onPdf={() => void runReport(exportRows, "pdf")} onWord={() => void runReport(exportRows, "docx")} />
    </div>
    <Card className="launcher-banner" bordered={false}>
      <div className="launcher-symbol"><RocketOutlined /></div>
      <div className="launcher-copy"><Title level={4}>پرونده اصلی ارزیابی تعالی</Title><Text>برای هر سازمان یک پروژه با سرارزیاب و سه ارزیاب تعریف کنید.</Text></div>
      <Space wrap>
        <Select style={{ minWidth: 220 }} showSearch optionFilterProp="label" aria-label="نمایش پروژه‌های سازمان" value={activeOrgId} onChange={setActiveOrgId}
          options={[{ value: "", label: "همه سازمان‌ها" }, ...orgs.map(o => ({ value: o.id, label: o.displayName }))]} />
        <Button type="primary" icon={<PlusOutlined />} onClick={() => setCreateOpen(true)}>ایجاد پروژه جدید</Button>
      </Space>
    </Card>
    {error && <Alert type="error" showIcon message={error} />}
    {!loading && !error && orgs.length === 0 && <Alert type="warning" showIcon message="هنوز سازمانی در مرکز ثبت نشده است؛ ابتدا سازمان را ثبت کنید." />}
    <div className="section-heading"><Title level={4}>پروژه‌های در دسترس</Title><Text type="secondary">{visibleRows.length} پروژه</Text></div>
    <DataState status={loading ? "loading" : visibleRows.length ? "success" : "empty"} emptyDescription="پروژه‌ای برای نمایش وجود ندارد.">
      <Row gutter={[16, 16]}>
        {visibleRows.map(project => <Col xs={24} md={12} xl={6} key={project.id}>
          <Card className={`project-card tone-${project.status === "completed" ? "green" : project.status === "draft" ? "yellow" : "blue"}`} hoverable>
            <div className="card-band">
            <div className="project-card-head no-corner-pad card-band-title">
              {project.organizationLogo && <Avatar className="org-logo" shape="square" size={44} src={project.organizationLogo} alt={`آرم ${project.organizationName}`} />}
              <div><Title level={5} style={{ marginTop: 0 }}>{project.title}</Title><Text type="secondary">{project.organizationName}</Text></div>
            </div>
            <div className="project-card-toolbar"><StepsPopover project={project} /><CardIconActions onEdit={() => openEdit(project)} onDelete={() => void cancelProject(project)} hideDelete={project.status !== "draft"} deleteLabel="لغو" deleteTitle="لغو پروژه" okText="لغو پروژه" deleteDescription="پروژه‌ای که هنوز آغاز نشده لغو می‌شود و از فهرست خارج می‌گردد؛ سابقه آن در سامانه می‌ماند." /></div>
            </div>
            <div className="card-main">
            <div><Text type="secondary">{project.code} · {project.modelTitle}</Text></div>
            <div style={{ margin: "8px 0" }}>
              <Space size={[4, 4]} wrap>
                {project.team.map(member => <PersonChip key={member.userId} userId={member.userId} color={member.role === "lead_assessor" ? "purple" : "blue"} name={member.fullName} suffix={member.role === "lead_assessor" ? " (سرارزیاب)" : ""} onOpen={openPerson} />)}
                {project.officer && <PersonChip userId={project.officer.userId} color="green" name={project.officer.fullName} suffix="" prefix="مسئول تعالی: " rankable={false} onOpen={openPerson} />}
              </Space>
            </div>
            <ExportIcons onExcel={() => void runReport(exportOne(project), "xlsx")} onPdf={() => void runReport(exportOne(project), "pdf")} onWord={() => void runReport(exportOne(project), "docx")} />
            <div className="project-card-bottom">
              <Button size="small" type="primary" style={{ background: "#1677ff", paddingInline: 18 }} onClick={() => navigate(`/projects/${project.id}`)}>ورود</Button>
              <Tag color={project.status === "draft" ? "default" : "processing"}>{STATUS_LABELS[project.status] ?? project.status}</Tag>
            </div>
            <Progress className="project-card-progress" percent={project.progress ?? 0} size="small" format={(v) => `${(v ?? 0).toLocaleString("fa-IR")}٪ پیشرفت`} />
            </div>
          </Card>
        </Col>)}
      </Row>
    </DataState>
    <Modal title={editing ? "ویرایش پروژه ارزیابی تعالی" : "ایجاد پروژه ارزیابی تعالی"} open={createOpen} onCancel={() => closeOrConfirm(form, closeModal)} onOk={() => form.submit()} okText="ذخیره" cancelText="انصراف" confirmLoading={saving} destroyOnClose>
      <Form form={form} layout="vertical" onFinish={submit} onValuesChange={(changed) => { if ("leadAssessorId" in changed || "assessorIds" in changed || "juryIds" in changed || "scientificIds" in changed) teamTouched.current = true; }}>
        <Form.Item name="organizationId" label="سازمان" rules={[{ required: true, message: "سازمان را انتخاب کنید." }]}>
          <Select showSearch optionFilterProp="label" placeholder="انتخاب سازمان" disabled={!!editing} onChange={(v: string) => { teamTouched.current = false; onOrgPicked(v); }} options={orgs.filter(item => item.status === "active").map(item => ({ value: item.id, label: item.displayName }))} />
        </Form.Item>
        <Form.Item name="title" label="عنوان پروژه" rules={[{ required: true, whitespace: true, message: "عنوان پروژه را وارد کنید." }]}>
          <Input placeholder="عنوان پرونده ارزیابی" />
        </Form.Item>
        <Card size="small" title={<Space><TeamOutlined />{editing ? "تیم ارزیابی و کمیته‌ها" : "تخصیص تیم ارزیابی"}</Space>} className="content-card">
          {teamLocked && <Alert type="info" showIcon style={{ marginBottom: 8 }} message="تیم و کمیته‌های پروژهٔ پایان‌یافته یا لغوشده قابل تغییر نیست." />}
          <Alert type="warning" showIcon message="تخصیص چهار فرد متفاوت الزامی است" description="یک سرارزیاب و دقیقاً سه ارزیاب از دایرکتوری مرکز انتخاب شود." />
          {!editing && suggestion && <Alert type="success" showIcon style={{ marginTop: 8 }} message="توصیهٔ خودکار تیم"
            description={`بر پایهٔ ${suggestion.award ? `سطح جایزهٔ «${suggestion.orgName}» در آخرین دورهٔ ارزیابی (${suggestion.award})` : `نبودن سابقهٔ جایزه برای «${suggestion.orgName}»`}، ارزیابان و سرارزیابی با رتبهٔ مناسب پیشنهاد شدند. پذیرفتن پیشنهاد اختیاری است؛ هر انتخاب را می‌توانید تغییر دهید.`}
            action={<Space direction="vertical" size={4}><Button size="small" onClick={() => { teamTouched.current = false; applySuggestion(suggestion); }}>اعمال پیشنهاد</Button><Button size="small" onClick={() => { teamTouched.current = true; form.setFieldsValue({ leadAssessorId: undefined, assessorIds: [] }); }}>پاک کردن انتخاب</Button></Space>} />}
          <Form.Item name="leadAssessorId" label="سرارزیاب" rules={[{ required: !editing, message: "سرارزیاب را انتخاب کنید." }]}>
            <Select showSearch disabled={teamLocked} optionFilterProp="searchText" placeholder="انتخاب سرارزیاب" onChange={(v: string) => { const cur = (form.getFieldValue("assessorIds") as string[] | undefined) ?? []; if (cur.includes(v)) form.setFieldValue("assessorIds", cur.filter((x) => x !== v)); }} options={headOptions.filter(person => !(pickedAssessors ?? []).includes(person.userId)).map(personOption)} />
          </Form.Item>
          <Form.Item name="assessorIds" label="سه ارزیاب" rules={[{ required: !editing, type: "array", min: editing ? 0 : 3, max: 3, message: "دقیقاً سه ارزیاب انتخاب کنید." }]}>
            <Select mode="multiple" maxCount={3} disabled={teamLocked} showSearch optionFilterProp="searchText" placeholder="انتخاب سه ارزیاب" options={assessorOptions.filter(person => person.userId !== pickedLead).map(personOption)} />
          </Form.Item>
          <Form.Item name="juryIds" label="کمیتهٔ داوران (سه داور)" extra={jurorOptions.length ? undefined : "هنوز کاربری با نقش «داور» تعریف نشده است؛ از بخش کاربران نقش داور را اختصاص دهید."}
            rules={[{ validator: async (_, v: string[] | undefined) => { if (v && v.length > 0 && v.length !== 3) throw new Error("دقیقاً سه داور انتخاب کنید."); } }]}>
            <Select mode="multiple" maxCount={3} disabled={teamLocked} showSearch optionFilterProp="searchText" placeholder="انتخاب سه داور" options={jurorOptions.map(personOption)} />
          </Form.Item>
          <Form.Item name="scientificIds" label="کمیتهٔ علمی (سه نفر)"
            rules={[{ validator: async (_, v: string[] | undefined) => { if (v && v.length > 0 && v.length !== 3) throw new Error("دقیقاً سه نفر برای کمیتهٔ علمی انتخاب کنید."); } }]}>
            <Select mode="multiple" maxCount={3} disabled={teamLocked} showSearch optionFilterProp="searchText" placeholder="انتخاب سه عضو" options={activePeople.map(personOption)} />
          </Form.Item>
        </Card>
      </Form>
    </Modal>
  </div>;
}

interface RosterPerson {
  id: string; userId: string; directoryCode: string; fullName: string; email: string | null;
  directoryType: string; specialties: string[]; qualificationStatus: string; isActive: boolean; roles: string[];
}
interface RosterProject { status: string; team: { userId: string }[] }

const QUALIFICATION_LABELS: Record<string, string> = { pending: "در انتظار", qualified: "تأییدشده", suspended: "معلق", expired: "منقضی" };

/** Read-only roster of assessors/lead assessors; people are managed in «دایرکتوری» (/directory). */
export function AssessorDirectory() {
  const { accessToken } = useAuth();
  const [people, setPeople] = useState<RosterPerson[]>([]);
  const [projects, setProjects] = useState<RosterProject[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      setError("");
      try {
        const [rows, projectRows] = await Promise.all([
          directoryService.list<RosterPerson>(accessToken, { type: "assessor" }),
          projectsService.list<RosterProject>(accessToken).catch(() => [] as RosterProject[]),
        ]);
        if (!cancelled) { setPeople(rows); setProjects(projectRows); }
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : "بارگذاری دایرکتوری ناموفق بود.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [accessToken]);

  const countProjects = (userId: string, completedOnly: boolean) =>
    projects.filter(project => project.team.some(member => member.userId === userId) && (!completedOnly || project.status === "completed")).length;
  const isLead = (person: RosterPerson) => person.roles.includes("lead_assessor");
  const isAssessor = (person: RosterPerson) => person.roles.includes("assessor");
  const active = people.filter(person => person.isActive);

  const columns: ColumnsType<RosterPerson> = [
    { title: "نام و نام خانوادگی", dataIndex: "fullName", render: (value: string) => <Space><UserOutlined />{value}</Space> },
    { title: "شناسه", dataIndex: "directoryCode" },
    { title: "نقش‌های مجاز", dataIndex: "roles", render: (_: string[], person) => <Space wrap>
      {isAssessor(person) && <Tag color="blue">ارزیاب</Tag>}
      {isLead(person) && <Tag color="purple">سرارزیاب</Tag>}
      {!isAssessor(person) && !isLead(person) && <Tag>بدون نقش</Tag>}
    </Space> },
    { title: "حوزه تخصصی", dataIndex: "specialties", render: (value: string[]) => (value ?? []).join("، ") || "—" },
    { title: "صلاحیت", dataIndex: "qualificationStatus", render: (value: string) => QUALIFICATION_LABELS[value] ?? value },
    { title: "پروژه‌ها", render: (_: unknown, person) => `${countProjects(person.userId, false)} (تکمیل‌شده: ${countProjects(person.userId, true)})` },
    { title: "وضعیت", dataIndex: "isActive", render: (value: boolean) => <Tag color={value ? "success" : "default"}>{value ? "فعال" : "غیرفعال"}</Tag> },
  ];
  return <div className="page-stack">
    <div className="page-heading"><div><Title level={2}>دایرکتوری ارزیابان و سرارزیابان</Title><Text type="secondary">مرجع انتخاب اعضای تیم برای پروژه‌های ارزیابی تعالی (برای افزودن یا ویرایش افراد به صفحه «دایرکتوری» بروید)</Text></div></div>
    {error && <Alert type="error" showIcon message="خطا در بارگذاری" description={error} />}
    <Row gutter={[16, 16]}>
      <Col xs={12} md={6}><Card className="metric-card"><Statistic title="کل افراد" value={people.length} prefix={<TeamOutlined />} /></Card></Col>
      <Col xs={12} md={6}><Card className="metric-card"><Statistic title="افراد فعال" value={active.length} /></Card></Col>
      <Col xs={12} md={6}><Card className="metric-card"><Statistic title="ارزیابان فعال" value={active.filter(isAssessor).length} /></Card></Col>
      <Col xs={12} md={6}><Card className="metric-card"><Statistic title="سرارزیابان فعال" value={active.filter(isLead).length} /></Card></Col>
    </Row>
    <Card className="content-card" title="فهرست افراد">
      <Table rowKey="id" loading={loading} columns={columns} dataSource={people} locale={{ emptyText: "هنوز فردی در دایرکتوری ارزیابان ثبت نشده است." }} pagination={{ pageSize: 8, hideOnSinglePage: true }} scroll={{ x: 760 }} />
    </Card>
  </div>;
}

/** A person's name on a project card; opens that person's profile. */
function PersonChip({ userId, color, name, suffix, prefix = "", rankable = true, onOpen }: { userId: string; color: string; name: string; suffix: string; prefix?: string; rankable?: boolean; onOpen: (userId: string) => void }) {
  return <Tag color={color} className="team-chip" role="link" tabIndex={0} aria-label={`پروفایل ${prefix}${name}${suffix}`} onClick={() => onOpen(userId)} onKeyDown={event => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); onOpen(userId); } }}>{prefix}<PersonName userId={userId} name={name} rankable={rankable} />{suffix}</Tag>;
}
