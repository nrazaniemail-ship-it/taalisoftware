import { useState } from "react";
import { Alert, Button, Card, Form, Input, Typography } from "antd";
import { LockOutlined, SafetyOutlined } from "@ant-design/icons";
import { Link, useSearchParams } from "react-router";
import { completePasswordRecovery } from "../auth/AuthProvider";

const { Title } = Typography;

export default function ResetPasswordPage() {
  const [params] = useSearchParams();
  const token = params.get("token") ?? "";
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");

  const submit = async (values: { newPassword: string }) => {
    setError("");
    setSubmitting(true);
    try {
      await completePasswordRecovery(token, values.newPassword);
      setDone(true);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "تنظیم گذرواژه انجام نشد.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 24, background: "#f5f7fb" }}>
      <Card style={{ width: "min(100%, 440px)", borderRadius: 16 }} styles={{ body: { padding: 32 } }}>
        <Title level={4}>تعیین گذرواژه جدید</Title>
        {!token ? (
          <Alert type="error" showIcon message="پیوند بازیابی ناقص است. دوباره درخواست بازیابی بدهید." />
        ) : done ? (
          <Alert type="success" showIcon message="گذرواژه شما تغییر کرد. همه نشست‌های قبلی بسته شد؛ اکنون وارد شوید." />
        ) : (
          <>
            {error && <Alert type="error" showIcon message={error} style={{ marginBottom: 16 }} />}
            <Form layout="vertical" onFinish={submit} requiredMark={false}>
              <Form.Item label="گذرواژه جدید" name="newPassword" rules={[
                { required: true, message: "گذرواژه جدید را وارد کنید." },
                { min: 12, message: "گذرواژه باید حداقل ۱۲ نویسه داشته باشد." },
              ]}>
                <Input.Password prefix={<LockOutlined />} autoComplete="new-password" size="large" />
              </Form.Item>
              <Form.Item label="تکرار گذرواژه" name="confirm" dependencies={["newPassword"]} rules={[
                { required: true, message: "گذرواژه را دوباره وارد کنید." },
                ({ getFieldValue }) => ({
                  validator: (_, value) => !value || getFieldValue("newPassword") === value
                    ? Promise.resolve() : Promise.reject(new Error("تکرار گذرواژه یکسان نیست.")),
                }),
              ]}>
                <Input.Password prefix={<SafetyOutlined />} autoComplete="new-password" size="large" />
              </Form.Item>
              <Button type="primary" htmlType="submit" size="large" block loading={submitting}>ثبت گذرواژه</Button>
            </Form>
          </>
        )}
        <div style={{ marginTop: 16, textAlign: "center" }}><Link to="/login">رفتن به صفحه ورود</Link></div>
      </Card>
    </main>
  );
}
