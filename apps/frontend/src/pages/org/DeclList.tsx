import { useMemo, useState } from "react";
import { useNavigate } from "react-router";
import { Alert, Button, Card, Empty, Form, Input, Modal, Popconfirm, Progress, Select, Space, Tag, Typography, message } from "antd";
import { DeleteOutlined, EditOutlined, FilePdfOutlined, FileWordOutlined, LoginOutlined, PlusOutlined } from "@ant-design/icons";
import PageHeading from "../../components/PageHeading";
import LegacyFrame from "../../portal/LegacyFrame";
import { DECL_LEVELS } from "../../lib/legacyModel";
import { ROLE_LABEL, listPeople } from "../../lib/legacyPeople";
import {
  assignedSteps, completion, createDeclaration, levelName, listDeclarations, myLevel, removeDeclaration,
  selectDeclaration, toFa, toggleOpen, updateDeclaration, type Declaration,
} from "../../lib/legacyDecl";

interface FormValues { name: string; by: string; lv: string }
interface EditValues { name: string; date: string; by: string }

/** اظهارنامه‌ها: ثبت، فهرست، ویرایش، حذف و ورود به فرم‌ها. */
export default function DeclList() {
  const navigate = useNavigate();
  const [version, setVersion] = useState(0);
  const [form] = Form.useForm<FormValues>();
  const [editForm] = Form.useForm<EditValues>();
  const [editing, setEditing] = useState<Declaration | null>(null);
  const [exporting, setExporting] = useState<{ id: string; kind: "zpdf" | "zdoc" } | null>(null);
  const [msg, holder] = message.useMessage();
  const refresh = () => setVersion((v) => v + 1);

  // `version` forces a fresh read after every change made through this page
  const items = useMemo(() => (version >= 0 ? listDeclarations() : []), [version]);
  const people = useMemo(() => (version >= 0 ? listPeople().filter((p) => p.r === "z" || p.r === "e" || p.r === "h") : []), [version]);
  const canCreate = myLevel() >= 1;
  const lvWatch = Form.useWatch("lv", form);
  const lvInfo = lvWatch ? DECL_LEVELS[lvWatch] : undefined;

  const onCreate = (v: FormValues) => {
    try {
      createDeclaration(v);
      form.resetFields();
      msg.success("اظهارنامه ثبت شد.");
      refresh();
    } catch (e) { msg.error(e instanceof Error ? e.message : "ثبت انجام نشد."); }
  };
  const enter = (id: string) => { selectDeclaration(id); navigate("/portal/legacy/dform"); };
  const openEdit = (d: Declaration) => { setEditing(d); editForm.setFieldsValue({ name: d.name, date: d.date, by: d.by ?? "" }); };
  const saveEdit = (v: EditValues) => { if (editing) { updateDeclaration(editing.id, v); setEditing(null); refresh(); } };

  return (
    <div className="page-stack">
      {holder}
      <PageHeading title="اظهارنامه" subtitle="ثبت و مدیریت اظهارنامه‌ها؛ پیشرفت هر اظهارنامه به‌طور خودکار محاسبه می‌شود" />
      {canCreate && (
        <Card className="content-card" title="ثبت اظهارنامه‌ی جدید">
          <Form form={form} layout="vertical" onFinish={onCreate} requiredMark>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "0 16px" }}>
              <Form.Item name="name" label="نام پروژه‌ی اظهارنامه" rules={[{ required: true, whitespace: true, message: "نام را وارد کنید" }]}><Input maxLength={120} /></Form.Item>
              <Form.Item name="by" label="تدوین‌کننده" initialValue="">
                <Select allowClear placeholder="انتخاب از فهرست افراد" options={people.map((p) => ({ value: p.n, label: `${p.n} — ${ROLE_LABEL[p.r]}` }))} showSearch />
              </Form.Item>
              <Form.Item name="lv" label="سطح مورد درخواست" rules={[{ required: true, message: "انتخاب سطح الزامی است" }]}>
                <Select placeholder="انتخاب سطح" options={Object.entries(DECL_LEVELS).map(([k, l]) => ({ value: k, label: l.n }))} />
              </Form.Item>
            </div>
            {lvInfo && <Alert type="info" showIcon style={{ marginBottom: 12 }} message={`مهلت تحویل: ${lvInfo.dl} · سقف امتیاز/صفحه: ${toFa(lvInfo.tot)}`} description={lvInfo.rule} />}
            <Button type="primary" htmlType="submit" icon={<PlusOutlined />}>ثبت اظهارنامه</Button>
          </Form>
        </Card>
      )}
      {items.length === 0 ? (
        <Card className="content-card"><Empty description="هنوز اظهارنامه‌ای ثبت نشده است." /></Card>
      ) : items.map((d) => {
        const pct = completion(d);
        return (
          <Card key={d.id} className="content-card" size="small"
            title={<Space wrap><Typography.Text strong>{d.name}</Typography.Text><Tag>{d.code}</Tag>{d.lv && <Tag color="gold">{levelName(d.lv)}</Tag>}<Tag color={d.open === 0 ? "default" : "green"}>{d.open === 0 ? "بسته" : "باز"}</Tag></Space>}
            extra={<Space wrap>
              <Button type="primary" icon={<LoginOutlined />} onClick={() => enter(d.id)}>ورود</Button>
              <Button icon={<FilePdfOutlined />} onClick={() => setExporting({ id: d.id, kind: "zpdf" })}>PDF</Button>
              <Button icon={<FileWordOutlined />} onClick={() => setExporting({ id: d.id, kind: "zdoc" })}>Word</Button>
            </Space>}>
            <Progress percent={pct} format={(p) => `${toFa(p ?? 0)}٪`} />
            <Space wrap style={{ marginTop: 8 }}>
              <Typography.Text type="secondary">تاریخ: {d.date}</Typography.Text>
              {d.by && <Typography.Text type="secondary">تدوین‌کننده: {d.by}</Typography.Text>}
              <Typography.Text type="secondary">مراحل واگذارشده: {toFa(assignedSteps(d))} از {toFa(7)}</Typography.Text>
            </Space>
            <div style={{ marginTop: 10 }}>
              <Space wrap>
                <Button size="small" icon={<EditOutlined />} onClick={() => openEdit(d)}>ویرایش</Button>
                <Button size="small" onClick={() => { toggleOpen(d.id); refresh(); }}>{d.open === 0 ? "باز کردن" : "بستن"}</Button>
                <Popconfirm title="این اظهارنامه و تمام داده‌های آن حذف شود؟" okText="حذف" cancelText="انصراف" okButtonProps={{ danger: true }} onConfirm={() => { removeDeclaration(d.id); refresh(); }}>
                  <Button size="small" danger icon={<DeleteOutlined />}>حذف</Button>
                </Popconfirm>
              </Space>
            </div>
          </Card>
        );
      })}
      <Modal open={!!editing} title="ویرایش اظهارنامه" onCancel={() => setEditing(null)} onOk={() => editForm.submit()} okText="ذخیره" cancelText="انصراف" destroyOnClose forceRender>
        <Form form={editForm} layout="vertical" onFinish={saveEdit}>
          <Form.Item name="name" label="نام" rules={[{ required: true, whitespace: true, message: "نام را وارد کنید" }]}><Input /></Form.Item>
          <Form.Item name="date" label="تاریخ"><Input /></Form.Item>
          <Form.Item name="by" label="تدوین‌کننده"><Input /></Form.Item>
        </Form>
      </Modal>
      <Modal open={!!exporting} title="ساخت خروجی" footer={null} onCancel={() => setExporting(null)} width={720} destroyOnClose>
        {exporting && <LegacyFrame section="dform" title="خروجی اظهارنامه" height={420} query={{ run: exporting.kind, id: exporting.id }} />}
      </Modal>
    </div>
  );
}
