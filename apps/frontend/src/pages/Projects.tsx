import { useState } from "react";
import { Alert, Button, Card, Col, Form, Input, Modal, Popconfirm, Progress, Row, Select, Space, Statistic, Table, Tag, Tooltip, Typography, message } from "antd";
import type { ColumnsType } from "antd/es/table";
import { ArrowDownOutlined, ArrowLeftOutlined, ArrowUpOutlined, DeleteOutlined, EditOutlined, HolderOutlined, PlusOutlined, RocketOutlined, TeamOutlined, UserOutlined } from "@ant-design/icons";
import { useNavigate } from "react-router";
import { organizations, projects } from "../data/mock";
import type { Project } from "../data/mock";
import DataState from "../components/common/DataState";

const { Title, Text } = Typography;

type DirectoryPerson = {
  id: string;
  name: string;
  email: string;
  roles: string[];
  specialties: string;
  status: "فعال" | "غیرفعال";
  completedProjects: number;
};

const directoryPeople: DirectoryPerson[] = [
  { id: "AS-001", name: "دکتر سارا احمدی", email: "s.ahmadi@example.test", roles: ["ارزیاب", "سرارزیاب"], specialties: "راهبرد، رهبری", status: "فعال", completedProjects: 12 },
  { id: "AS-002", name: "مهندس علی رضایی", email: "a.rezaei@example.test", roles: ["ارزیاب"], specialties: "فرآیندها، نتایج", status: "فعال", completedProjects: 8 },
  { id: "AS-003", name: "دکتر مریم کریمی", email: "m.karimi@example.test", roles: ["ارزیاب", "سرارزیاب"], specialties: "سرمایه انسانی، فرهنگ", status: "فعال", completedProjects: 15 },
  { id: "AS-004", name: "مهندس رضا موسوی", email: "r.mousavi@example.test", roles: ["ارزیاب"], specialties: "مشتریان، ذی‌نفعان", status: "فعال", completedProjects: 6 },
  { id: "AS-005", name: "دکتر نرگس محمدی", email: "n.mohammadi@example.test", roles: ["سرارزیاب"], specialties: "رهبری، راهبرد", status: "فعال", completedProjects: 10 },
  { id: "AS-006", name: "مهندس امیر حیدری", email: "a.heydari@example.test", roles: ["ارزیاب"], specialties: "عملیات، تحول", status: "غیرفعال", completedProjects: 3 },
];

