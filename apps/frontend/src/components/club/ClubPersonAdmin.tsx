import { useState } from "react";
import { Alert, Button, Form, Input, InputNumber, Modal, Popconfirm, Select, Space, Typography, message } from "antd";
import { CopyOutlined, DeleteOutlined, EditOutlined, KeyOutlined, MailOutlined } from "@ant-design/icons";
import { usePortalUser } from "../../portal/PortalUser";
import { useOrg } from "../../portal/OrgContext";
import * as store from "../../lib/legacyPeople";
import { NationalCardScan } from "../NationalCardScan";
import { isValidNationalId } from "../../lib/nationalCard";
import { invitationEmail, invitationMailto } from "../../lib/invitation";

const { Text } = Typography;
export const ROLE_OPTIONS = (Object.keys(store.ROLE_LABEL) as store.Role[]).map((k) => ({ value: k, label: store.ROLE_LABEL[k] }));
export const ROLE_COLOR: Record<store.Role, string> = { z: "blue", e: "green", h: "purple", m: "gold", d: "magenta" };
interface PersonForm { n: string; r: store.Role; em: string; de: number; ee: number; org?: string; nid?: string }

/** Add / edit form of a Club person. */
export function ClubPersonFormModal({ target, onClose, onSaved }: { target: store.Person | "new" | null; onClose: () => void; onSaved: () => void }) {
  const { me, refresh } = usePortalUser();
  const { orgs } = useOrg();
  const [form] = Form.useForm<PersonForm>();
  const [api, holder] = message.useMessage();
  const save = async () => {
    const v = await form.validateFields();
    try {
      store.savePerson({ id: target && target !== "new" ? target.id : undefined, ...v });
      refresh(); onClose(); void api.success("پروفایل ذخیره شد."); onSaved();
    } catch (e) { void api.error(e instanceof Error ? e.message : "انجام نشد."); }
  };
  return (
    <Modal open={!!target} title={target === "new" ? "افزودن فرد" : "ویرایش پروفایل"} okText="ذخیره" cancelText="انصراف" onOk={() => void save()} onCancel={onClose} destroyOnClose
      afterOpenChange={(o) => { if (!o) return; form.resetFields(); if (target && target !== "new") form.setFieldsValue({ n: target.n, r: target.r, em: target.em, de: target.de, ee: target.ee, org: target.org, nid: target.nid }); else form.setFieldsValue({ r: "z", de: 0, ee: 0, org: me?.org }); }}>
      {holder}
      <NationalCardScan onResult={(r) => { const nm = `${r.firstName} ${r.lastName}`.trim(); form.setFieldsValue({ ...(nm ? { n: nm } : {}), ...(r.nationalId ? { nid: r.nationalId } : {}) }); }} />
      <Form form={form} layout="vertical">
        <Form.Item name="n" label="نام و نام خانوادگی" rules={[{ required: true, message: "نام را وارد کنید." }]}><Input maxLength={60} /></Form.Item>
        <Form.Item name="nid" label="کد ملی" extra="فقط در همین مرورگر ذخیره می‌شود و در جدول نمایش داده نمی‌شود." rules={[{ validator: (_, v) => (!v || isValidNationalId(String(v)) ? Promise.resolve() : Promise.reject(new Error("کد ملی معتبر نیست (۱۰ رقم با رقم کنترل درست)."))) }]}><Input dir="ltr" maxLength={10} inputMode="numeric" /></Form.Item>
        <Form.Item name="r" label="وظیفه (جایگاه)" rules={[{ required: true }]} extra="با تغییر جایگاه، کد کاربر مطابق نقش جدید دوباره صادر می‌شود."><Select options={ROLE_OPTIONS} /></Form.Item>
        <Form.Item name="org" label="سازمان مربوطه" rules={[{ required: true, message: "سازمان را انتخاب کنید." }]} extra="از فهرست سازمان‌های تعریف‌شده در مرکز تعالی سازمانی انتخاب می‌شود.">
          <Select showSearch optionFilterProp="label" placeholder="انتخاب سازمان" options={(orgs ?? []).map((o) => ({ value: o.id, label: o.displayName ?? o.legalName }))} notFoundContent="ابتدا در مرکز تعالی سازمانی سازمان تعریف کنید." />
        </Form.Item>
        <Form.Item name="em" label="ایمیل (الزامی)" rules={[{ required: true, validator: (_, v) => (v && store.emailOk(v) ? Promise.resolve() : Promise.reject(new Error("ایمیل معتبر وارد کنید."))) }]}><Input dir="ltr" /></Form.Item>
        <Space>
          <Form.Item name="de" label="تجربه اظهارنامه"><InputNumber min={0} /></Form.Item>
          <Form.Item name="ee" label="تجربه ارزیابی"><InputNumber min={0} /></Form.Item>
        </Space>
      </Form>
    </Modal>
  );
}

