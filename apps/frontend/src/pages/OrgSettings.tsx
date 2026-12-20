import { useCallback, useEffect, useState } from "react";
import { Alert, Button, Form, Input, Modal, Popconfirm, Select, Space, Table, Tabs, Tag, Typography, message } from "antd";
import { KeyOutlined, PlusOutlined } from "@ant-design/icons";
import { useAuth } from "../auth/AuthProvider";
import { apiRequest } from "../lib/api";
import { useOrg } from "../portal/OrgContext";
import LegacyFrame from "../portal/LegacyFrame";

const { Title } = Typography;
interface OrgUser {
  userId: string; directoryCode: string; fullName: string; email: string | null; phone: string | null;
  isActive: boolean; roles: string[]; credentialStatus: "none" | "temporary" | "expired" | "active";
}
const ROLES: Record<string, string> = {
  organization_excellence_officer: "مسئول تعالی سازمانی (مدیر درگاه)",
  statement_editor: "کارشناس تدوین اظهارنامه",
  viewer: "مشاهده‌گر",
};
const CRED: Record<string, { text: string; color: string }> = {
  none: { text: "بدون حساب", color: "default" },
  temporary: { text: "رمز موقت ارسال شده", color: "gold" },
  expired: { text: "رمز موقت منقضی", color: "red" },
  active: { text: "فعال", color: "green" },
};

/** Same profile + «نام کاربری و رمز ورود» flow as the Center directory, limited to this organization. */
function OrgUsersTab() {
  const { accessToken } = useAuth();
  const { orgId } = useOrg();
  const [rows, setRows] = useState<OrgUser[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState<OrgUser | "new" | null>(null);
  const [form] = Form.useForm();
  const [api, holder] = message.useMessage();

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try { setRows(await apiRequest<OrgUser[]>("/org/users", accessToken, { orgId })); }
    catch (r) { setError(r instanceof Error ? r.message : "بارگذاری انجام نشد."); }
    finally { setLoading(false); }
  }, [accessToken, orgId]);
  useEffect(() => { void load(); }, [load]);

  const open = (row: OrgUser | "new") => {
    setEditing(row); form.resetFields();
    if (row === "new") form.setFieldsValue({ roleCode: "statement_editor" });
    else form.setFieldsValue({ ...row, roleCode: row.roles[0] ?? "viewer" });
  };

  const save = async () => {
    const v = await form.validateFields();
    try {
      if (editing === "new") {
        await apiRequest("/org/users", accessToken, { method: "POST", orgId, body: { fullName: v.fullName, email: v.email, phone: v.phone ?? null, roleCode: v.roleCode } });
      } else if (editing) {
        await apiRequest(`/org/users/${editing.userId}`, accessToken, { method: "PATCH", orgId, body: { fullName: v.fullName, email: v.email, phone: v.phone ?? null, roleCode: v.roleCode, isActive: v.isActive ?? editing.isActive } });
      }
      setEditing(null); api.success("پروفایل ذخیره شد."); await load();
    } catch (r) { api.error(r instanceof Error ? r.message : "ذخیره انجام نشد."); }
  };

  const issue = async (row: OrgUser) => {
    try {
      await apiRequest(`/org/users/${row.userId}/credentials/issue`, accessToken, { method: "POST", orgId, body: {} });
      api.success(`نام کاربری (ایمیل) و رمز موقت به ${row.email} ارسال شد.`); await load();
    } catch (r) { api.error(r instanceof Error ? r.message : "ارسال انجام نشد."); }
  };

  return (
    <div>
      {holder}
      <Space style={{ width: "100%", justifyContent: "space-between", marginBottom: 16 }} wrap>
        <Title level={3} style={{ margin: 0 }}>تنظیمات: کاربران و وظایف سازمان</Title>
        <Button type="primary" icon={<PlusOutlined />} onClick={() => open("new")}>پروفایل جدید</Button>
      </Space>
      {error && <Alert type="error" showIcon message={error} style={{ marginBottom: 16 }} description="این بخش فقط برای مسئول تعالی سازمانی (مدیر درگاه) فعال است." />}
      <Table<OrgUser> rowKey="userId" loading={loading} dataSource={rows} scroll={{ x: 800 }} columns={[
        { title: "کد", dataIndex: "directoryCode", width: 110 },
        { title: "نام", dataIndex: "fullName" },
        { title: "ایمیل (نام کاربری)", dataIndex: "email" },
        { title: "وظیفه", dataIndex: "roles", render: (r: string[]) => r.map((c) => <Tag key={c} color="blue">{ROLES[c] ?? c}</Tag>) },
        { title: "حساب", dataIndex: "credentialStatus", render: (v: OrgUser["credentialStatus"], r) => (
          <Space size={4}><Tag color={CRED[v]?.color}>{CRED[v]?.text}</Tag>{!r.isActive && <Tag>غیرفعال</Tag>}</Space>) },
        { title: "عملیات", key: "a", render: (_: unknown, r) => (
          <Space>
            <Button size="small" onClick={() => open(r)}>ویرایش</Button>
            <Popconfirm title="نام کاربری و رمز موقت جدید به ایمیل کاربر ارسال شود؟" description="رمز قبلی و نشست‌های فعال کاربر بی‌اعتبار می‌شود." okText="ارسال" cancelText="انصراف" disabled={!r.isActive} onConfirm={() => void issue(r)}>
              <Button size="small" icon={<KeyOutlined />} disabled={!r.isActive}>نام کاربری و رمز ورود</Button>
            </Popconfirm>
          </Space>) },
      ]} />
      <Modal open={editing !== null} title={editing === "new" ? "پروفایل جدید" : "ویرایش پروفایل"} okText="ذخیره" cancelText="انصراف" onOk={() => void save()} onCancel={() => setEditing(null)} destroyOnClose>
        <Form form={form} layout="vertical" requiredMark={false}>
          <Form.Item name="fullName" label="نام و نام خانوادگی" rules={[{ required: true, message: "نام را وارد کنید." }]}><Input /></Form.Item>
          <Form.Item name="email" label="ایمیل (نام کاربری ورود)" rules={[{ required: true, message: "ایمیل را وارد کنید." }, { type: "email", message: "قالب ایمیل معتبر نیست." }]}><Input dir="ltr" /></Form.Item>
          <Form.Item name="phone" label="تلفن همراه"><Input dir="ltr" /></Form.Item>
          <Form.Item name="roleCode" label="وظیفه"><Select options={Object.entries(ROLES).map(([value, label]) => ({ value, label }))} /></Form.Item>
          {editing !== "new" && (
            <Form.Item name="isActive" label="وضعیت"><Select options={[{ value: true, label: "فعال" }, { value: false, label: "غیرفعال" }]} /></Form.Item>
          )}
        </Form>
      </Modal>
    </div>
  );
}

/** «تنظیمات و کاربران»: portal users + the old app's settings, merged in one page. */
export default function OrgSettings() {
  return (
    <Tabs
      defaultActiveKey="users"
      items={[
        { key: "users", label: "کاربران و وظایف", children: <OrgUsersTab /> },
        { key: "prefs", label: "تنظیمات برنامه (ساختار قدیم)", children: <LegacyFrame section="prefs" title="تنظیمات برنامه" /> },
      ]}
    />
  );
}
