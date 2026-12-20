import { useCallback, useEffect, useState } from "react";
import { Alert, Button, Form, Input, InputNumber, Modal, Popconfirm, Select, Space, Switch, Table, Tag, Typography, message } from "antd";
import { KeyOutlined, PlusOutlined } from "@ant-design/icons";
import { useAuth } from "../auth/AuthProvider";
import { apiRequest } from "../lib/api";

const { Title } = Typography;

interface DirectoryRow {
  id: string;
  directoryCode: string;
  fullName: string;
  email: string | null;
  phone: string | null;
  directoryType: string;
  specialties: string[];
  experienceYears: number | null;
  qualificationStatus: string;
  isActive: boolean;
  credentialStatus: "none" | "temporary" | "expired" | "active";
  roles: string[];
}

const TYPE_LABELS: Record<string, string> = {
  assessor: "ارزیاب / سرارزیاب",
  center_staff: "کارشناس مرکز",
};
const QUALIFICATION_LABELS: Record<string, string> = { pending: "در انتظار", qualified: "تأییدشده", suspended: "معلق", expired: "منقضی" };
const CREDENTIAL_LABELS: Record<string, { text: string; color: string }> = {
  none: { text: "بدون حساب", color: "default" },
  temporary: { text: "رمز موقت ارسال شده", color: "gold" },
  expired: { text: "رمز موقت منقضی", color: "red" },
  active: { text: "فعال", color: "green" },
};
const ROLE_LABELS: Record<string, string> = { nejat_expert: "کارشناس نجات", lead_assessor: "سرارزیاب", assessor: "ارزیاب" };

