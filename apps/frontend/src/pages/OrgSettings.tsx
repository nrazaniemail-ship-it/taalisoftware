import ClubSampleTab from "./settings/ClubSampleTab";
import { useMemo, useState } from "react";
import { Alert, Button, Card, Form, Input, InputNumber, Modal, Popconfirm, Select, Space, Table, Tabs, Tag, Tooltip, Typography, message } from "antd";
import { CopyOutlined, DeleteOutlined, EditOutlined, KeyOutlined, MailOutlined, PlusOutlined } from "@ant-design/icons";
import AppearanceTab from "./settings/AppearanceTab";
import HeaderTab from "./settings/HeaderTab";
import SecurityTab from "./settings/SecurityTab";
import AboutTab from "./settings/AboutTab";
import { usePortalUser } from "../portal/PortalUser";
import { useOrg } from "../portal/OrgContext";
import PageHeading from "../components/PageHeading";
import * as store from "../lib/legacyPeople";
import { NationalCardScan } from "../components/NationalCardScan";
import { isValidNationalId } from "../lib/nationalCard";
import AccessMatrixTable from "../components/common/AccessMatrixTable";
import { CLUB_DEFAULT, CLUB_LOCKED, CLUB_ROLES, CLUB_SECTIONS, type AccessMatrix } from "../lib/accessMatrix";
import { clubMatrix, saveClubMatrix } from "../lib/legacyAccess";
import { invitationEmail, invitationMailto } from "../lib/invitation";

const { Title, Paragraph, Text } = Typography;
const ROLE_OPTIONS = (Object.keys(store.ROLE_LABEL) as store.Role[]).map((k) => ({ value: k, label: store.ROLE_LABEL[k] }));
const ROLE_COLOR: Record<store.Role, string> = { z: "blue", e: "green", h: "purple", m: "gold" };
interface PersonForm { n: string; r: store.Role; em: string; de: number; ee: number; org?: string; nid?: string }