/** Edit, password and delete of one Club person (head only). */
export function ClubPersonActions({ person, onChanged, onDeleted }: { person: store.Person; onChanged: () => void; onDeleted: () => void }) {
  const { me, refresh } = usePortalUser();
  const [editing, setEditing] = useState<store.Person | null>(null);
  const [issued, setIssued] = useState<string | null>(null);
  const [setPw, setSetPw] = useState(false);
  const [pwForm] = Form.useForm<{ password: string }>();
  const [api, holder] = message.useMessage();
  const run = (fn: () => void, ok?: string) => { try { fn(); if (ok) void api.success(ok); refresh(); return true; } catch (e) { void api.error(e instanceof Error ? e.message : "انجام نشد."); return false; } };
  const invite = (code: string) => ({ name: person.n, code, portal: "club" as const, roleLabel: store.ROLE_LABEL[person.r] });
  return (
    <div style={{ marginTop: 16 }}>
      {holder}
      <Space wrap size={[8, 8]}>
        <Button icon={<EditOutlined />} onClick={() => setEditing(person)}>ویرایش</Button>
        {person.r === "h"
          ? <Button icon={<KeyOutlined />} onClick={() => { pwForm.resetFields(); setSetPw(true); }}>تعیین رمز</Button>
          : <Popconfirm title="رمز جدید ساخته شود؟ رمز قبلی این فرد باطل می‌شود." okText="بله" cancelText="خیر" onConfirm={() => { try { const code = store.issuePassword(person.id); refresh(); setIssued(code); onChanged(); } catch (e) { void api.error(e instanceof Error ? e.message : "انجام نشد."); } }}><Button icon={<KeyOutlined />}>ایجاد و ارسال رمز</Button></Popconfirm>}
        <Popconfirm title={`«${person.n}» حذف شود؟`} okText="حذف" cancelText="انصراف" disabled={person.id === me?.id} onConfirm={() => { if (run(() => store.removePerson(person.id))) onDeleted(); }}>
          <Button danger icon={<DeleteOutlined />} disabled={person.id === me?.id}>حذف</Button>
        </Popconfirm>
      </Space>
      <ClubPersonFormModal target={editing} onClose={() => setEditing(null)} onSaved={onChanged} />
      <Modal open={!!issued} title={`رمز ورود «${person.n}»`} footer={<Button onClick={() => setIssued(null)}>بستن</Button>} onCancel={() => setIssued(null)}>
        <Alert type="warning" showIcon style={{ marginBottom: 12 }} message="این رمز فقط همین‌جا نمایش داده می‌شود. دعوت‌نامهٔ کوتاه (شامل لینک نجات و رمز) آمادهٔ ارسال به همین فرد است." />
        <Text code style={{ fontSize: 24, display: "block", textAlign: "center", letterSpacing: 4 }} dir="ltr">{issued}</Text>
        <Space style={{ marginTop: 16 }} wrap>
          <Button type="primary" icon={<MailOutlined />} disabled={!person.em} onClick={() => { if (issued) window.location.href = invitationMailto(person.em, invite(issued)); }}>ارسال دعوت‌نامه با ایمیل</Button>
          <Button icon={<CopyOutlined />} onClick={() => { if (issued) void navigator.clipboard?.writeText(invitationEmail(invite(issued)).body).then(() => api.success("متن دعوت‌نامه کپی شد.")).catch(() => api.info("کپی انجام نشد.")); }}>کپی متن دعوت‌نامه</Button>
        </Space>
      </Modal>
      <Modal open={setPw} title={`رمز «${person.n}»`} okText="ثبت رمز" cancelText="انصراف" onCancel={() => setSetPw(false)} destroyOnClose
        onOk={async () => { const v = await pwForm.validateFields(); if (run(() => store.setPassword(person.id, v.password), "رمز ثبت شد.")) { setSetPw(false); onChanged(); } }}>
        <Form form={pwForm} layout="vertical"><Form.Item name="password" label="رمز جدید (حداقل ۴ نویسه)" rules={[{ required: true, min: 4, message: "رمز باید دست‌کم ۴ نویسه باشد." }]}><Input.Password autoComplete="new-password" /></Form.Item></Form>
      </Modal>
    </div>
  );
}
