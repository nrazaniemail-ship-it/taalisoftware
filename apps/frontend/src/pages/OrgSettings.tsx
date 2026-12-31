import ClubSampleTab from "./settings/ClubSampleTab";
import { useMemo, useState } from "react";
import { useNavigate } from "react-router";
import { Button, Card, Form, Input, Space, Table, Tabs, Tag, Typography, message } from "antd";
import { PlusOutlined } from "@ant-design/icons";
import AppearanceTab from "./settings/AppearanceTab";
import HeaderTab from "./settings/HeaderTab";
import SecurityTab from "./settings/SecurityTab";
import AboutTab from "./settings/AboutTab";
import { usePortalUser } from "../portal/PortalUser";
import { useOrg } from "../portal/OrgContext";
import PageHeading from "../components/PageHeading";
import * as store from "../lib/legacyPeople";
import { ClubPersonFormModal, ROLE_COLOR } from "../components/club/ClubPersonAdmin";
import AccessMatrixTable from "../components/common/AccessMatrixTable";
import { CLUB_DEFAULT, CLUB_LOCKED, CLUB_ROLES, CLUB_SECTIONS, type AccessMatrix } from "../lib/accessMatrix";
import { clubMatrix, saveClubMatrix } from "../lib/legacyAccess";

const { Title, Paragraph } = Typography;

/** «کاربران و وظایف»: only code and name; the profile page holds every field and the edit / password / delete actions. */
function PeopleTab() {
  const { version } = usePortalUser();
  const navigate = useNavigate();
  const [creating, setCreating] = useState(false);
  const [tick, setTick] = useState(0);
  const people = useMemo(() => { store.ensureCodes(); return store.listPeople(); }, [version, tick]);
  return (
    <>
      <Space style={{ width: "100%", justifyContent: "space-between", marginBottom: 12 }} wrap>
        <Title level={4} style={{ margin: 0 }}>لیست ارزیابان و تدوینگران اظهارنامه</Title>
        <Button type="primary" icon={<PlusOutlined />} onClick={() => setCreating(true)}>افزودن فرد</Button>
      </Space>
      <Paragraph type="secondary">
        برای دیدن همهٔ مشخصات و ویرایش، حذف یا صدور رمز، روی نام فرد بزنید. پیشوند کد جایگاه را نشان می‌دهد: CH مسئول باشگاه، LA سرارزیاب، AS ارزیاب، DC تدوینگر اظهارنامه.
      </Paragraph>
      <Table<store.Person>
        rowKey="id" dataSource={people} pagination={{ pageSize: 20, hideOnSinglePage: true }}
        locale={{ emptyText: "فردی ثبت نشده است." }}
        columns={[
          { title: "کد", dataIndex: "code", width: 120, render: (v?: string) => <span dir="ltr">{v ?? "—"}</span> },
          { title: "نام", dataIndex: "n", render: (v: string, p) => <Button type="link" style={{ padding: 0, height: "auto", whiteSpace: "normal", textAlign: "start" }} aria-label={`پروفایل ${v}`} onClick={() => navigate(`/portal/users/${p.id}`)}>{v}</Button> },
        ]}
      />
      <ClubPersonFormModal target={creating ? "new" : null} onClose={() => setCreating(false)} onSaved={() => setTick((t) => t + 1)} />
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