export default function Projects() {
  const navigate = useNavigate();
  const [form] = Form.useForm();
  const [projectRows, setProjectRows] = useState<Project[]>(projects);
  const [createOpen, setCreateOpen] = useState(false);
  const [editingProjectId, setEditingProjectId] = useState<string | null>(null);
  const [draggedProjectId, setDraggedProjectId] = useState<string | null>(null);
  const [messageApi, contextHolder] = message.useMessage();

  const activePeople = directoryPeople.filter(person => person.status === "فعال");
  const headOptions = activePeople.filter(person => person.roles.includes("سرارزیاب"));
  const assessorOptions = activePeople.filter(person => person.roles.includes("ارزیاب"));

  const createProject = (values: { organizationId: string; title: string; model: string; leadAssessorId: string; assessorIds: string[] }) => {
    if (!editingProjectId) {
      const chosen = [values.leadAssessorId, ...values.assessorIds];
      if (new Set(chosen).size !== 4) { messageApi.error("سرارزیاب و سه ارزیاب باید چهار فرد متفاوت باشند."); return; }
    }
    const organization = organizations.find(item => item.id === values.organizationId);
    if (!organization) return;
    const project: Project = {
      id: `PRJ-DEMO-${String(projectRows.length + 1).padStart(3, "0")}`,
      name: values.title,
      organization: organization.name,
      model: values.model,
      progress: 0,
      status: "آماده شروع",
      updatedAt: "امروز",
    };
    if (editingProjectId) {
      setProjectRows(current => current.map(item => item.id === editingProjectId ? { ...item, name: values.title, organization: organization.name, model: values.model } : item));
      messageApi.success("اطلاعات پروژه در پیش‌نمایش ویرایش شد.");
    } else { setProjectRows(current => [project, ...current]); messageApi.success("پروژه در پیش‌نمایش به فهرست اضافه شد؛ ذخیره دائمی هنوز فعال نیست."); }
    setCreateOpen(false); setEditingProjectId(null); form.resetFields();
  };

  const openEditProject = (project: Project) => { const organization = organizations.find(item => item.name === project.organization); setEditingProjectId(project.id); form.setFieldsValue({ organizationId: organization?.id, title: project.name, model: project.model }); setCreateOpen(true); };
  const deleteProject = (id: string) => { setProjectRows(current => current.filter(item => item.id !== id)); messageApi.success("پروژه از فهرست پیش‌نمایش حذف شد."); };
  const moveProject = (id: string, direction: -1 | 1) => { setProjectRows(current => { const index=current.findIndex(item=>item.id===id), target=index+direction; if(index<0||target<0||target>=current.length)return current; const next=[...current]; [next[index],next[target]]=[next[target],next[index]]; return next; }); };
  const dropProject = (targetId: string) => { if(!draggedProjectId||draggedProjectId===targetId)return; setProjectRows(current=>{const from=current.findIndex(item=>item.id===draggedProjectId),to=current.findIndex(item=>item.id===targetId); if(from<0||to<0)return current; const next=[...current]; const [moved]=next.splice(from,1); next.splice(to,0,moved); return next;}); setDraggedProjectId(null); };

  return <div className="page-stack">
    {contextHolder}
    <div className="page-heading"><div><Title level={2}>پروژه‌های ارزیابی تعالی</Title><Text type="secondary">پرونده اصلی هر سازمان و پیگیری یکپارچه مراحل ارزیابی</Text></div><Tag color="blue">پیش‌نمایش تعاملی</Tag></div>
    <Card className="launcher-banner" bordered={false}>
      <div className="launcher-symbol"><RocketOutlined /></div>
      <div className="launcher-copy"><Title level={4}>پرونده اصلی ارزیابی تعالی</Title><Text>تدوین اظهارنامه و اجرای ارزیابی در فضاهای کاری تخصصی همین پرونده انجام می‌شود؛ خروجی تأییدشده به مرحله متناظر متصل خواهد شد.</Text></div>
      <Button type="primary" icon={<PlusOutlined />} onClick={() => setCreateOpen(true)}>ایجاد پروژه جدید</Button>
    </Card>
    <Alert type="info" showIcon message="پیش‌نمایش ایجاد پروژه و تخصیص تیم" description="فهرست سازمان‌ها و دایرکتوری افراد در این نسخه نمونه هستند. ثبت پروژه در این صفحه فقط در حافظه رابط کاربری انجام می‌شود و هنوز به API یا PostgreSQL متصل نیست." />
    <div className="section-heading"><Title level={4}>پروژه‌های در دسترس</Title><Text type="secondary">{projectRows.length} پروژه نمونه</Text></div>
    <DataState status={projectRows.length ? "success" : "empty"} emptyDescription="پروژه‌ای برای نمایش وجود ندارد.">
      <Row gutter={[16, 16]}>
        {projectRows.map(project => <Col xs={24} md={12} xl={6} key={project.id}>
          <Card className="project-card" hoverable onDragOver={event => event.preventDefault()} onDrop={() => dropProject(project.id)} onPointerUp={() => dropProject(project.id)} style={{ opacity: draggedProjectId === project.id ? 0.55 : 1 }}>
            <div className="project-card-top"><Space size={4}><Tooltip title="برای جابه‌جایی، دستگیره را بگیرید و روی کارت مقصد رها کنید"><Button type="text" size="small" aria-label={`گرفتن پروژه ${project.name} برای جابه‌جایی`} icon={<HolderOutlined />} draggable onPointerDown={() => setDraggedProjectId(project.id)} onPointerCancel={() => setDraggedProjectId(null)} onDragStart={event => { setDraggedProjectId(project.id); event.dataTransfer.effectAllowed = "move"; event.dataTransfer.setData("text/plain", project.id); }} onDragEnd={() => setDraggedProjectId(null)} style={{ cursor: "grab", touchAction: "none" }} /></Tooltip><Tag color="geekblue">{project.model}</Tag></Space><Text type="secondary">{project.id}</Text></div>
            <Title level={5}>{project.name}</Title><Text type="secondary">{project.organization}</Text>
            <div className="project-progress-label"><Text type="secondary">پیشرفت گردش کار اصلی</Text><Text strong>{project.progress}٪</Text></div>
            <div role="progressbar" aria-label={`پیشرفت پروژه ${project.name}`} aria-valuenow={project.progress} aria-valuemin={0} aria-valuemax={100}><Progress percent={project.progress} showInfo={false} aria-hidden="true" /></div>
            <div className="project-card-bottom"><Tag color={project.status === "در حال اجرا" ? "processing" : project.status === "در انتظار ارزیابی" ? "success" : "default"}>{project.status}</Tag><Button type="link" aria-label={`مشاهده پرونده ${project.name}`} onClick={() => navigate(`/projects/${project.id}`)}>مشاهده پرونده <ArrowLeftOutlined /></Button></div>
            <Space wrap className="project-card-actions">
              <Tooltip title="انتقال به بالا"><Button size="small" aria-label={`انتقال پروژه ${project.name} به بالا`} icon={<ArrowUpOutlined />} disabled={projectRows[0]?.id === project.id} onClick={() => moveProject(project.id, -1)} /></Tooltip>
              <Tooltip title="انتقال به پایین"><Button size="small" aria-label={`انتقال پروژه ${project.name} به پایین`} icon={<ArrowDownOutlined />} disabled={projectRows[projectRows.length - 1]?.id === project.id} onClick={() => moveProject(project.id, 1)} /></Tooltip>
              <Button size="small" aria-label="ویرایش" icon={<EditOutlined />} onClick={() => openEditProject(project)}>ویرایش</Button>
              <Popconfirm title="حذف پروژه" description="آیا از حذف این پروژه از فهرست پیش‌نمایش مطمئن هستید؟" okText="حذف" cancelText="انصراف" onConfirm={() => deleteProject(project.id)}><Button danger size="small" aria-label="حذف" icon={<DeleteOutlined />}>حذف</Button></Popconfirm>
            </Space>
          </Card>
        </Col>)}
      </Row>
    </DataState>
    <Modal title={editingProjectId ? "ویرایش پروژه ارزیابی تعالی" : "ایجاد پروژه ارزیابی تعالی"} open={createOpen} onCancel={() => { setCreateOpen(false); setEditingProjectId(null); form.resetFields(); }} onOk={() => form.submit()} okText={editingProjectId ? "ذخیره تغییرات" : "ایجاد در پیش‌نمایش"} cancelText="انصراف" width={720}>
      <Form form={form} layout="vertical" onFinish={createProject} initialValues={{ model: "الگوی تعالی سازمانی ۱۴۰۴" }}>
        <Form.Item name="organizationId" label="سازمان" rules={[{ required: true, message: "سازمان را انتخاب کنید." }]}>
          <Select showSearch optionFilterProp="label" placeholder="انتخاب سازمان" options={organizations.filter(item => item.status === "فعال").map(item => ({ value: item.id, label: item.name }))} />
        </Form.Item>
        <Form.Item name="title" label="عنوان پروژه" rules={[{ required: true, whitespace: true, message: "عنوان پروژه را وارد کنید." }]}>
          <Input placeholder="عنوان پرونده ارزیابی" />
        </Form.Item>
        <Form.Item name="model" label="مدل تعالی مرجع" rules={[{ required: true }]}>
          <Select options={[{ value: "الگوی تعالی سازمانی ۱۴۰۴", label: "الگوی تعالی سازمانی ۱۴۰۴" }, { value: "EFQM 2025", label: "EFQM 2025" }, { value: "EFQM 2020", label: "EFQM 2020" }]} />
        </Form.Item>
        {!editingProjectId && <Card size="small" title={<Space><TeamOutlined />تخصیص تیم ارزیابی</Space>} className="content-card">
          <Alert type="warning" showIcon message="تخصیص چهار فرد متفاوت الزامی است" description="یک سرارزیاب و دقیقاً سه ارزیاب فعال باید از دایرکتوری انتخاب شوند." />
          <Form.Item name="leadAssessorId" label="سرارزیاب" rules={[{ required: true, message: "سرارزیاب را انتخاب کنید." }]}>
            <Select showSearch optionFilterProp="label" placeholder="انتخاب سرارزیاب" options={headOptions.map(person => ({ value: person.id, label: person.name }))} />
          </Form.Item>
          <Form.Item name="assessorIds" label="سه ارزیاب" rules={[{ required: true, type: "array", min: 3, max: 3, message: "دقیقاً سه ارزیاب انتخاب کنید." }]}>
            <Select mode="multiple" maxCount={3} showSearch optionFilterProp="label" placeholder="انتخاب سه ارزیاب" options={assessorOptions.map(person => ({ value: person.id, label: person.name }))} />
          </Form.Item>
          <Text type="secondary">برای جلوگیری از تکرار، سرارزیاب نباید در فهرست سه ارزیاب انتخاب شود.</Text>
        </Card>}
      </Form>
    </Modal>
  </div>;
}

