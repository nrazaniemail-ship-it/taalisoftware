import { useMemo, useRef, useState } from "react";
import { Button, Card, Empty, Form, Input, Modal, Select, Space, Table, Tag, Typography, message } from "antd";
import type { InputRef } from "antd/es/input";
import { PlusOutlined, SearchOutlined } from "@ant-design/icons";
import type { ColumnsType } from "antd/es/table";
import { useNavigate } from "react-router";
import { organizations, type Organization } from "../data/mock";
import DataState from "../components/common/DataState";
const { Title, Text } = Typography;
function normalizeSearchText(value: string) {
  return value.normalize("NFKC").replace(/[يى]/g, "ی").replace(/ك/g, "ک").replace(/\u200c/g, " ").replace(/\s+/g, " ").trim().toLocaleLowerCase("fa");
}
const columns: ColumnsType<Organization> = [
  { title: "شناسه", dataIndex: "id", key: "id", width: 110 },
  { title: "نام سازمان", dataIndex: "name", key: "name", width: 190, render: (value: string) => <Text strong>{value}</Text> },
  { title: "حوزه فعالیت", dataIndex: "industry", key: "industry", width: 140, responsive: ["md"] },
  { title: "اندازه سازمان", dataIndex: "size", key: "size", width: 110, responsive: ["lg"] },
  { title: "پروژه‌های فعال", dataIndex: "activeProjects", key: "activeProjects", width: 110, align: "center", responsive: ["lg"] },
  { title: "وضعیت", dataIndex: "status", key: "status", width: 100, responsive: ["lg"], render: (value: Organization["status"]) => <Tag color={value === "فعال" ? "success" : "default"}>{value}</Tag> },
];
export default function Organizations() {
  const [query, setQuery] = useState("");
  const [rows, setRows] = useState<Organization[]>(organizations);
  const [createOpen, setCreateOpen] = useState(false);
  const [form] = Form.useForm();
  const [messageApi, contextHolder] = message.useMessage();
  const searchInputRef = useRef<InputRef>(null);
  const navigate = useNavigate();
  const normalizedQuery = normalizeSearchText(query);
  const filtered = useMemo(() => rows.filter(item =>
    [item.name, item.id, item.industry].some(value => normalizeSearchText(value).includes(normalizedQuery)),
  ), [rows, normalizedQuery]);

  const createOrganization = (values: { name: string; industry: string; size: string; status: Organization["status"] }) => {
    const name = values.name.trim();
    if (organizations.some(item => normalizeSearchText(item.name) === normalizeSearchText(name))) {
      messageApi.error("سازمانی با این نام از قبل در فهرست وجود دارد.");
      return;
    }
    const nextNumber = organizations.reduce((max, item) => {
      const match = item.id.match(/^ORG-(\\d+)$/);
      return match ? Math.max(max, Number(match[1])) : max;
    }, 0) + 1;
    const organization: Organization = {
      id: `ORG-${String(nextNumber).padStart(3, "0")}`,
      name,
      industry: values.industry.trim(),
      size: values.size,
      activeProjects: 0,
      status: values.status,
    };
    organizations.unshift(organization);
    setRows([...organizations]);
    setCreateOpen(false);
    form.resetFields();
    messageApi.success("سازمان در پیش‌نمایش به فهرست اضافه شد؛ ذخیره دائمی هنوز فعال نیست.");
  };

  return <div className="page-stack">
    {contextHolder}
    <div className="page-heading"><div><Title level={2}>سازمان‌ها</Title><Text type="secondary">فهرست سازمان‌های ثبت‌شده و وضعیت فعالیت آن‌ها</Text></div><Space>
      <Tag color="blue">داده‌های نمونه</Tag>
      <Button type="primary" icon={<PlusOutlined />} onClick={() => setCreateOpen(true)}>تعریف سازمان جدید</Button>
    </Space></div>
    <Card className="content-card">
      <div className="table-toolbar">
        <Text strong>فهرست سازمان‌ها <Text type="secondary"><span aria-live="polite" aria-atomic="true">({filtered.length} مورد)</span></Text></Text>
        <Input ref={searchInputRef} allowClear prefix={<SearchOutlined />} aria-label="جست‌وجو در سازمان‌ها" placeholder="جست‌وجو در نام، شناسه یا حوزه فعالیت" value={query} onChange={event => setQuery(event.target.value)} className="search-input" />
      </div>
      {filtered.length ? <DataState status="success">
        <div className="table-scroll-region" role="region" aria-label="جدول سازمان‌ها" tabIndex={0}>
          <Table rowKey="id" columns={columns} dataSource={filtered} onRow={record => ({
            tabIndex: 0,
            "aria-label": `مشاهده جزئیات ${record.name}`,
            style: { cursor: "pointer" },
            onClick: () => navigate(`/organizations/${record.id}`),
            onKeyDown: event => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); navigate(`/organizations/${record.id}`); } },
          })} pagination={{ pageSize: 5, showSizeChanger: false, showTotal: total => "مجموع " + total + " سازمان" }} />
        </div>
      </DataState> : <div className="data-state data-state-empty" role="status" aria-live="polite">
        <Empty description="سازمانی با این مشخصات پیدا نشد." />
        <Button type="link" onClick={() => { searchInputRef.current?.focus(); setQuery(""); }}>پاک کردن جست‌وجو</Button>
      </div>}
    </Card>
    <Modal title="تعریف سازمان جدید" open={createOpen} onCancel={() => setCreateOpen(false)} onOk={() => form.submit()} okText="ثبت در پیش‌نمایش" cancelText="انصراف">
      <Form form={form} layout="vertical" onFinish={createOrganization} initialValues={{ size: "متوسط", status: "فعال" }}>
        <Form.Item name="name" label="نام سازمان" rules={[{ required: true, whitespace: true, message: "نام سازمان را وارد کنید." }, { max: 180, message: "نام سازمان حداکثر ۱۸۰ نویسه باشد." }]}>
          <Input maxLength={180} placeholder="نام کامل سازمان" />
        </Form.Item>
        <Form.Item name="industry" label="حوزه فعالیت" rules={[{ required: true, whitespace: true, message: "حوزه فعالیت را وارد کنید." }]}>
          <Input placeholder="برای مثال: فناوری اطلاعات" />
        </Form.Item>
        <Form.Item name="size" label="اندازه سازمان" rules={[{ required: true, message: "اندازه سازمان را انتخاب کنید." }]}>
          <Select options={[{ value: "کوچک", label: "کوچک" }, { value: "متوسط", label: "متوسط" }, { value: "بزرگ", label: "بزرگ" }]} />
        </Form.Item>
        <Form.Item name="status" label="وضعیت" rules={[{ required: true, message: "وضعیت را انتخاب کنید." }]}>
          <Select options={[{ value: "فعال", label: "فعال" }, { value: "در انتظار", label: "در انتظار" }]} />
        </Form.Item>
      </Form>
      <Typography.Text type="secondary">اطلاعات ثبت‌شده در این نسخه فقط در حافظه رابط کاربری نگهداری می‌شود و با بارگذاری مجدد صفحه از بین می‌رود.</Typography.Text>
    </Modal>
  </div>;
}
