import { useEffect, useMemo, useState } from "react";
import { Alert, Button, Card, Form, Modal, Select, Space, Tag, Typography, message } from "antd";
import { FileTextOutlined, SendOutlined } from "@ant-design/icons";
import { useAuth } from "../auth/AuthProvider";
import { apiRequest } from "../lib/api";
import { buildDoc, listDocs } from "../lib/legacyDocs";
import PageHeading from "../components/PageHeading";
import { useOrg } from "../portal/OrgContext";

const { Paragraph, Text } = Typography;
interface Project { id: string; code: string; title: string }
const KIND = "statement" as const;

export default function OrgSubmit() {
  const { accessToken } = useAuth();
  const { orgId, org } = useOrg();
  const [projects, setProjects] = useState<Project[]>([]);
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  const [projectId, setProjectId] = useState<string>();
  const [docId, setDocId] = useState<string>();
  const [api, holder] = message.useMessage();

  useEffect(() => {
    if (!orgId) { setProjects([]); return; }
    apiRequest<Project[]>("/org/projects", accessToken, { orgId }).then(setProjects).catch((r: unknown) => setError(r instanceof Error ? r.message : "بارگذاری پروژه‌ها انجام نشد."));
  }, [accessToken, orgId]);

  const choices = useMemo(() => listDocs(KIND), []);
  const doc = useMemo(() => (docId ? buildDoc(KIND, docId) : null), [docId]);
  const choice = choices.find((c) => c.id === docId);
  const size = useMemo(() => (doc ? new Blob([JSON.stringify(doc.payload)]).size : 0), [doc]);
  const ready = !!(projectId && doc && choice);

  const doSend = async () => {
    if (!ready || !doc || !choice) return;
    setSending(true);
    try {
      await apiRequest("/org/submissions", accessToken, { method: "POST", orgId, body: { projectId, kind: KIND, title: choice.name, payload: doc.payload } });
      api.success("اظهارنامه برای مرکز تعالی سازمانی ارسال شد."); setProjectId(undefined); setDocId(undefined); setError("");
    } catch (r) { setError(r instanceof Error ? r.message : "ارسال انجام نشد."); }
    finally { setSending(false); }
  };
  const confirmSend = () => {
    if (!ready || !choice) { setError("پروژه و اظهارنامه را انتخاب کنید."); return; }
    const project = projects.find((p) => p.id === projectId);
    Modal.confirm({
      title: "تأیید ارسال به مرکز",
      content: <div>
        <p>اظهارنامه‌ی «{choice.name}» برای پروژه‌ی «{project?.title}» به مرکز تعالی سازمانی ارسال شود؟</p>
        <p style={{ color: "#8c8c8c" }}>پس از ارسال، اظهارنامه در انتظار بررسی کارشناس مرکز قرار می‌گیرد.</p>
      </div>,
      okText: "بله، ارسال شود", cancelText: "انصراف",
      onOk: () => doSend(),
    });
  };

  return (
    <div className="page-stack">
      {holder}
      <PageHeading title="ارسال به مرکز تعالی" subtitle="تنها خروجی باشگاه برای مرکز: اظهارنامهٔ تدوین‌شدهٔ سازمان" />
    <Card className="content-card" title="ارسال اظهارنامه به مرکز" style={{ maxWidth: 760 }}>
      <Paragraph type="secondary">با انتخاب پروژه‌ی سازمان در مرکز و اظهارنامهٔ تدوین‌شده، فایل اظهارنامه (JSON) به‌طور خودکار از داده‌های برنامه پیوست می‌شود و نیازی به بارگذاری فایل نیست. پس از ارسال، مرکز اظهارنامه را می‌پذیرد و ارزیابی به‌صورت پروژه آغاز می‌شود؛ در غیر این صورت با توضیح برمی‌گرداند.</Paragraph>
      {org && <Paragraph>سازمان شما: <Tag color="blue">{org.displayName ?? org.legalName}</Tag></Paragraph>}
      {error && <Alert type="error" showIcon message={error} style={{ marginBottom: 12 }} />}
      <Form layout="vertical" requiredMark={false}>
        <Form.Item label="پروژه سازمان در مرکز" required>
          <Select value={projectId} onChange={setProjectId} placeholder="انتخاب پروژه" options={projects.map((p) => ({ value: p.id, label: `${p.title} (${p.code})` }))} notFoundContent="پروژه‌ای برای سازمان شما در مرکز تعالی سازمانی تعریف نشده است." />
        </Form.Item>
        <Form.Item label="اظهارنامه (از پروژه‌های تعریف‌شده در «اظهارنامه»)" required>
          <Select
            value={docId} onChange={setDocId} showSearch optionFilterProp="label" placeholder="انتخاب عنوان"
            options={choices.map((c) => ({ value: c.id, label: c.code ? `${c.name} (${c.code})` : c.name }))}
            notFoundContent="هنوز اظهارنامه‌ای تدوین نشده است."
          />
        </Form.Item>
        <Form.Item label="فایل اظهارنامه (JSON)">
          {doc && ready
            ? <Card size="small" style={{ background: "#f6ffed", borderColor: "#b7eb8f" }}>
                <Space>
                  <FileTextOutlined style={{ fontSize: 22 }} />
                  <div><Text strong dir="ltr">{doc.fileName}</Text><br /><Text type="secondary">{(size / 1024).toFixed(1)} کیلوبایت — به‌طور خودکار پیوست شد</Text></div>
                </Space>
              </Card>
            : <Text type="secondary">پس از انتخاب پروژه، نوع و عنوان سند، فایل سند اینجا خودکار پیوست می‌شود.</Text>}
        </Form.Item>
        <Button type="primary" icon={<SendOutlined />} loading={sending} disabled={!ready} onClick={confirmSend}>ارسال به مرکز</Button>
      </Form>
    </Card>
    </div>
  );
}
