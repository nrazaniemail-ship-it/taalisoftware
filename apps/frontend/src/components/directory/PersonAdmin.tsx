import { useState } from "react";
import { Alert, Button, Form, Input, InputNumber, Modal, Popconfirm, Select, Space, Switch, Tag, Typography, message } from "antd";
import { CopyOutlined, DeleteOutlined, EditOutlined, KeyOutlined, MailOutlined } from "@ant-design/icons";
import { useAuth } from "../../auth/AuthProvider";
import { orgLabel, useCenter } from "../layout/CenterContext";
import { NationalCardScan } from "../NationalCardScan";
import { closeOrConfirm } from "../common/confirmUnsaved";
import { isValidNationalId } from "../../lib/nationalCard";
import { invitationEmail, invitationMailto } from "../../lib/invitation";
import { directoryService } from "../../modules/directory";

const { Text } = Typography;

export interface DirectoryPerson {
  id: string; userId: string; directoryCode: string; fullName: string; nationalId?: string | null; email: string | null; phone: string | null;
  directoryType: string; specialties: string[]; experienceYears: number | null; qualificationStatus: string; isActive: boolean;
  credentialStatus?: "none" | "temporary" | "expired" | "active"; roles: string[]; organizationId?: string | null;
}

export const TYPE_LABELS: Record<string, string> = { assessor: "ارزیاب / سرارزیاب", center_staff: "کارشناس مرکز", excellence_officer: "مسئول تعالی سازمان" };
export const QUALIFICATION_LABELS: Record<string, string> = { pending: "در انتظار", qualified: "تأییدشده", suspended: "معلق", expired: "منقضی" };
export const CREDENTIAL_LABELS: Record<string, { text: string; color: string }> = {
  none: { text: "بدون حساب", color: "default" }, temporary: { text: "رمز موقت ارسال شده", color: "gold" },
  expired: { text: "رمز موقت منقضی", color: "red" }, active: { text: "فعال", color: "green" },
};
export const ROLE_LABELS: Record<string, string> = { nejat_expert: "کارشناس نجات", lead_assessor: "سرارزیاب", assessor: "ارزیاب", excellence_officer: "مسئول تعالی سازمان", center_head: "مسئول مرکز تعالی", juror: "داور" };

