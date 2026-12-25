import { Alert, Button, Card, Descriptions, Form, Input, Space, Tabs, Tag, Typography, message } from "antd";
import { useNavigate } from "react-router";
import AppearanceTab from "./settings/AppearanceTab";
import HeaderTab from "./settings/HeaderTab";
import SecurityTab from "./settings/SecurityTab";
import AboutTab from "./settings/AboutTab";
import PageHeading from "../components/PageHeading";
import { useAuth } from "../auth/AuthProvider";
import { apiRequest } from "../lib/api";
import { useCenter } from "../components/layout/CenterContext";

const ROLE_FA: Record<string, string> = { center_head: "مسئول مرکز تعالی", nejat_expert: "کارشناس نجات", lead_assessor: "سرارزیاب", assessor: "ارزیاب", excellence_officer: "مسئول تعالی سازمان" };

/** «کاربران و وظایف»: the head is sent to «کاربران» (where users and passwords are managed); everybody can change their own password. */
function UsersTab() {
  const { user, isHead } = useCenter();
  const { accessToken } = useAuth();
  const navigate = useNavigate();
  const [form] = Form.useForm<{ oldPw: string; newPw: string; newPw2: string }>();
  const [api, holder] = message.useMessage();
  if (!user) return null;
  const change = async () => {
    const v = await form.validateFields();
    try {
      await apiRequest("/center/gate/password", accessToken, { method: "POST", body: { personId: user.id, oldPassword: v.oldPw, newPassword: v.newPw } });
      form.resetFields(); void api.success("رمز تغییر کرد.");
    } catch (e) { void api.error(e instanceof Error ? e.message : "انجام نشد."); }
  };
  return (
    <Space direction="vertical" size={16} style={{ width: "100%", maxWidth: 560 }}>
      {holder}
      <Card className="content-card">
        <Typography.Title level={4} style={{ marginTop: 0 }}>{user.fullName}</Typography.Title>
        <Descriptions column={1} size="small">
          <Descriptions.Item label="وظیفه‌ها">{(user.roles ?? []).length ? (user.roles ?? []).map((r) => <Tag key={r} color={r === "center_head" ? "purple" : "blue"}>{ROLE_FA[r] ?? r}</Tag>) : "—"}</Descriptions.Item>
        </Descriptions>
        {isHead
          ? <Alert type="info" showIcon style={{ marginTop: 12 }} message="افزودن کاربر، تعیین وظیفه و ساخت و ارسال رمز در بخش «کاربران» انجام می‌شود." action={<Button size="small" onClick={() => navigate("/directory")}>رفتن به کاربران</Button>} />
          : <Typography.Paragraph type="secondary" style={{ marginTop: 12 }}>وظیفه و فهرست کاربران را فقط مسئول مرکز تعالی تغییر می‌دهد.</Typography.Paragraph>}
      </Card>
      <Card className="content-card" title="تغییر رمز من">
        <Form form={form} layout="vertical">
          <Form.Item name="oldPw" label="رمز فعلی" rules={[{ required: true, message: "رمز فعلی را وارد کنید." }]}><Input.Password autoComplete="current-password" /></Form.Item>
          <Form.Item name="newPw" label="رمز جدید (حداقل ۴ نویسه)" rules={[{ required: true, min: 4, message: "رمز باید دست‌کم ۴ نویسه باشد." }]}><Input.Password autoComplete="new-password" /></Form.Item>
          <Form.Item name="newPw2" label="تکرار رمز جدید" dependencies={["newPw"]} rules={[{ required: true, message: "تکرار رمز را وارد کنید." }, ({ getFieldValue }) => ({ validator: (_, v) => (!v || v === getFieldValue("newPw") ? Promise.resolve() : Promise.reject(new Error("تکرار رمز یکسان نیست."))) })]}><Input.Password autoComplete="new-password" /></Form.Item>
          <Button type="primary" onClick={() => void change()}>تغییر رمز</Button>
        </Form>
      </Card>
    </Space>
  );
}

/** «تنظیمات» of the Center — the same tabs as the Club's settings (appearance, report header, security and backup, guide). */
export default function CenterSettings() {
  const { isHead } = useCenter();
  const items = [
    { key: "users", label: "کاربران و وظایف", children: <UsersTab /> },
    { key: "look", label: "ظاهر و نمایش", children: <AppearanceTab /> },
    ...(isHead ? [
      { key: "header", label: "سربرگ گزارش", children: <HeaderTab /> },
      { key: "security", label: "امنیت و پشتیبان‌گیری", children: <SecurityTab /> },
    ] : []),
    { key: "about", label: "راهنما و درباره", children: <AboutTab /> },
  ];
  return (
    <div className="page-stack">
      <PageHeading title="تنظیمات" subtitle="کاربران و وظایف، ظاهر برنامه، سربرگ گزارش و پشتیبان‌گیری" />
      <Card className="content-card"><Tabs destroyInactiveTabPane items={items} /></Card>
    </div>
  );
}