/** «کاربران و وظایف»: profiles, duties (جایگاه) and sign-in passwords — managed by the head assessor. */
function PeopleTab() {
  const { me, version, refresh } = usePortalUser();
  const { orgs } = useOrg();
  const orgName = (id?: string) => { const o = orgs?.find((x) => x.id === id); return o ? (o.displayName ?? o.legalName) : "—"; };
  const [editing, setEditing] = useState<store.Person | "new" | null>(null);
  const [issued, setIssued] = useState<{ person: store.Person; code: string } | null>(null);
  const [setPwFor, setSetPwFor] = useState<store.Person | null>(null);
  const [form] = Form.useForm<PersonForm>();
  const [pwForm] = Form.useForm<{ password: string }>();
  const [api, holder] = message.useMessage();
  const people = useMemo(() => store.listPeople(), [version]);

  const run = (fn: () => void, ok?: string) => {
    try { fn(); if (ok) api.success(ok); refresh(); return true; }
    catch (e) { api.error(e instanceof Error ? e.message : "انجام نشد."); return false; }
  };
  const open = (row: store.Person | "new") => {
    setEditing(row); form.resetFields();
    form.setFieldsValue(row === "new" ? { r: "z", de: 0, ee: 0, org: me?.org } : { n: row.n, r: row.r, em: row.em, de: row.de, ee: row.ee, org: row.org, nid: row.nid });
  };
  const save = async () => {
    const v = await form.validateFields();
    if (run(() => store.savePerson({ id: editing && editing !== "new" ? editing.id : undefined, ...v }), "پروفایل ذخیره شد.")) setEditing(null);
  };
  const issue = (p: store.Person) => { try { const code = store.issuePassword(p.id); refresh(); setIssued({ person: p, code }); } catch (e) { api.error(e instanceof Error ? e.message : "انجام نشد."); } };
  const inviteOf = (p: store.Person, code: string) => ({ name: p.n, code, portal: "club" as const, roleLabel: store.ROLE_LABEL[p.r] });
  const mailto = (p: store.Person, code: string) => { window.location.href = invitationMailto(p.em, inviteOf(p, code)); };

  return (
    <>
      {holder}
      <Space style={{ width: "100%", justifyContent: "space-between", marginBottom: 12 }} wrap>
        <Title level={4} style={{ margin: 0 }}>لیست ارزیابان و تدوینگران اظهارنامه</Title>
        <Button type="primary" icon={<PlusOutlined />} onClick={() => open("new")}>افزودن فرد</Button>
      </Space>
      <Paragraph type="secondary">
        جایگاه هر فرد، وظیفه‌ی او و لایه‌هایی از منو را که می‌بیند تعیین می‌کند: تدوینگر ← اظهارنامه و کتابخانه؛ ارزیاب ← به‌علاوه ارزیابی، ارزشیابی و پروژه‌های بهبود؛ سرارزیاب ← همه‌ی بخش‌ها و مدیریت کاربران.
        برای هر فرد «ایجاد و ارسال رمز» را بزنید؛ فرد در صفحه‌ی ورود نامش را انتخاب و آن رمز را وارد می‌کند. رتبه‌ی تعالی = تجربه اظهارنامه × (۲ × تجربه ارزیابی).
      </Paragraph>
      <Table<store.Person>
        rowKey="id" dataSource={people} pagination={false} scroll={{ x: 900 }}
        locale={{ emptyText: "فردی ثبت نشده است." }}
        columns={[
          { title: "نام", dataIndex: "n" },
          { title: "وظیفه (جایگاه)", dataIndex: "r", render: (r: store.Role) => <Tag color={ROLE_COLOR[r]}>{store.ROLE_LABEL[r]}</Tag> },
          { title: "سازمان", dataIndex: "org", render: (v?: string) => orgName(v) },
          { title: "ایمیل", dataIndex: "em", render: (v: string) => <span dir="ltr">{v || "—"}</span> },
          { title: "تجربه اظهارنامه / ارزیابی", render: (_, p) => `${p.de} / ${p.ee}` },
          { title: "رتبه تعالی", render: (_, p) => store.rank(p) },
          { title: "وظایف محول‌شده", render: (_, p) => store.taskCount(p.id) },
          { title: "رمز", render: (_, p) => store.hasPassword(p) ? <Tag color="green">تعیین شده</Tag> : <Tag>بدون رمز</Tag> },
          {
            title: "عملیات", key: "a", render: (_, p) => (
              <Space wrap size={4}>
                <Tooltip title="ویرایش"><Button size="small" icon={<EditOutlined />} aria-label="ویرایش" onClick={() => open(p)} /></Tooltip>
                {p.r === "h"
                  ? <Button size="small" icon={<KeyOutlined />} onClick={() => { pwForm.resetFields(); setSetPwFor(p); }}>تعیین رمز</Button>
                  : <Popconfirm title="رمز جدید ساخته شود؟ رمز قبلی این فرد باطل می‌شود." okText="بله" cancelText="خیر" onConfirm={() => issue(p)}><Button size="small" icon={<KeyOutlined />}>ایجاد و ارسال رمز</Button></Popconfirm>}
                <Popconfirm title={`«${p.n}» حذف شود؟`} okText="حذف" cancelText="انصراف" onConfirm={() => run(() => store.removePerson(p.id), "حذف شد.")}><Tooltip title="حذف"><Button size="small" danger icon={<DeleteOutlined />} aria-label="حذف" disabled={p.id === me?.id} /></Tooltip></Popconfirm>
              </Space>
            ),
          },
        ]}
      />

      <Modal open={!!editing} title={editing === "new" ? "افزودن فرد" : "ویرایش پروفایل"} okText="ذخیره" cancelText="انصراف" onOk={() => void save()} onCancel={() => setEditing(null)} destroyOnClose>
        <NationalCardScan onResult={(r) => { const nm = `${r.firstName} ${r.lastName}`.trim(); form.setFieldsValue({ ...(nm ? { n: nm } : {}), ...(r.nationalId ? { nid: r.nationalId } : {}) }); }} />
        <Form form={form} layout="vertical">
          <Form.Item name="n" label="نام و نام خانوادگی" rules={[{ required: true, message: "نام را وارد کنید." }]}><Input maxLength={60} /></Form.Item>
          <Form.Item name="nid" label="کد ملی" extra="فقط در همین مرورگر ذخیره می‌شود و در جدول نمایش داده نمی‌شود." rules={[{ validator: (_, v) => (!v || isValidNationalId(String(v)) ? Promise.resolve() : Promise.reject(new Error("کد ملی معتبر نیست (۱۰ رقم با رقم کنترل درست)."))) }]}><Input dir="ltr" maxLength={10} inputMode="numeric" /></Form.Item>
          <Form.Item name="r" label="وظیفه (جایگاه)" rules={[{ required: true }]}><Select options={ROLE_OPTIONS} /></Form.Item>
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

      <Modal open={!!issued} title={`رمز ورود «${issued?.person.n ?? ""}»`} footer={<Button onClick={() => setIssued(null)}>بستن</Button>} onCancel={() => setIssued(null)}>
        <Alert type="warning" showIcon style={{ marginBottom: 12 }} message="این رمز فقط همین‌جا نمایش داده می‌شود. دعوت‌نامهٔ کوتاه (شامل لینک نجات و رمز) آمادهٔ ارسال به همین فرد است." />
        <Text code style={{ fontSize: 24, display: "block", textAlign: "center", letterSpacing: 4 }} dir="ltr">{issued?.code}</Text>
        <Space style={{ marginTop: 16 }} wrap>
          <Button type="primary" icon={<MailOutlined />} disabled={!issued?.person.em} onClick={() => issued && mailto(issued.person, issued.code)}>ارسال دعوت‌نامه با ایمیل</Button>
          <Button icon={<CopyOutlined />} onClick={() => { if (issued) void navigator.clipboard?.writeText(invitationEmail(inviteOf(issued.person, issued.code)).body).then(() => api.success("متن دعوت‌نامه کپی شد.")).catch(() => api.info("کپی انجام نشد.")); }}>کپی متن دعوت‌نامه</Button>
        </Space>
      </Modal>

      <Modal open={!!setPwFor} title={`رمز «${setPwFor?.n ?? ""}»`} okText="ثبت رمز" cancelText="انصراف" onCancel={() => setSetPwFor(null)} destroyOnClose
        onOk={async () => { const v = await pwForm.validateFields(); if (setPwFor && run(() => store.setPassword(setPwFor.id, v.password), "رمز ثبت شد.")) setSetPwFor(null); }}>
        <Form form={pwForm} layout="vertical"><Form.Item name="password" label="رمز جدید (حداقل ۴ نویسه)" rules={[{ required: true, min: 4, message: "رمز باید دست‌کم ۴ نویسه باشد." }]}><Input.Password autoComplete="new-password" /></Form.Item></Form>
      </Modal>
    </>
  );
}

