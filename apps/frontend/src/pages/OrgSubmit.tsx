import { useEffect, useState } from "react";
import { Alert, Button, Card, Form, Input, Select, Typography, Upload, message } from "antd";
import { SendOutlined, UploadOutlined } from "@ant-design/icons";
import { useAuth } from "../auth/AuthProvider";
import { apiRequest } from "../lib/api";
import { useOrg } from "../portal/OrgContext";

const { Title, Paragraph } = Typography;
interface Project { id: string; code: string; title: string }

export default function OrgSubmit() {
  const { accessToken } = useAuth();
  const { orgId } = useOrg();
  const [projects, setProjects] = useState<Project[]>([]);
  const [payload, setPayload] = useState<object | null>(null);
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  const [form] = Form.useForm();
  const [api, holder] = message.useMessage();

  useEffect(() => {
    apiRequest<Project[]>("/org/projects", accessToken, { orgId }).then(setProjects).catch((r: unknown) => setError(r instanceof Error ? r.message : "بارگذاری پروژه‌ها انجام نشد."));
  }, [accessToken, orgId]);

  const readFile = async (file: File) => {
    try {
      const parsed: unknown = JSON.parse(await file.text());
      if (!parsed || typeof parsed !== "object") throw new Error();
      setPayload(parsed as object); setError("");
    } catch { setPayload(null); setError("فایل باید خروجی JSON معتبر برنامه باشد."); }
    return false;
  };

  const send = async (v: { projectId: string; kind: string; title: string }) => {
    if (!payload) { setError("ابتدا فایل سند را انتخاب کنید."); return; }
    setSending(true);
    try {
      await apiRequest("/org/submissions", accessToken, { method: "POST", orgId, body: { ...v, payload } });
      api.success("سند برای مرکز تعالی سازمانی ارسال شد."); form.resetFields(); setPayload(null); setError("");
    } catch (r) { setError(r instanceof Error ? r.message : "ارسال انجام نشد."); }
    finally { setSending(false); }
  };

  return (
    <Card style={{ maxWidth: 640 }}>
      {holder}
      <Title level={4}>ارسال پروژه تکمیل‌شده به مرکز</Title>
      <Paragraph type="secondary">سند به پروژه همان سازمان در مرکز پیوست می‌شود و پس از بررسی کارشناس مرکز پذیرفته یا با توضیح برگردانده می‌شود. می‌توانید مستقیم از بخش «اظهارنامه» یا «ارزیابی» نیز با دکمه «ارسال به مرکز» اقدام کنید.</Paragraph>
      {error && <Alert type="error" showIcon message={error} style={{ marginBottom: 12 }} />}
      <Form form={form} layout="vertical" onFinish={send} requiredMark={false} initialValues={{ kind: "statement" }}>
        <Form.Item name="projectId" label="پروژه سازمان در مرکز" rules={[{ required: true, message: "پروژه را انتخاب کنید." }]}>
          <Select options={projects.map((p) => ({ value: p.id, label: `${p.title} (${p.code})` }))} notFoundContent="پروژه‌ای برای سازمان شما در مرکز تعریف نشده است." />
        </Form.Item>
        <Form.Item name="kind" label="نوع سند"><Select options={[{ value: "statement", label: "اظهارنامه" }, { value: "assessment", label: "ارزیابی" }]} /></Form.Item>
        <Form.Item name="title" label="عنوان سند" rules={[{ required: true, message: "عنوان را وارد کنید." }]}><Input /></Form.Item>
        <Form.Item label="فایل سند (JSON)"><Upload accept=".json,application/json" maxCount={1} beforeUpload={readFile} onRemove={() => setPayload(null)}><Button icon={<UploadOutlined />}>انتخاب فایل</Button></Upload></Form.Item>
        <Button type="primary" htmlType="submit" icon={<SendOutlined />} loading={sending}>ارسال به مرکز</Button>
      </Form>
    </Card>
  );
}
