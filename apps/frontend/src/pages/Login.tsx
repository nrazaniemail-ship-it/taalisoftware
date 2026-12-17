import { useState } from "react";
import { Alert, Button, Card, Form, Input, Space, Typography } from "antd";
import { LockOutlined, UserOutlined } from "@ant-design/icons";
import { useNavigate } from "react-router";
import { useAuth } from "../auth/AuthProvider";

const { Title, Text } = Typography;

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const submit = async (values: { username: string; password: string }) => {
    setError("");
    setSubmitting(true);
    try {
      await login(values.username, values.password);
      navigate("/", { replace: true });
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "ورود انجام نشد.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 24, background: "#f5f7fb" }}>
      <Card style={{ width: "min(100%, 420px)", borderRadius: 16 }} styles={{ body: { padding: 32 } }}>
        <Space direction="vertical" size={8} style={{ width: "100%", textAlign: "center", marginBottom: 24 }}>
          <div className="brand-mark" style={{ margin: "0 auto" }}>ن</div>
          <Title level={3} style={{ marginBottom: 0 }}>ورود به نرم‌افزار نجات</Title>
          <Text type="secondary">با نام کاربری اختصاصی و گذرواژه خود وارد شوید.</Text>
        </Space>
        {error && <Alert type="error" showIcon message={error} style={{ marginBottom: 16 }} />}
        <Form layout="vertical" onFinish={submit} requiredMark={false}>
          <Form.Item label="نام کاربری" name="username" rules={[{ required: true, message: "نام کاربری را وارد کنید." }]}>
            <Input prefix={<UserOutlined />} autoComplete="username" placeholder="برای مثال NZ-284731" size="large" />
          </Form.Item>
          <Form.Item label="گذرواژه" name="password" rules={[{ required: true, message: "گذرواژه را وارد کنید." }]}>
            <Input.Password prefix={<LockOutlined />} autoComplete="current-password" size="large" />
          </Form.Item>
          <Button type="primary" htmlType="submit" size="large" block loading={submitting}>ورود</Button>
        </Form>
        <Text type="secondary" style={{ display: "block", marginTop: 20, fontSize: 12, textAlign: "center" }}>
          ورود با حساب کاربری فعال و تأییدشده امکان‌پذیر است.
        </Text>
      </Card>
    </main>
  );
}