export default function Directory() {
  const { accessToken } = useAuth();
  const [rows, setRows] = useState<DirectoryRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState<DirectoryRow | "new" | null>(null);
  const [form] = Form.useForm();
  const [messageApi, holder] = message.useMessage();

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const search = query.trim() ? `?q=${encodeURIComponent(query.trim())}` : "";
      setRows(await apiRequest<DirectoryRow[]>(`/center/directory${search}`, accessToken));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "بارگذاری دایرکتوری انجام نشد.");
    } finally {
      setLoading(false);
    }
  }, [accessToken, query]);

  useEffect(() => { void load(); }, [load]);

  const openEditor = (row: DirectoryRow | "new") => {
    setEditing(row);
    form.resetFields();
    if (row !== "new") form.setFieldsValue({ ...row, specialties: row.specialties });
    else form.setFieldsValue({ directoryType: "assessor", isActive: true, specialties: [] });
  };

  const save = async () => {
    const values = await form.validateFields();
    try {
      if (editing === "new") {
        await apiRequest("/center/directory", accessToken, { method: "POST", body: {
          fullName: values.fullName, email: values.email, phone: values.phone ?? null,
          directoryType: values.directoryType, specialties: values.specialties ?? [],
          experienceYears: values.experienceYears ?? null,
        } });
      } else if (editing) {
        await apiRequest(`/center/directory/${editing.id}`, accessToken, { method: "PATCH", body: {
          fullName: values.fullName, email: values.email, phone: values.phone ?? null,
          directoryType: values.directoryType, specialties: values.specialties ?? [],
          experienceYears: values.experienceYears ?? null,
          qualificationStatus: values.qualificationStatus, isActive: values.isActive,
        } });
      }
      setEditing(null);
      messageApi.success("پروفایل ذخیره شد.");
      await load();
    } catch (reason) {
      messageApi.error(reason instanceof Error ? reason.message : "ذخیره انجام نشد.");
    }
  };

  const issueCredentials = async (row: DirectoryRow) => {
    try {
      await apiRequest(`/center/directory/${row.id}/credentials/issue`, accessToken, { method: "POST", body: {} });
      messageApi.success(`نام کاربری (ایمیل) و رمز موقت به ${row.email} ارسال شد.`);
      await load();
    } catch (reason) {
      messageApi.error(reason instanceof Error ? reason.message : "ارسال نام کاربری و رمز ورود انجام نشد.");
    }
  };

  const changeRole = async (row: DirectoryRow, roleCode: string, action: "grant" | "revoke") => {
    try {
      await apiRequest(`/center/directory/${row.id}/roles`, accessToken, { method: "POST", body: { roleCode, action } });
      await load();
    } catch (reason) {
      messageApi.error(reason instanceof Error ? reason.message : "تغییر نقش انجام نشد.");
    }
  };

  return (
    <div>
      {holder}
      <Space style={{ width: "100%", justifyContent: "space-between", marginBottom: 16 }} wrap>
        <Title level={3} style={{ margin: 0 }}>دایرکتوری ارزیابان و کارکنان</Title>
        <Space wrap>
          <Input.Search placeholder="جستجوی نام، ایمیل یا کد" allowClear onSearch={setQuery} style={{ width: 260 }} />
          <Button type="primary" icon={<PlusOutlined />} onClick={() => openEditor("new")}>پروفایل جدید</Button>
        </Space>
      </Space>
      {error && <Alert type="error" showIcon message={error} style={{ marginBottom: 16 }} />}
      <Table<DirectoryRow>
        rowKey="id"
        loading={loading}
        dataSource={rows}
        scroll={{ x: 900 }}
        columns={[
          { title: "کد", dataIndex: "directoryCode", width: 110 },
          { title: "نام", dataIndex: "fullName" },
          { title: "ایمیل (نام کاربری)", dataIndex: "email" },
          { title: "نوع", dataIndex: "directoryType", render: (v: string) => TYPE_LABELS[v] ?? v },
          { title: "صلاحیت", dataIndex: "qualificationStatus", render: (v: string) => QUALIFICATION_LABELS[v] ?? v },
          { title: "حساب", dataIndex: "credentialStatus", render: (v: DirectoryRow["credentialStatus"], r) => (
            <Space size={4} wrap>
              <Tag color={CREDENTIAL_LABELS[v]?.color}>{CREDENTIAL_LABELS[v]?.text ?? v}</Tag>
              {!r.isActive && <Tag>غیرفعال</Tag>}
            </Space>
          ) },
          { title: "نقش‌ها", dataIndex: "roles", render: (roles: string[], r) => (
            <Space size={4} wrap>
              {Object.keys(ROLE_LABELS).map((code) => roles.includes(code)
                ? <Popconfirm key={code} title="این نقش لغو شود؟" onConfirm={() => void changeRole(r, code, "revoke")}><Tag color="blue" style={{ cursor: "pointer" }}>{ROLE_LABELS[code]} ×</Tag></Popconfirm>
                : <Tag key={code} style={{ cursor: "pointer", borderStyle: "dashed" }} onClick={() => void changeRole(r, code, "grant")}>+ {ROLE_LABELS[code]}</Tag>)}
            </Space>
          ) },
          { title: "عملیات", key: "actions", fixed: "left", width: 260, render: (_: unknown, r) => (
            <Space>
              <Button size="small" onClick={() => openEditor(r)}>ویرایش</Button>
              <Popconfirm
                title="نام کاربری و رمز موقت جدید به ایمیل کاربر ارسال شود؟"
                description="رمز قبلی و نشست‌های فعال کاربر بی‌اعتبار می‌شود."
                okText="ارسال" cancelText="انصراف"
                disabled={!r.email || !r.isActive}
                onConfirm={() => void issueCredentials(r)}
              >
                <Button size="small" icon={<KeyOutlined />} disabled={!r.email || !r.isActive}>نام کاربری و رمز ورود</Button>
              </Popconfirm>
            </Space>
          ) },
        ]}
      />
      <Modal
        open={editing !== null}
        title={editing === "new" ? "پروفایل جدید" : "ویرایش پروفایل"}
        okText="ذخیره" cancelText="انصراف"
        onOk={() => void save()}
        onCancel={() => setEditing(null)}
        destroyOnClose
      >
        <Form form={form} layout="vertical" requiredMark={false}>
          <Form.Item name="fullName" label="نام و نام خانوادگی" rules={[{ required: true, message: "نام را وارد کنید." }]}><Input /></Form.Item>
          <Form.Item name="email" label="ایمیل (نام کاربری ورود)" rules={[{ required: true, message: "ایمیل را وارد کنید." }, { type: "email", message: "قالب ایمیل معتبر نیست." }]}><Input dir="ltr" /></Form.Item>
          <Form.Item name="phone" label="تلفن همراه"><Input dir="ltr" /></Form.Item>
          <Form.Item name="directoryType" label="نوع پروفایل"><Select options={Object.entries(TYPE_LABELS).map(([value, label]) => ({ value, label }))} /></Form.Item>
          <Form.Item name="specialties" label="حوزه‌های تخصصی"><Select mode="tags" tokenSeparators={["،", ","]} /></Form.Item>
          <Form.Item name="experienceYears" label="سابقه (سال)"><InputNumber min={0} max={80} style={{ width: "100%" }} /></Form.Item>
          {editing !== "new" && (
            <>
              <Form.Item name="qualificationStatus" label="وضعیت صلاحیت"><Select options={Object.entries(QUALIFICATION_LABELS).map(([value, label]) => ({ value, label }))} /></Form.Item>
              <Form.Item name="isActive" label="فعال" valuePropName="checked"><Switch /></Form.Item>
              <Alert type="info" showIcon message="با تغییر ایمیل، رمز و نشست‌های قبلی کاربر باطل می‌شود و باید دوباره «نام کاربری و رمز ورود» ارسال شود." />
            </>
          )}
        </Form>
      </Modal>
    </div>
  );
}
