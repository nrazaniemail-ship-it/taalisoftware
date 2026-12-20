import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Alert, Button, Card, Empty, Form, Input, Modal, Select, Space, Table, Tag, Typography, message } from "antd";
import type { InputRef } from "antd/es/input";
import { PlusOutlined, SearchOutlined } from "@ant-design/icons";
import type { ColumnsType } from "antd/es/table";
import { useNavigate } from "react-router";
import { useAuth } from "../auth/AuthProvider";
import { apiRequest } from "../lib/api";
import DataState from "../components/common/DataState";

const { Title, Text } = Typography;

export interface CenterOrganization {
  id: string; code: string; legalName: string; displayName: string; status: string; projectCount: number;
  industry?: string | null; sizeCategory?: "small" | "medium" | "large" | null;
}

export const SIZE_LABELS: Record<string, string> = { small: "کوچک", medium: "متوسط", large: "بزرگ" };

function normalizeSearchText(value: string) {
  return value.normalize("NFKC").replace(/[يى]/g, "ی").replace(/ك/g, "ک").replace(/\u200c/g, " ").replace(/\s+/g, " ").trim().toLocaleLowerCase("fa");
}

const columns: ColumnsType<CenterOrganization> = [
  { title: "شناسه", dataIndex: "code", key: "code", width: 130 },
  { title: "نام سازمان", dataIndex: "displayName", key: "displayName", width: 220, render: (value: string) => <Text strong>{value}</Text> },
  { title: "نام حقوقی", dataIndex: "legalName", key: "legalName", width: 200, responsive: ["md"] },
  { title: "صنعت", dataIndex: "industry", key: "industry", width: 160, responsive: ["lg"], render: (value?: string | null) => value || "—" },
  { title: "اندازه", dataIndex: "sizeCategory", key: "sizeCategory", width: 100, responsive: ["lg"], render: (value?: string | null) => (value && SIZE_LABELS[value]) || "—" },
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
  const [saving, setSaving] = useState(false);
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

  const filtered = useMemo(() => rows.filter(item =>
    [item.displayName, item.legalName, item.code].some(value => normalizeSearchText(value).includes(normalizedQuery)),
  ), [rows, normalizedQuery]);

  const createOrganization = async (values: { code: string; displayName: string; legalName?: string; industry?: string; sizeCategory?: string }) => {
    setSaving(true);
    try {
      await apiRequest("/center/organizations", accessToken, { method: "POST", body: {
        code: values.code.trim(), displayName: values.displayName.trim(), legalName: values.legalName?.trim() || undefined,
        industry: values.industry?.trim() || undefined, sizeCategory: values.sizeCategory || undefined,
      } });
      setCreateOpen(false); form.resetFields();
      messageApi.success("سازمان ثبت شد و برای تعریف پروژه در دسترس است.");
      await load();
    } catch (reason) {
      messageApi.error(reason instanceof Error ? reason.message : "ثبت سازمان انجام نشد.");
    } finally { setSaving(false); }
  };

  return <div className="page-stack">
    {contextHolder}
    <div className="page-heading"><div><Title level={2}>سازمان‌ها</Title><Text type="secondary">فهرست سازمان‌های ثبت‌شده در مرکز تعالی سازمانی</Text></div><Space>
      <Button type="primary" icon={<PlusOutlined />} onClick={() => setCreateOpen(true)}>تعریف سازمان جدید</Button>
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
    <Modal title="تعریف سازمان جدید" open={createOpen} onCancel={() => setCreateOpen(false)} onOk={() => form.submit()} okText="ثبت سازمان" cancelText="انصراف" confirmLoading={saving} destroyOnClose>
      <Form form={form} layout="vertical" onFinish={createOrganization}>
        <Form.Item name="displayName" label="نام سازمان" rules={[{ required: true, whitespace: true, message: "نام سازمان را وارد کنید." }, { max: 180, message: "نام سازمان حداکثر ۱۸۰ نویسه باشد." }]}>
          <Input maxLength={180} placeholder="نام کامل سازمان" />
        </Form.Item>
        <Form.Item name="code" label="شناسه (کد) سازمان" rules={[{ required: true, whitespace: true, message: "شناسه سازمان را وارد کنید." }, { pattern: /^[A-Za-z0-9][A-Za-z0-9_-]*$/, message: "فقط حروف لاتین، عدد، خط تیره و زیرخط." }]}>
          <Input dir="ltr" maxLength={64} placeholder="ORG-001" />
        </Form.Item>
        <Form.Item name="legalName" label="نام حقوقی (اختیاری)"><Input maxLength={300} /></Form.Item>
        <Form.Item name="industry" label="صنعت (اختیاری)"><Input maxLength={120} placeholder="مثلاً فناوری اطلاعات" /></Form.Item>
        <Form.Item name="sizeCategory" label="اندازه سازمان (اختیاری)"><Select allowClear placeholder="انتخاب اندازه" options={Object.entries(SIZE_LABELS).map(([value, label]) => ({ value, label }))} /></Form.Item>
      </Form>
    </Modal>
  </div>;
}
