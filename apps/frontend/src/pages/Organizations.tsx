import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Alert, Avatar, Button, Card, Empty, Form, Input, Modal, Popconfirm, Select, Space, Table, Tag, Tooltip, Typography, Upload, message } from "antd";
import type { InputRef } from "antd/es/input";
import { DeleteOutlined, EditOutlined, PlusOutlined, SearchOutlined, UploadOutlined } from "@ant-design/icons";
import type { ColumnsType } from "antd/es/table";
import { useNavigate } from "react-router";
import { useAuth } from "../auth/AuthProvider";
import { apiRequest } from "../lib/api";
import DataState from "../components/common/DataState";

const { Title, Text } = Typography;

export interface CenterOrganization {
  id: string; code: string; legalName: string; displayName: string; status: string; projectCount: number;
  industry?: string | null; sizeCategory?: "small" | "medium" | "large" | null;
  logo?: string | null; excellenceOfficer?: { userId: string; fullName: string } | null; registeredYear?: number;
}
interface OfficerOption { userId: string; fullName: string; directoryType: string; isActive: boolean; roles: string[] }

/** Shrinks a logo to at most 200px and returns it as a PNG data URL (kept small because it is stored with the organization). */
function logoToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("فایل خوانده نشد."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("فایل تصویر معتبر نیست."));
      img.onload = () => {
        const k = Math.min(1, 200 / Math.max(img.width, img.height)), c = document.createElement("canvas");
        c.width = Math.max(1, Math.round(img.width * k)); c.height = Math.max(1, Math.round(img.height * k));
        c.getContext("2d")?.drawImage(img, 0, 0, c.width, c.height);
        try { resolve(c.toDataURL("image/png")); } catch (e) { reject(e); }
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export const SIZE_LABELS: Record<string, string> = { small: "کوچک", medium: "متوسط", large: "بزرگ" };

function normalizeSearchText(value: string) {
  return value.normalize("NFKC").replace(/[يى]/g, "ی").replace(/ك/g, "ک").replace(/\u200c/g, " ").replace(/\s+/g, " ").trim().toLocaleLowerCase("fa");
}

const baseColumns: ColumnsType<CenterOrganization> = [
  { title: "آرم", dataIndex: "logo", key: "logo", width: 70, responsive: ["lg"], render: (value?: string | null, row?: CenterOrganization) => value ? <Avatar shape="square" src={value} alt={`آرم ${row?.displayName ?? ""}`} /> : "—" },
  { title: "شناسه", dataIndex: "code", key: "code", width: 130 },
  { title: "نام سازمان", dataIndex: "displayName", key: "displayName", width: 220, render: (value: string) => <Text strong>{value}</Text> },
  { title: "نام حقوقی", dataIndex: "legalName", key: "legalName", width: 200, responsive: ["md"] },
  { title: "صنعت", dataIndex: "industry", key: "industry", width: 160, responsive: ["lg"], render: (value?: string | null) => value || "—" },
  { title: "اندازه", dataIndex: "sizeCategory", key: "sizeCategory", width: 100, responsive: ["lg"], render: (value?: string | null) => (value && SIZE_LABELS[value]) || "—" },
  { title: "مسئول تعالی", key: "officer", width: 160, responsive: ["lg"], render: (_: unknown, row: CenterOrganization) => row.excellenceOfficer?.fullName ?? "—" },
  { title: "پروژه‌ها", dataIndex: "projectCount", key: "projectCount", width: 100, align: "center", responsive: ["lg"] },
  { title: "وضعیت", dataIndex: "status", key: "status", width: 100, responsive: ["lg"], render: (value: string) => <Tag color={value === "active" ? "success" : "default"}>{value === "active" ? "فعال" : "غیرفعال"}</Tag> },
];

/** Organizations registered in the Center (GET/POST /center/organizations). */
export default function Organizations() {
  const { accessToken } = useAuth();
  const [query, setQuery] = useState("");
  const [rows, setRows] = useState<CenterOrganization[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [editing, setEditing] = useState<CenterOrganization | null>(null);
  const [saving, setSaving] = useState(false);
  const [officers, setOfficers] = useState<OfficerOption[]>([]);
  const [logo, setLogo] = useState("");
  const [form] = Form.useForm();
  const [messageApi, contextHolder] = message.useMessage();
  const searchInputRef = useRef<InputRef>(null);
  const navigate = useNavigate();
  const normalizedQuery = normalizeSearchText(query);

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try { setRows(await apiRequest<CenterOrganization[]>("/center/organizations", accessToken)); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "بارگذاری سازمان‌ها انجام نشد."); }
    finally { setLoading(false); }
  }, [accessToken]);
  useEffect(() => { void load(); }, [load]);
  useEffect(() => {
    if (!createOpen) return;
    apiRequest<OfficerOption[]>("/center/directory", accessToken).then(list => setOfficers(list.filter(p => p.isActive && (p.roles.includes("excellence_officer") || p.directoryType === "excellence_officer")))).catch(() => setOfficers([]));
  }, [createOpen, accessToken]);

  const filtered = useMemo(() => rows.filter(item =>
    [item.displayName, item.legalName, item.code].some(value => normalizeSearchText(value).includes(normalizedQuery)),
  ), [rows, normalizedQuery]);

  const openEdit = (o: CenterOrganization) => {
    setEditing(o); setLogo(o.logo ?? "");
    form.setFieldsValue({ displayName: o.displayName, code: o.code, legalName: o.legalName === o.displayName ? "" : o.legalName, industry: o.industry ?? "", sizeCategory: o.sizeCategory ?? undefined, excellenceOfficerId: o.excellenceOfficer?.userId });
    setCreateOpen(true);
  };
  const closeModal = () => { setCreateOpen(false); setEditing(null); setLogo(""); form.resetFields(); };
  const remove = async (o: CenterOrganization) => {
    try { await apiRequest(`/center/organizations/${o.id}`, accessToken, { method: "DELETE" }); messageApi.success("سازمان حذف شد."); await load(); }
    catch (reason) { messageApi.error(reason instanceof Error ? reason.message : "حذف سازمان انجام نشد."); }
  };
  const columns: ColumnsType<CenterOrganization> = [...baseColumns, {
    title: "عملیات", key: "actions", width: 110,
    render: (_: unknown, row: CenterOrganization) => (
      <Space size={4} onClick={event => event.stopPropagation()} onKeyDown={event => event.stopPropagation()}>
        <Tooltip title="ویرایش"><Button type="text" size="small" icon={<EditOutlined />} aria-label={`ویرایش ${row.displayName}`} onClick={() => openEdit(row)} /></Tooltip>
        <Popconfirm title="حذف سازمان" description={`«${row.displayName}» حذف شود؟`} okText="حذف" cancelText="انصراف" okButtonProps={{ danger: true }} onConfirm={() => void remove(row)}>
          <Tooltip title="حذف"><Button type="text" size="small" danger icon={<DeleteOutlined />} aria-label={`حذف ${row.displayName}`} /></Tooltip>
        </Popconfirm>
      </Space>),
  }];

  const saveOrganization = async (values: { code: string; displayName: string; legalName?: string; industry?: string; sizeCategory?: string; excellenceOfficerId?: string }) => {
    setSaving(true);
    try {
      const body = {
        code: values.code.trim(), displayName: values.displayName.trim(), legalName: values.legalName?.trim() || undefined,
        industry: values.industry?.trim() || undefined, sizeCategory: values.sizeCategory || undefined,
        logo: logo || undefined, excellenceOfficerId: values.excellenceOfficerId || undefined,
      };
      if (editing) {
        await apiRequest(`/center/organizations/${editing.id}`, accessToken, { method: "PATCH", body: { ...body, legalName: values.legalName?.trim() ?? "", industry: values.industry?.trim() ?? "", sizeCategory: values.sizeCategory ?? "", logo, excellenceOfficerId: values.excellenceOfficerId ?? "" } });
        messageApi.success("مشخصات سازمان ذخیره شد.");
      } else {
        await apiRequest("/center/organizations", accessToken, { method: "POST", body });
        messageApi.success("سازمان ثبت شد و برای تعریف پروژه در دسترس است.");
      }
      closeModal(); await load();
    } catch (reason) {
      messageApi.error(reason instanceof Error ? reason.message : "ذخیرهٔ سازمان انجام نشد.");
    } finally { setSaving(false); }
  };

  return <div className="page-stack">
    {contextHolder}
    <div className="page-heading"><div><Title level={2}>سازمان‌ها</Title><Text type="secondary">فهرست سازمان‌های ثبت‌شده در مرکز تعالی سازمانی</Text></div><Space>
      <Button type="primary" icon={<PlusOutlined />} onClick={() => { setEditing(null); form.resetFields(); setLogo(""); setCreateOpen(true); }}>تعریف سازمان جدید</Button>
    </Space></div>
    {error && <Alert type="error" showIcon message={error} />}
    <Card className="content-card">
      <div className="table-toolbar">
        <Text strong>فهرست سازمان‌ها <Text type="secondary"><span aria-live="polite" aria-atomic="true">({filtered.length} مورد)</span></Text></Text>
        <Input ref={searchInputRef} allowClear prefix={<SearchOutlined />} aria-label="جست‌وجو در سازمان‌ها" placeholder="جست‌وجو در نام، شناسه یا نام حقوقی" value={query} onChange={event => setQuery(event.target.value)} />
      </div>
      {loading || filtered.length ? <DataState status={loading ? "loading" : "success"}>
        <div className="table-scroll-region" role="region" aria-label="جدول سازمان‌ها" tabIndex={0}>
          <Table rowKey="id" columns={columns} dataSource={filtered} onRow={record => ({
            tabIndex: 0,
            "aria-label": `مشاهده جزئیات ${record.displayName}`,
            style: { cursor: "pointer" },
            onClick: () => navigate(`/organizations/${record.id}`),
            onKeyDown: event => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); navigate(`/organizations/${record.id}`); } },
          })} pagination={{ pageSize: 10, showSizeChanger: false, showTotal: total => "مجموع " + total + " سازمان" }} />
        </div>
      </DataState> : <div className="data-state data-state-empty" role="status" aria-live="polite">
        <Empty description={rows.length ? "سازمانی با این مشخصات پیدا نشد." : "هنوز سازمانی ثبت نشده است."} />
        {rows.length > 0 && <Button type="link" onClick={() => { searchInputRef.current?.focus(); setQuery(""); }}>پاک کردن جست‌وجو</Button>}
      </div>}
    </Card>
    <Modal title={editing ? "ویرایش سازمان" : "تعریف سازمان جدید"} open={createOpen} onCancel={closeModal} onOk={() => form.submit()} okText={editing ? "ذخیره" : "ثبت سازمان"} cancelText="انصراف" confirmLoading={saving} destroyOnClose>
      <Form form={form} layout="vertical" onFinish={saveOrganization}>
        <Form.Item name="displayName" label="نام سازمان" rules={[{ required: true, whitespace: true, message: "نام سازمان را وارد کنید." }, { max: 180, message: "نام سازمان حداکثر ۱۸۰ نویسه باشد." }]}>
          <Input maxLength={180} placeholder="نام کامل سازمان" />
        </Form.Item>
        <Form.Item name="code" label="شناسه (کد) سازمان" rules={[{ required: true, whitespace: true, message: "شناسه سازمان را وارد کنید." }, { pattern: /^[A-Za-z0-9][A-Za-z0-9_-]*$/, message: "فقط حروف لاتین، عدد، خط تیره و زیرخط." }]}>
          <Input dir="ltr" maxLength={64} placeholder="ORG-001" />
        </Form.Item>
        <Form.Item name="legalName" label="نام حقوقی (اختیاری)"><Input maxLength={300} /></Form.Item>
        <Form.Item name="industry" label="صنعت (اختیاری)"><Input maxLength={120} placeholder="مثلاً فناوری اطلاعات" /></Form.Item>
        <Form.Item label="آرم یا لوگوی سازمان (اختیاری)" extra="در کارت پروژه‌های این سازمان، قبل از عنوان نمایش داده می‌شود.">
          <Space align="center">
            {logo && <Avatar shape="square" size={48} src={logo} alt="پیش‌نمایش آرم" />}
            <Upload accept="image/png,image/jpeg,image/webp" maxCount={1} showUploadList={false}
              beforeUpload={file => { void logoToDataUrl(file).then(setLogo).catch((e: unknown) => messageApi.error(e instanceof Error ? e.message : "آرم بارگذاری نشد.")); return false; }}>
              <Button icon={<UploadOutlined />}>{logo ? "تغییر آرم" : "بارگذاری آرم"}</Button>
            </Upload>
            {logo && <Tooltip title="حذف آرم"><Button danger icon={<DeleteOutlined />} aria-label="حذف آرم" onClick={() => setLogo("")} /></Tooltip>}
          </Space>
        </Form.Item>
        <Form.Item name="excellenceOfficerId" label="مسئول تعالی سازمانی (اختیاری)" extra={officers.length ? "فقط کاربران دایرکتوری که نقش «مسئول تعالی» دارند." : "در دایرکتوری هنوز کاربری با نقش «مسئول تعالی» ثبت نشده است."}>
          <Select allowClear showSearch optionFilterProp="label" placeholder="انتخاب مسئول تعالی از دایرکتوری" options={officers.map(p => ({ value: p.userId, label: p.fullName }))} />
        </Form.Item>
        <Form.Item name="sizeCategory" label="اندازه سازمان (اختیاری)"><Select allowClear placeholder="انتخاب اندازه" options={Object.entries(SIZE_LABELS).map(([value, label]) => ({ value, label }))} /></Form.Item>
      </Form>
    </Modal>
  </div>;
}