/** What non-head users see: their own profile, duty and a password change. */
function MyProfileTab() {
  const { me, refresh } = usePortalUser();
  const { org } = useOrg();
  const orgNameMy = org ? (org.displayName ?? org.legalName) : "تعیین نشده";
  const [form] = Form.useForm<{ oldPw: string; newPw: string; newPw2: string }>();
  const [api, holder] = message.useMessage();
  if (!me) return null;
  const change = async () => {
    const v = await form.validateFields();
    try { store.changeOwnPassword(me.id, v.oldPw, v.newPw); form.resetFields(); refresh(); api.success("رمز تغییر کرد."); }
    catch (e) { api.error(e instanceof Error ? e.message : "انجام نشد."); }
  };
  return (
    <Card className="content-card" style={{ maxWidth: 520 }}>
      {holder}
      <Title level={4} style={{ marginTop: 0 }}>{me.n}</Title>
      <Paragraph>وظیفه (جایگاه): <Tag color={ROLE_COLOR[me.r]}>{store.ROLE_LABEL[me.r]}</Tag> — وظایف محول‌شده: {store.taskCount(me.id)}</Paragraph>
      <Paragraph>سازمان: <Tag color="blue">{orgNameMy}</Tag></Paragraph>
      <Paragraph type="secondary">جایگاه، سازمان و فهرست افراد را فقط سرارزیاب تغییر می‌دهد.</Paragraph>
      <Form form={form} layout="vertical">
        <Form.Item name="oldPw" label="رمز فعلی" rules={[{ required: true, message: "رمز فعلی را وارد کنید." }]}><Input.Password autoComplete="current-password" /></Form.Item>
        <Form.Item name="newPw" label="رمز جدید (حداقل ۴ نویسه)" rules={[{ required: true, min: 4, message: "رمز باید دست‌کم ۴ نویسه باشد." }]}><Input.Password autoComplete="new-password" /></Form.Item>
        <Form.Item name="newPw2" label="تکرار رمز جدید" dependencies={["newPw"]} rules={[{ required: true, message: "تکرار رمز را وارد کنید." }, ({ getFieldValue }) => ({ validator: (_, v) => (!v || v === getFieldValue("newPw") ? Promise.resolve() : Promise.reject(new Error("تکرار رمز یکسان نیست."))) })]}><Input.Password autoComplete="new-password" /></Form.Item>
        <Button type="primary" onClick={() => void change()}>تغییر رمز</Button>
      </Form>
    </Card>
  );
}

