import { useCallback, useEffect, useState } from "react";
import { Alert, Button, Form, Input, Modal, Select, Space, Table, Tag, Typography, Upload, message } from "antd";
import { UploadOutlined } from "@ant-design/icons";
import { useAuth } from "../auth/AuthProvider";
import { apiRequest } from "../lib/api";
import { KIND, STATUS, type SubmissionRow } from "./OrgPortalHome";
import { useCenter } from "../components/layout/CenterContext";
import { readAsDataUrl, saveUploadedFile, type UploadedFile } from "../lib/submissionFile";

const { Title } = Typography;
type Row = SubmissionRow & { organizationName: string; projectCode: string; submittedByName: string; payloadSha256: string; source?: "club" | "upload"; hasFile?: boolean };
interface OfficerProject { id: string; title: string; status: string }
const UPLOAD_LIMIT = 1_000_000;

/** Center = supervising body: receives, reviews and accepts/returns organization declarations. The organization's excellence officer can also upload the declaration file here. */
export default function CenterSubmissions() {
  const { accessToken } = useAuth();
  const { user } = useCenter();
  const roles = user?.roles ?? [];
  const isReviewer = roles.includes("center_head") || roles.includes("nejat_expert");
  const isOfficer = roles.includes("excellence_officer");
  const [uploadOpen, setUploadOpen] = useState(false);
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploadProject, setUploadProject] = useState<string>();
  const [uploadKind, setUploadKind] = useState<"statement" | "assessment">("statement");
  const [uploadTitle, setUploadTitle] = useState("اظهارنامه سازمان");
  const [myProjects, setMyProjects] = useState<OfficerProject[]>([]);
  const [uploading, setUploading] = useState(false);
  const [rows, setRows] = useState<Row[]>([]);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const [returning, setReturning] = useState<Row | null>(null);
  const [api, holder] = message.useMessage();

  const load = useCallback(async () => {
    try { setRows(await apiRequest<Row[]>(`/center/submissions?actorId=${user?.id ?? ""}`, accessToken)); setError(""); }
    catch (r) { setError(r instanceof Error ? r.message : "بارگذاری انجام نشد."); }
  }, [accessToken, user?.id]);
  useEffect(() => { void load(); }, [load]);
  useEffect(() => {
    if (!isOfficer || !user) return;
    apiRequest<OfficerProject[]>(`/center/officer/projects?actorId=${user.id}`, accessToken).then(setMyProjects).catch(() => setMyProjects([]));
  }, [isOfficer, user, accessToken]);

  const doUpload = async () => {
    if (!uploadFile || !uploadProject || !user) return;
    setUploading(true);
    try {
      const dataUrl = await readAsDataUrl(uploadFile);
      const file: UploadedFile = { name: uploadFile.name, type: uploadFile.type, size: uploadFile.size, dataUrl };
      await apiRequest("/center/submissions/upload", accessToken, { method: "POST", body: { actorId: user.id, projectId: uploadProject, kind: uploadKind, title: uploadTitle.trim() || uploadFile.name, file } });
      api.success(`${KIND[uploadKind]} بارگذاری شد و در انتظار تأیید مرکز تعالی است.`);
      setUploadOpen(false); setUploadFile(null); setUploadProject(undefined); await load();
    } catch (r) { api.error(r instanceof Error ? r.message : "بارگذاری انجام نشد."); }
    finally { setUploading(false); }
  };

  const review = async (row: Row, decision: "accept" | "return", text?: string) => {
    try {
      await apiRequest(`/center/submissions/${row.id}/review`, accessToken, { method: "POST", body: { decision, note: text ?? null, actorId: user?.id } });
      api.success(decision === "accept" ? "سند پذیرفته شد." : "سند برگردانده شد.");
      setReturning(null); setNote(""); await load();
    } catch (r) { api.error(r instanceof Error ? r.message : "ثبت بررسی انجام نشد."); }
  };

  const download = async (row: Row) => {
    try {
      const full = await apiRequest<{ payload: unknown; file: UploadedFile | null }>(`/center/submissions/${row.id}`, accessToken);
      if (full.file) { saveUploadedFile(full.file); return; }
      const url = URL.createObjectURL(new Blob([JSON.stringify(full.payload, null, 2)], { type: "application/json" }));
      const a = document.createElement("a"); a.href = url; a.download = `submission-${row.id}.json`; a.click(); URL.revokeObjectURL(url);
    } catch (r) { api.error(r instanceof Error ? r.message : "دریافت انجام نشد."); }
  };

  return (
    <div>
      {holder}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap", marginBottom: 12 }}>
        <Title level={3} style={{ margin: 0 }}>اسناد دریافتی از سازمان‌ها</Title>
        {isOfficer && <Button type="primary" icon={<UploadOutlined />} onClick={() => setUploadOpen(true)}>آپلود سند سازمان</Button>}
      </div>
      {error && <Alert type="error" showIcon message={error} style={{ marginBottom: 16 }} />}
      <Table<Row> rowKey="id" dataSource={rows} scroll={{ x: 900 }} columns={[
        { title: "سازمان", dataIndex: "organizationName" },
        { title: "پروژه", dataIndex: "projectTitle" },
        { title: "عنوان", dataIndex: "title" },
        { title: "نوع", dataIndex: "kind", render: (v: string) => KIND[v] ?? v },
        { title: "روش ارسال", dataIndex: "source", render: (v?: string) => (v === "upload" ? "آپلود مسئول تعالی" : "باشگاه تعالی") },
        { title: "ارسال‌کننده", dataIndex: "submittedByName" },
        { title: "وضعیت", dataIndex: "status", render: (v: string) => <Tag color={STATUS[v]?.color}>{STATUS[v]?.text}</Tag> },
        { title: "عملیات", key: "a", render: (_: unknown, r) => (
          <Space>
            <Button size="small" onClick={() => void download(r)}>دریافت سند</Button>
            {isReviewer && r.status === "pending" && <Button size="small" type="primary" onClick={() => void review(r, "accept")}>پذیرش</Button>}
            {isReviewer && r.status === "pending" && <Button size="small" danger onClick={() => setReturning(r)}>برگشت</Button>}
          </Space>) },
      ]} />
      <Modal open={uploadOpen} title="آپلود سند سازمان" okText="ارسال برای مرکز" cancelText="انصراف" confirmLoading={uploading} okButtonProps={{ disabled: !uploadFile || !uploadProject }} onOk={() => void doUpload()} onCancel={() => setUploadOpen(false)} destroyOnClose>
        <Alert type="info" showIcon style={{ marginBottom: 12 }} message="پس از تأیید مسئول یا کارشناس مرکز تعالی، سند در کارت پروژهٔ سازمان شما قرار می‌گیرد. اظهارنامه ارزیابی را آغاز می‌کند و گزارش ارزیابی میدانی پس از پذیرش اظهارنامه ارسال می‌شود." />
        <Form layout="vertical" requiredMark={false}>
          <Form.Item label="پروژهٔ سازمان" required>
            <Select value={uploadProject} onChange={setUploadProject} placeholder="انتخاب پروژه" options={myProjects.map((p) => ({ value: p.id, label: p.title }))} notFoundContent="برای سازمان شما پروژه‌ای تعریف نشده است." />
          </Form.Item>
          <Form.Item label="نوع سند">
            <Select value={uploadKind} onChange={(v: "statement" | "assessment") => { setUploadKind(v); setUploadTitle(v === "statement" ? "اظهارنامه سازمان" : "گزارش ارزیابی میدانی"); }} options={[{ value: "statement", label: KIND.statement }, { value: "assessment", label: KIND.assessment }]} />
          </Form.Item>
          <Form.Item label="عنوان"><Input value={uploadTitle} onChange={(e) => setUploadTitle(e.target.value)} maxLength={120} /></Form.Item>
          <Form.Item label="فایل سند (PDF یا Word، حداکثر ۱ مگابایت)" required>
            <Upload maxCount={1} accept=".pdf,.doc,.docx" fileList={uploadFile ? [{ uid: "f", name: uploadFile.name, status: "done" }] : []} onRemove={() => setUploadFile(null)}
              beforeUpload={(f) => { if (f.size > UPLOAD_LIMIT) { api.error("حجم فایل نباید بیشتر از ۱ مگابایت باشد."); return Upload.LIST_IGNORE; } setUploadFile(f); return false; }}>
              <Button icon={<UploadOutlined />}>انتخاب فایل</Button>
            </Upload>
          </Form.Item>
        </Form>
      </Modal>
      <Modal open={returning !== null} title="برگشت سند به سازمان" okText="ثبت برگشت" cancelText="انصراف" okButtonProps={{ disabled: !note.trim() }} onOk={() => returning && void review(returning, "return", note)} onCancel={() => setReturning(null)}>
        <Input.TextArea rows={4} value={note} onChange={(e) => setNote(e.target.value)} placeholder="دلیل برگشت را بنویسید" maxLength={1000} />
      </Modal>
    </div>
  );
}
