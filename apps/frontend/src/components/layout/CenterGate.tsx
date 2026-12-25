import { useCallback, useEffect, useState } from "react";
import { Alert, Button, Card, Form, Input, Select, Typography } from "antd";
import { LoginOutlined } from "@ant-design/icons";
import { useNavigate } from "react-router";
import { useAuth } from "../../auth/AuthProvider";
import { apiRequest } from "../../lib/api";
import { useCenter } from "./CenterContext";
import { DEFAULT_HEAD_PASSWORD } from "../../lib/legacyPeople";
import ThemedLogin from "../common/ThemedLogin";

const { Title } = Typography;
interface GatePerson { id: string; fullName: string; hasPassword: boolean }

/** First screen of the Center: pick your name and enter the password issued in «دایرکتوری کاربران و حساب‌ها». */
export default function CenterGate() {
  const { accessToken } = useAuth();
  const { signIn } = useCenter();
  const navigate = useNavigate();
  const [people, setPeople] = useState<GatePerson[] | null>(null);
  const [userId, setUserId] = useState<string>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => { apiRequest<GatePerson[]>("/center/gate/people", accessToken).then(setPeople).catch((r: unknown) => { setPeople([]); setError(r instanceof Error ? r.message : "بارگذاری انجام نشد."); }); }, [accessToken]);
  useEffect(() => { load(); }, [load]);

  const firstRun = people !== null && !people.some((p) => p.hasPassword);
  const chosen = people?.find((p) => p.id === userId);
  const noPw = chosen ? !chosen.hasPassword : false;

  const login = async (v: { password: string }) => {
    if (!userId) { setError("ابتدا نام خود را انتخاب کنید."); return; }
    setBusy(true); setError("");
    try { signIn(await apiRequest<{ id: string; fullName: string; roles?: string[] }>("/center/gate/login", accessToken, { method: "POST", body: { personId: userId, password: v.password } })); }
    catch (r) { setError(r instanceof Error ? r.message : "ورود انجام نشد."); }
    finally { setBusy(false); }
  };
  const first = async (v: { fullName: string; email: string; password: string }) => {
    setBusy(true); setError("");
    try { signIn(await apiRequest<{ id: string; fullName: string; roles?: string[] }>("/center/gate/first", accessToken, { method: "POST", body: v })); }
    catch (r) { setError(r instanceof Error ? r.message : "ثبت انجام نشد."); }
    finally { setBusy(false); }
  };

  return (
    <ThemedLogin>
      <Card style={{ width: "min(100%, 460px)", borderRadius: 16 }} loading={people === null}>
        <div style={{ textAlign: "center", marginBottom: 12 }}>
          <img src={`${import.meta.env.BASE_URL}nejat-logo.png`} alt="نشان نجات" style={{ height: 64 }} />
          <Title level={4} style={{ margin: "8px 0 0" }}>ورود به مرکز تعالی سازمانی</Title>
        </div>
        {error && <Alert type="error" showIcon message={error} style={{ marginBottom: 12 }} />}
        {firstRun ? (
          <Form layout="vertical" onFinish={(v) => void first(v)} initialValues={{ password: DEFAULT_HEAD_PASSWORD }}>
            <Alert type="info" showIcon style={{ marginBottom: 12 }} message="اجرای اول: هنوز برای هیچ کاربر مرکز رمزی تعیین نشده است. نخست خودتان را به‌عنوان کارشناس نجات ثبت و رمز تعیین کنید؛ سپس از «دایرکتوری کاربران و حساب‌ها» برای دیگران رمز بسازید." />
            <Form.Item name="fullName" label="نام و نام خانوادگی" rules={[{ required: true, message: "نام را وارد کنید." }]}><Input /></Form.Item>
            <Form.Item name="email" label="ایمیل" rules={[{ required: true, type: "email", message: "ایمیل معتبر وارد کنید." }]}><Input dir="ltr" /></Form.Item>
            <Form.Item name="password" label="رمز (پیش‌فرض ۱۵۶۷؛ پس از ورود تغییر دهید)" rules={[{ required: true, min: 4, message: "رمز باید دست‌کم ۴ نویسه باشد." }]}><Input.Password autoComplete="new-password" /></Form.Item>
            <Button type="primary" htmlType="submit" icon={<LoginOutlined />} loading={busy} block>ثبت و ورود</Button>
          </Form>
        ) : (
          <Form layout="vertical" onFinish={(v) => void login(v)}>
            <Form.Item label="نام کاربر">
              <Select size="large" showSearch optionFilterProp="label" placeholder="— نام خود را انتخاب کنید —" aria-label="نام کاربر" value={userId} onChange={(id: string) => { setUserId(id); setError(""); }} options={(people ?? []).map((p) => ({ value: p.id, label: p.fullName }))} />
            </Form.Item>
            {noPw && <Alert type="warning" showIcon style={{ marginBottom: 12 }} message="برای این کاربر هنوز رمزی تعیین نشده است. از مدیر مرکز بخواهید رمز ورود را بسازد." />}
            <Form.Item name="password" label="رمز ورود (ارسال‌شده توسط مرکز)" rules={[{ required: true, message: "رمز را وارد کنید." }]}><Input.Password size="large" autoComplete="current-password" disabled={!userId || noPw} /></Form.Item>
            <Button type="primary" size="large" htmlType="submit" icon={<LoginOutlined />} loading={busy} block disabled={!userId || noPw}>ورود</Button>
          </Form>
        )}
        <Button type="link" style={{ marginTop: 8 }} onClick={() => navigate("/portals", { replace: true })}>بازگشت به صفحه‌ی انتخاب محیط</Button>
      </Card>
    </ThemedLogin>
  );
}