/** Create / edit form of a directory profile (used by the users list for «جدید» and by the profile page for edit). */
export function PersonFormModal({ target, onClose, onSaved }: { target: DirectoryPerson | "new" | null; onClose: () => void; onSaved: () => void }) {
  const { accessToken } = useAuth();
  const { orgs } = useCenter();
  const [form] = Form.useForm();
  const [api, holder] = message.useMessage();
  const save = async () => {
    const v = await form.validateFields();
    const body = { fullName: v.fullName, nationalId: v.nationalId ?? null, email: v.email, phone: v.phone ?? null, directoryType: v.directoryType, specialties: v.specialties ?? [], experienceYears: v.experienceYears ?? null, organizationId: v.organizationId ?? null };
    try {
      if (target === "new") await directoryService.create(accessToken, body);
      else if (target) await directoryService.update(accessToken, target.id, { ...body, qualificationStatus: v.qualificationStatus, isActive: v.isActive });
      onClose(); void api.success("پروفایل ذخیره شد."); onSaved();
    } catch (e) { void api.error(e instanceof Error ? e.message : "ذخیره انجام نشد."); }
  };
  return (
    <Modal open={target !== null} title={target === "new" ? "پروفایل جدید" : "ویرایش پروفایل"} okText="ذخیره" cancelText="انصراف" onOk={() => void save()}
      onCancel={() => closeOrConfirm(form, onClose)} destroyOnClose
      afterOpenChange={(o) => { if (!o) return; form.resetFields(); if (target && target !== "new") form.setFieldsValue(target); else form.setFieldsValue({ directoryType: "assessor", isActive: true, specialties: [] }); }}>
      {holder}
      <NationalCardScan onResult={(r) => { const nm = `${r.firstName} ${r.lastName}`.trim(); form.setFieldsValue({ ...(nm ? { fullName: nm } : {}), ...(r.nationalId ? { nationalId: r.nationalId } : {}) }); }} />
      <Form form={form} layout="vertical" requiredMark={false}>
        <Form.Item name="fullName" label="نام و نام خانوادگی" rules={[{ required: true, message: "نام را وارد کنید." }]}><Input /></Form.Item>
        <Form.Item name="nationalId" label="کد ملی" extra="فقط در همین مرورگر ذخیره می‌شود و در جدول نمایش داده نمی‌شود." rules={[{ validator: (_, v) => (!v || isValidNationalId(String(v)) ? Promise.resolve() : Promise.reject(new Error("کد ملی معتبر نیست (۱۰ رقم با رقم کنترل درست)."))) }]}><Input dir="ltr" maxLength={10} inputMode="numeric" /></Form.Item>
        <Form.Item name="email" label="ایمیل (نام کاربری ورود)" rules={[{ required: true, message: "ایمیل را وارد کنید." }, { type: "email", message: "قالب ایمیل معتبر نیست." }]}><Input dir="ltr" /></Form.Item>
        <Form.Item name="phone" label="تلفن همراه"><Input dir="ltr" /></Form.Item>
        <Form.Item name="directoryType" label="نوع پروفایل"><Select options={Object.entries(TYPE_LABELS).map(([value, label]) => ({ value, label }))} /></Form.Item>
        <Form.Item name="organizationId" label="سازمان مربوطه" extra="از فهرست سازمان‌های تعریف‌شده در مرکز انتخاب می‌شود (اختیاری).">
          <Select allowClear showSearch optionFilterProp="label" placeholder="انتخاب سازمان" options={orgs.map((o) => ({ value: o.id, label: orgLabel(o) }))} />
        </Form.Item>
        <Form.Item name="specialties" label="حوزه‌های تخصصی"><Select mode="tags" tokenSeparators={["،", ","]} /></Form.Item>
        <Form.Item name="experienceYears" label="سابقه (سال)"><InputNumber min={0} max={80} style={{ width: "100%" }} /></Form.Item>
        {target !== "new" && (
          <>
            <Form.Item name="qualificationStatus" label="وضعیت صلاحیت"><Select options={Object.entries(QUALIFICATION_LABELS).map(([value, label]) => ({ value, label }))} /></Form.Item>
            <Form.Item name="isActive" label="فعال" valuePropName="checked"><Switch /></Form.Item>
            <Alert type="info" showIcon message="با تغییر ایمیل، رمز و نشست‌های قبلی کاربر باطل می‌شود و باید دوباره «نام کاربری و رمز ورود» ارسال شود." />
          </>
        )}
      </Form>
    </Modal>
  );
}

