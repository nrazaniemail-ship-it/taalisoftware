import { useState } from "react";
import { Alert, Button, Card, Divider, Form, Input, Space, Typography } from "antd";
import { GoogleOutlined, LockOutlined, MailOutlined } from "@ant-design/icons";
import { useNavigate } from "react-router";
import { useAuth } from "../auth/AuthProvider";

const { Title, Text } = Typography;

function friendlyAuthError(reason: unknown): string {
  const code = typeof reason === "object" && reason && "code" in reason
    ? String((reason as { code: unknown }).code)
    : "";
  if (code === "auth/invalid-credential" || code === "auth/user-not-found" || code === "auth/wrong-password") {
    return `Firebase اطلاعات ورود را نپذیرفت (کد تشخیصی: ${code}). رمز عبور نمایش یا ثبت نمی‌شود.`;
  }
  if (code === "auth/operation-not-allowed") {
    return "ورود با ایمیل و گذرواژه در Firebase برای این پروژه فعال نیست (auth/operation-not-allowed).";
  }
  if (code === "auth/too-many-requests") {
    return "تلاش‌های ورود بیش از حد بوده است؛ کمی بعد دوباره امتحان کنید (auth/too-many-requests).";
  }
  if (code === "auth/invalid-api-key" || code === "auth/api-key-not-valid") {
    return "کلید Firebase در نسخه وب معتبر نیست؛ تنظیمات انتشار باید بررسی شود.";
  }
  if (code === "auth/popup-closed-by-user") return "پنجره ورود گوگل پیش از تکمیل ورود بسته شد.";
  if (code === "auth/popup-blocked") return "مرورگر پنجره ورود گوگل را مسدود کرد.";
  if (code === "auth/unauthorized-domain") return "دامنه این برنامه در Firebase مجاز نشده است.";
  if (code === "auth/network-request-failed") return "ارتباط اینترنتی برقرار نشد.";
  return reason instanceof Error ? reason.message : "ورود انجام نشد.";
}

export default function LoginPage() {
  const { login, loginWithGoogle } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [googleSubmitting, setGoogleSubmitting] = useState(false);

  const submit = async (values: { email: string; password: string }) => {
    setError("");
    setSubmitting(true);
    try {
      await login(values.email, values.password);
      navigate("/", { replace: true });
    } catch (reason) {
      setError(friendlyAuthError(reason));
    } finally {
      setSubmitting(false);
    }
  };

  const googleLogin = async () => {
    setError("");
    setGoogleSubmitting(true);
    try {
      await loginWithGoogle();
      navigate("/", { replace: true });
    } catch (reason) {
      setError(friendlyAuthError(reason));
    } finally {
      setGoogleSubmitting(false);
    }
  };

  return (
    <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 24, background: "#f5f7fb" }}>
      <Card style={{ width: "min(100%, 420px)", borderRadius: 16 }} styles={{ body: { padding: 32 } }}>
        <Space direction="vertical" size={8} style={{ width: "100%", textAlign: "center", marginBottom: 24 }}>
          <img src={`${import.meta.env.BASE_URL}nejat-logo.svg`} alt="لوگوی نجات" width={76} height={76} style={{ display: "block", objectFit: "contain", margin: "0 auto" }} />
          <Title level={3} style={{ marginBottom: 0 }}>نجات | نرم افزار جامع ارزیابی تعالی</Title>
          <Text type="secondary">با حساب کاربری فعال خود وارد شوید.</Text>
        </Space>
        {error && <Alert type="error" showIcon message={error} style={{ marginBottom: 16 }} />}
        <Form layout="vertical" onFinish={submit} requiredMark={false}>
          <Form.Item label="ایمیل" name="email" rules={[
            { required: true, message: "ایمیل را وارد کنید." },
            { type: "email", message: "قالب ایمیل معتبر نیست." },
          ]}>
            <Input prefix={<MailOutlined />} autoComplete="username" placeholder="name@example.com" size="large" />
          </Form.Item>
          <Form.Item label="گذرواژه" name="password" rules={[{ required: true, message: "گذرواژه را وارد کنید." }]}>
            <Input.Password prefix={<LockOutlined />} autoComplete="current-password" size="large" />
          </Form.Item>
          <Button type="primary" htmlType="submit" size="large" block loading={submitting}>ورود با ایمیل</Button>
        </Form>
        <Divider plain>یا</Divider>
        <Button icon={<GoogleOutlined />} size="large" block loading={googleSubmitting} onClick={googleLogin}>
          ورود با حساب گوگل
        </Button>
        <Text type="secondary" style={{ display: "block", marginTop: 20, fontSize: 12, textAlign: "center" }}>
          ورود فقط برای حساب‌های فعال و متصل به کاربران نجات امکان‌پذیر است.
        </Text>
      </Card>
    </main>
  );
}