/** «کاربران»: people, duties and passwords (the head) or one's own profile (everybody else). */
export function OrgUsers() {
  const { level } = usePortalUser();
  return (
    <div className="page-stack">
      <PageHeading title="کاربران" subtitle="مدیریت کاربران، وظایف و رمزها" />
      <Card className="content-card">{level >= 3 ? <PeopleTab /> : <MyProfileTab />}</Card>
    </div>
  );
}

/** The Club's access table: which role opens which section. Only level-3 users (heads) see this tab. */
function AccessTab() {
  const { refresh } = usePortalUser();
  const [matrix, setMatrix] = useState<AccessMatrix>(() => clubMatrix());
  const [api, holder] = message.useMessage();
  return (
    <>
      {holder}
      <AccessMatrixTable roles={CLUB_ROLES} sections={CLUB_SECTIONS} matrix={matrix} defaults={CLUB_DEFAULT} locked={CLUB_LOCKED}
        onSave={(m) => { saveClubMatrix(m); setMatrix(clubMatrix()); refresh(); void api.success("دسترسی‌ها ذخیره شد."); }} />
    </>
  );
}

/** «تنظیمات» — appearance, report header, security and backup, access table, guide. */
export default function OrgSettings() {
  const { level } = usePortalUser();
  const items = [
    { key: "look", label: "ظاهر و نمایش", children: <AppearanceTab /> },
    ...(level >= 3 ? [
      { key: "header", label: "سربرگ گزارش", children: <HeaderTab /> },
      { key: "security", label: "امنیت و پشتیبان‌گیری", children: <SecurityTab /> },
      { key: "access", label: "دسترسی", children: <AccessTab /> },
      { key: "sample", label: "نمونه‌کار", children: <ClubSampleTab /> },
    ] : []),
    { key: "about", label: "راهنما و درباره", children: <AboutTab /> },
  ];
  return (
    <div className="page-stack">
      <PageHeading title="تنظیمات" subtitle="ظاهر برنامه، سربرگ گزارش، پشتیبان‌گیری و دسترسی نقش‌ها" />
      <Card className="content-card"><Tabs destroyInactiveTabPane items={items} /></Card>
    </div>
  );
}
