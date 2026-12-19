import { useState } from "react";
import { Alert, Button, Card, Form, Input, Typography } from "antd";
import { MailOutlined } from "@ant-design/icons";
import { Link } from "react-router";
import { requestPasswordRecovery } from "../auth/AuthProvider";

const { Title, Text } = Typography;

export default function ForgotPasswordPage() {
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");

  const submit = async (values: { email: string }) => {
    setError("");
    setSubmitting(true);
    try {
      await requestPasswordRecovery(values.email);
      setDone(true);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "درخواست ارسال نشد.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 24, background: "#f5f7fb" }}>
      <Card style={{ width: "min(100%, 440px)", borderRadius: 16 }} styles={{ body: { padding: 32 } }}>
        <Title level={4}>بازیابی گذرواژه</Title>
        {done ? (
          <Alert
            type="success"
            showIcon
            message="درخواست ثبت شد"
            description="اگر ایمیل واردشده به یک حساب فعال تعلق داشته باشد، پیوند تنظیم گذرواژه جدید برای آن ارسال می‌شود. پیوند کوتاه‌مدت و یک‌بارمصرف است."
          />
        ) : (
          <>
            <Text type="secondary" style={{ display: "block", marginBottom: 16 }}>
              ایمیل حساب خود را وارد کنید تا پیوند تنظیم گذرواژه جدید برای شما ارسال شود.
            </Text>
            {error && <Alert type="error" showIcon message={error} style={{ marginBottom: 16 }} />}
            <Form layout="vertical" onFinish={submit} requiredMark={false}>
              <Form.Item label="ایمیل" name="email" rules={[
                { required: true, message: "ایمیل را وارد کنید." },
                { type: "email", message: "قالب ایمیل معتبر نیست." },
              ]}>
                <Input prefix={<MailOutlined />} autoComplete="username" size="large" />
              </Form.Item>
              <Button type="primary" htmlType="submit" size="large" block loading={submitting}>ارسال پیوند بازیابی</Button>
            </Form>
          </>
        )}
        <div style={{ marginTop: 16, textAlign: "center" }}><Link to="/login">بازگشت به صفحه ورود</Link></div>
      </Card>
    </main>
  );
}