export function AssessorDirectory() {
  const columns: ColumnsType<DirectoryPerson> = [
    { title: "نام و نام خانوادگی", dataIndex: "name", render: (value: string) => <Space><UserOutlined />{value}</Space> },
    { title: "شناسه", dataIndex: "id" },
    { title: "نقش‌های مجاز", dataIndex: "roles", render: (roles: string[]) => <Space wrap>{roles.map(role => <Tag color={role === "سرارزیاب" ? "purple" : "blue"} key={role}>{role}</Tag>)}</Space> },
    { title: "حوزه تخصصی", dataIndex: "specialties" },
    { title: "پروژه‌های تکمیل‌شده", dataIndex: "completedProjects" },
    { title: "وضعیت", dataIndex: "status", render: (status: string) => <Tag color={status === "فعال" ? "success" : "default"}>{status}</Tag> },
  ];
  return <div className="page-stack">
    <div className="page-heading"><div><Title level={2}>دایرکتوری ارزیابان و سرارزیابان</Title><Text type="secondary">مرجع انتخاب اعضای تیم برای پروژه‌های ارزیابی تعالی</Text></div><Tag color="blue">اطلاعات نمونه</Tag></div>
    <Alert type="info" showIcon message="دایرکتوری نمایشی" description="اطلاعات این فهرست آزمایشی است. مدیریت واقعی صلاحیت‌ها، ظرفیت کاری، سوابق و حساب کاربران پس از طراحی و اتصال Backend فعال می‌شود." />
    <Row gutter={[16, 16]}>
      <Col xs={12} md={6}><Card className="metric-card"><Statistic title="کل افراد" value={directoryPeople.length} prefix={<TeamOutlined />} /></Card></Col>
      <Col xs={12} md={6}><Card className="metric-card"><Statistic title="افراد فعال" value={activePeopleCount()} /></Card></Col>
      <Col xs={12} md={6}><Card className="metric-card"><Statistic title="ارزیابان فعال" value={directoryPeople.filter(person => person.status === "فعال" && person.roles.includes("ارزیاب")).length} /></Card></Col>
      <Col xs={12} md={6}><Card className="metric-card"><Statistic title="سرارزیابان فعال" value={headOptionsCount()} /></Card></Col>
    </Row>
    <Card className="content-card" title="فهرست افراد">
      <Table rowKey="id" columns={columns} dataSource={directoryPeople} pagination={{ pageSize: 8, hideOnSinglePage: true }} scroll={{ x: 760 }} />
    </Card>
  </div>;
}

function activePeopleCount() { return directoryPeople.filter(person => person.status === "فعال").length; }
function headOptionsCount() { return directoryPeople.filter(person => person.status === "فعال" && person.roles.includes("سرارزیاب")).length; }
