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
    return "ایمیل یا گذرواژه صحیح نیست.";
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
          <div aria-label="نشان نجات" style={{ width: 64, height: 64, margin: "0 auto", display: "grid", placeItems: "center", borderRadius: 18, background: "linear-gradient(145deg, #0f766e, #164e63)", color: "#fff", fontSize: 36, fontWeight: 800, lineHeight: 1 }}>ن</div>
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
