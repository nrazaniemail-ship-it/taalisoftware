import { useEffect, useMemo, useState } from "react";
import { Alert, Button, Card, Checkbox, Form, Input, Select, Typography } from "antd";
import { LoginOutlined } from "@ant-design/icons";
import { useNavigate } from "react-router";
import * as store from "../lib/legacyPeople";
import { useAuth } from "../auth/AuthProvider";
import { apiRequest } from "../lib/api";
import { usePortalUser } from "./PortalUser";
import ThemedLogin from "../components/common/ThemedLogin";

const { Title, Text } = Typography;

/** First screen of the organization portal: pick your name and enter the password the head assessor sent you. */
export default function UserGate() {
  const { login, resume, createFirstHead, version } = usePortalUser();
  const [remember, setRemember] = useState(true);
  const navigate = useNavigate();
  const [userId, setUserId] = useState<string>();
  const [error, setError] = useState("");
  const [form] = Form.useForm();
  const { accessToken } = useAuth();
  const [orgs, setOrgs] = useState<{ id: string; legalName: string; displayName?: string }[]>([]);
  useEffect(() => { apiRequest<typeof orgs>("/organizations", accessToken).then(setOrgs).catch(() => setOrgs([])); }, [accessToken]);
  // the gate starts signed-out; a device remembered earlier («ورود خودکار») signs in again without the password
  useEffect(() => { store.clearIdentity(); resume(); // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const people = useMemo(() => store.listPeople(), [version]);
  const firstRun = !people.some((p) => p.r === "h" || p.r === "m");
  const chosen = people.find((p) => p.id === userId);
  const noPw = chosen ? !store.hasPassword(chosen) : false;

  const submit = (v: { password: string }) => {
    setError("");
    if (!userId) { setError("ابتدا نام خود را انتخاب کنید."); return; }
    const r = login(userId, v.password ?? "", remember);
    if (!r.ok) setError(r.reason === "wrong" ? "رمز اشتباه است." : r.reason === "nopw" ? "برای شما هنوز رمزی تعیین نشده است." : "فرد پیدا نشد.");
  };
  const submitFirst = (v: { name: string; email: string; password: string; org?: string }) => {
    try { createFirstHead(v.name, v.email, v.password, v.org); } catch (e) { setError(e instanceof Error ? e.message : "ثبت انجام نشد."); }
  };

  return (
    <ThemedLogin>
      <Card style={{ width: "min(100%, 460px)", borderRadius: 16 }}>
        <div style={{ textAlign: "center", marginBottom: 12 }}>
          <img src={`${import.meta.env.BASE_URL}nejat-logo.png`} alt="نشان نجات" style={{ height: 64 }} />
          <Title level={4} style={{ margin: "8px 0 0" }}>ورود به باشگاه تعالی سازمان‌ها</Title>
        </div>
        {error && <Alert type="error" showIcon message={error} style={{ marginBottom: 12 }} />}
        {firstRun ? (
          <Form form={form} layout="vertical" onFinish={submitFirst} initialValues={{ password: store.DEFAULT_HEAD_PASSWORD }}>
            <Alert type="info" showIcon style={{ marginBottom: 12 }} message="اجرای اول: هنوز سرارزیابی تعریف نشده است. نخست خودتان را به‌عنوان سرارزیاب ثبت و رمز تعیین کنید؛ سپس از «تنظیمات و کاربران» بقیه‌ی افراد را اضافه کنید." />
            <Form.Item name="name" label="نام و نام خانوادگی" rules={[{ required: true, message: "نام را وارد کنید." }]}><Input maxLength={60} /></Form.Item>
            <Form.Item name="email" label="ایمیل" rules={[{ required: true, validator: (_, v) => (v && store.emailOk(v) ? Promise.resolve() : Promise.reject(new Error("ایمیل معتبر وارد کنید."))) }]}><Input dir="ltr" /></Form.Item>
            <Form.Item name="org" label="سازمان مربوطه" rules={[{ required: true, message: "سازمان را انتخاب کنید." }]} extra="از فهرست سازمان‌های تعریف‌شده در مرکز تعالی سازمانی."><Select showSearch optionFilterProp="label" placeholder="انتخاب سازمان" options={orgs.map((o) => ({ value: o.id, label: o.displayName ?? o.legalName }))} notFoundContent="ابتدا در مرکز تعالی سازمانی سازمان تعریف کنید." /></Form.Item>
            <Form.Item name="password" label="رمز (پیش‌فرض ۱۵۶۷؛ پس از ورود تغییر دهید)" rules={[{ required: true, min: 4, message: "رمز باید دست‌کم ۴ نویسه باشد." }]}><Input.Password autoComplete="new-password" /></Form.Item>
            <Button type="primary" htmlType="submit" icon={<LoginOutlined />} block>ثبت سرارزیاب و ورود</Button>
          </Form>
        ) : (
          <Form form={form} layout="vertical" onFinish={submit}>
            <Form.Item label="نام کاربر">
              <Select
                size="large" showSearch optionFilterProp="label" placeholder="— نام خود را انتخاب کنید —" aria-label="نام کاربر"
                value={userId} onChange={(id: string) => { setUserId(id); setError(""); form.resetFields(["password"]); }}
                options={people.map((p) => ({ value: p.id, label: p.n }))}
              />
            </Form.Item>
            {chosen && <Text type="secondary" style={{ display: "block", marginBottom: 12 }}>جایگاه: {store.ROLE_LABEL[chosen.r]}</Text>}
            {noPw && <Alert type="warning" showIcon style={{ marginBottom: 12 }} message="برای این کاربر هنوز رمزی ثبت نشده است. از سرارزیاب بخواهید رمز ورود را برایتان بفرستد." />}
            <Form.Item name="password" label="رمز ورود (ارسال‌شده توسط سرارزیاب)" rules={[{ required: true, message: "رمز را وارد کنید." }]}>
              <Input.Password size="large" name="password" autoComplete="current-password" disabled={!userId || noPw} />
            </Form.Item>
            <input type="text" name="username" autoComplete="username" value={chosen?.n ?? ""} readOnly tabIndex={-1} aria-hidden="true" style={{ position: "absolute", opacity: 0, height: 0, width: 0, pointerEvents: "none" }} />
            <Form.Item><Checkbox checked={remember} onChange={(e) => setRemember(e.target.checked)}>مرا در این دستگاه به خاطر بسپار (ورود خودکار؛ رمز ذخیره نمی‌شود)</Checkbox></Form.Item>
            <Button type="primary" size="large" htmlType="submit" icon={<LoginOutlined />} block disabled={!userId || noPw}>ورود</Button>
          </Form>
        )}
        <Button type="link" style={{ marginTop: 8 }} onClick={() => navigate("/portals", { replace: true })}>بازگشت به صفحه‌ی انتخاب محیط</Button>
      </Card>
    </ThemedLogin>
  );
}