/** Edit, issue-password, delete and role chips of one person (head only; a head cannot delete himself). */
export function PersonActions({ person, onChanged, onDeleted }: { person: DirectoryPerson; onChanged: () => void; onDeleted: () => void }) {
  const { accessToken } = useAuth();
  const { user: me } = useCenter();
  const [editing, setEditing] = useState<DirectoryPerson | null>(null);
  const [issued, setIssued] = useState<string | null>(null);
  const [api, holder] = message.useMessage();
  const fail = (e: unknown, fb: string) => { void api.error(e instanceof Error ? e.message : fb); };
  const issue = async () => {
    try {
      const res = await directoryService.issueCredentials<{ sent?: boolean; code?: string }>(accessToken, person.id);
      if (res?.code) setIssued(res.code); else void api.success(`نام کاربری و رمز موقت به ${person.email} ارسال شد.`);
      onChanged();
    } catch (e) { fail(e, "ارسال نام کاربری و رمز ورود انجام نشد."); }
  };
  const remove = async () => { try { await directoryService.remove(accessToken, person.id); onDeleted(); } catch (e) { fail(e, "حذف انجام نشد."); } };
  const role = async (roleCode: string, action: "grant" | "revoke") => { try { await directoryService.setRole(accessToken, person.id, { roleCode, action }); onChanged(); } catch (e) { fail(e, "تغییر نقش انجام نشد."); } };
  const invite = (code: string) => ({ name: person.fullName, code, portal: "center" as const });
  const canIssue = !!person.email && person.isActive;
  return (
    <div style={{ marginTop: 16 }}>
      {holder}
      <Space wrap size={[8, 8]}>
        <Button icon={<EditOutlined />} onClick={() => setEditing(person)}>ویرایش</Button>
        <Popconfirm title="رمز ورود جدید برای این کاربر ساخته شود؟" description="رمز قبلی و نشست‌های فعال کاربر بی‌اعتبار می‌شود." okText="ایجاد رمز" cancelText="انصراف" disabled={!canIssue} onConfirm={() => void issue()}>
          <Button icon={<KeyOutlined />} disabled={!canIssue}>ایجاد و ارسال رمز</Button>
        </Popconfirm>
        <Popconfirm title={`«${person.fullName}» حذف شود؟`} okText="حذف" cancelText="انصراف" disabled={person.id === me?.id} onConfirm={() => void remove()}>
          <Button danger icon={<DeleteOutlined />} disabled={person.id === me?.id}>حذف</Button>
        </Popconfirm>
      </Space>
      <div style={{ marginTop: 12 }}>
        <Text type="secondary">نقش‌ها (برای لغو یا افزودن کلیک کنید): </Text>
        <Space size={4} wrap>
          {Object.keys(ROLE_LABELS).map((code) => person.roles.includes(code)
            ? <Popconfirm key={code} title="این نقش لغو شود؟" onConfirm={() => void role(code, "revoke")}><Tag color="blue" style={{ cursor: "pointer" }}>{ROLE_LABELS[code]} ×</Tag></Popconfirm>
            : <Tag key={code} style={{ cursor: "pointer", borderStyle: "dashed" }} onClick={() => void role(code, "grant")}>+ {ROLE_LABELS[code]}</Tag>)}
        </Space>
      </div>
      <PersonFormModal target={editing} onClose={() => setEditing(null)} onSaved={onChanged} />
      <Modal open={!!issued} title={`رمز ورود «${person.fullName}»`} footer={<Button onClick={() => setIssued(null)}>بستن</Button>} onCancel={() => setIssued(null)}>
        <Alert type="warning" showIcon style={{ marginBottom: 12 }} message="این رمز فقط همین‌جا نمایش داده می‌شود. دعوت‌نامهٔ کوتاه (شامل لینک نجات و رمز) آمادهٔ ارسال به همین فرد است." />
        <Text code style={{ fontSize: 24, display: "block", textAlign: "center", letterSpacing: 4 }} dir="ltr">{issued}</Text>
        <Space style={{ marginTop: 16 }} wrap>
          <Button icon={<CopyOutlined />} onClick={() => { if (issued) void navigator.clipboard?.writeText(issued).then(() => api.success("رمز کپی شد.")).catch(() => api.info("کپی انجام نشد؛ رمز را دستی بنویسید.")); }}>کپی رمز</Button>
          <Button type="primary" icon={<MailOutlined />} disabled={!person.email} onClick={() => { if (issued && person.email) window.location.href = invitationMailto(person.email, invite(issued)); }}>ارسال دعوت‌نامه با ایمیل</Button>
          <Button icon={<CopyOutlined />} onClick={() => { if (issued) void navigator.clipboard?.writeText(invitationEmail(invite(issued)).body).then(() => api.success("متن دعوت‌نامه کپی شد.")).catch(() => api.info("کپی انجام نشد.")); }}>کپی متن دعوت‌نامه</Button>
        </Space>
      </Modal>
    </div>
  );
}

