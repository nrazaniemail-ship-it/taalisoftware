import { useCallback, useEffect, useState } from "react";
import { Alert, Button, Card, Col, Form, Input, InputNumber, Modal, Row, Space, Statistic, Typography, message } from "antd";
import { PlusOutlined, TrophyOutlined } from "@ant-design/icons";
import { useNavigate } from "react-router";
import { useAuth } from "../auth/AuthProvider";
import { CardIconActions, ExportIcons } from "../components/common/CardKit";
import DataState from "../components/common/DataState";
import { closeOrConfirm } from "../components/common/confirmUnsaved";
import { runReport } from "../lib/report/run";
import { centerProjectFullReport } from "../lib/report/reports/centerProjectFull";
import { toFa } from "../modules/declarations";
import { loadProjectBundle, projectsService } from "../modules/projects";
import { useCenter } from "../components/layout/CenterContext";
import type { Block, ReportDoc } from "../lib/report/model";

const { Title, Text } = Typography;
interface Cycle { id: string; name: string; year: number; projectCount: number; completed: number; organizations: number }
interface ProjRow { id: string; status: string; year?: number }
const STATUS: Record<string, string> = { draft: "آماده شروع", statement_in_progress: "تدوین اظهارنامه", submitted: "اظهارنامه دریافت شد", assessment_in_progress: "در حال ارزیابی", consensus: "اجماع", completed: "تکمیل‌شده" };

/** «پروژه‌ها»: one card per award cycle (e.g. «جایزه تعالی سازمانی - ۱۴۰۵»); entering a card shows that year's assessment projects. */
export default function ProjectCycles() {
  const { accessToken } = useAuth();
  const { user } = useCenter();
  const navigate = useNavigate();
  const [rows, setRows] = useState<Cycle[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState<Cycle | null>(null);
  const [open, setOpen] = useState(false);
  const [form] = Form.useForm<{ name: string; year: number }>();
  const [api, holder] = message.useMessage();

  const load = useCallback(async () => {
    setLoading(true);
    try { setRows(await projectsService.cycles<Cycle>(accessToken)); setError(""); }
    catch (e) { setError(e instanceof Error ? e.message : "بارگذاری دوره‌ها انجام نشد."); }
    finally { setLoading(false); }
  }, [accessToken]);
  useEffect(() => { void load(); }, [load]);

  const close = () => { setOpen(false); setEditing(null); form.resetFields(); };
  const submit = async (v: { name: string; year: number }) => {
    try {
      if (editing) await projectsService.updateCycle(accessToken, editing.id, { name: v.name, year: v.year });
      else await projectsService.createCycle(accessToken, { name: v.name, year: v.year });
      api.success(editing ? "دوره ذخیره شد." : "دوره ایجاد شد.");
      close(); await load();
    } catch (e) { api.error(e instanceof Error ? e.message : "ذخیره انجام نشد."); }
  };
  const remove = async (c: Cycle) => {
    try { await projectsService.deleteCycle(accessToken, c.id); api.success("دوره حذف شد."); await load(); }
    catch (e) { api.error(e instanceof Error ? e.message : "حذف انجام نشد."); }
  };
  /** Full file of the cycle: every project's whole card, one after another. */
  const exportCycle = (c: Cycle) => async (): Promise<ReportDoc | null> => {
    const all = (await projectsService.list<ProjRow>(accessToken)).filter((p) => p.status !== "cancelled" && p.year === c.year);
    const blocks: Block[] = [{ k: "h", level: 1, text: c.name }, { k: "p", muted: true, text: `${toFa(all.length)} پروژه · ${toFa(c.completed)} تکمیل‌شده · ${toFa(c.organizations)} سازمان` }];
    for (const p of all) {
      const doc = centerProjectFullReport(await loadProjectBundle(accessToken, p.id, user?.id, STATUS[p.status] ?? p.status));
      blocks.push({ k: "pagebreak" }, ...doc.blocks);
    }
    return { title: c.name, file: `دوره-${c.year}`, blocks, landscape: true };
  };

  return (
    <div className="page-stack">
      {holder}
      <div className="page-heading"><div><Title level={2}>پروژه‌های ارزیابی تعالی</Title><Text type="secondary">هر دوره جایزه تعالی سازمانی یک کارت دارد؛ با ورود به آن، پروژه‌های ارزیابی همان سال را می‌بینید.</Text></div>
        <Button type="primary" icon={<PlusOutlined />} onClick={() => { form.setFieldsValue({ year: 1405 }); setOpen(true); }}>دوره جایزه تعالی سازمانی جدید</Button>
      </div>
      {error && <Alert type="error" showIcon message={error} />}
      <DataState status={loading ? "loading" : rows.length ? "success" : "empty"} emptyDescription="هنوز دوره‌ای ثبت نشده است.">
        <Row gutter={[16, 16]}>
          {rows.map((c) => (
            <Col xs={24} md={12} xl={8} key={c.id}>
              <Card className="project-card tone-blue" hoverable>
                <div className="card-band">
                <Space align="start" className="card-band-title"><TrophyOutlined style={{ fontSize: 28 }} /><div><Title level={5} style={{ marginTop: 0 }}>{c.name}</Title><Text type="secondary">سال ارزیابی {toFa(c.year)}</Text></div></Space>
                <div className="project-card-toolbar"><span /><CardIconActions onEdit={() => { setEditing(c); form.setFieldsValue({ name: c.name, year: c.year }); setOpen(true); }} onDelete={() => void remove(c)} deleteTitle="حذف دوره" deleteDescription="فقط دورهٔ بدون پروژه حذف می‌شود." /></div>
                </div>
                <div className="card-main">
                <Row gutter={8} style={{ margin: "12px 0" }}>
                  <Col span={8}><Statistic title="پروژه" value={c.projectCount} formatter={(v) => toFa(String(v))} /></Col>
                  <Col span={8}><Statistic title="تکمیل‌شده" value={c.completed} formatter={(v) => toFa(String(v))} /></Col>
                  <Col span={8}><Statistic title="سازمان" value={c.organizations} formatter={(v) => toFa(String(v))} /></Col>
                </Row>
                <ExportIcons onExcel={() => void runReport(exportCycle(c), "xlsx")} onPdf={() => void runReport(exportCycle(c), "pdf")} onWord={() => void runReport(exportCycle(c), "docx")} />
                <div className="project-card-bottom"><Button size="large" type="primary" block onClick={() => navigate(`/projects/cycles/${c.id}`)}>ورود به دوره</Button></div>
                </div>
              </Card>
            </Col>
          ))}
        </Row>
      </DataState>
      <Modal title={editing ? "ویرایش دوره" : "دوره جایزه تعالی سازمانی جدید"} open={open} okText="ذخیره" cancelText="انصراف" onCancel={() => closeOrConfirm(form, close)} onOk={() => form.submit()} destroyOnClose>
        <Form form={form} layout="vertical" onFinish={submit}>
          <Form.Item name="year" label="سال انجام ارزیابی تعالی" rules={[{ required: true, message: "سال را وارد کنید." }]}><InputNumber min={1380} max={1500} style={{ width: "100%" }} onChange={(y) => { if (!editing && y && !form.isFieldTouched("name")) form.setFieldValue("name", `جایزه تعالی سازمانی - ${toFa(Number(y))}`); }} /></Form.Item>
          <Form.Item name="name" label="نام دوره" rules={[{ required: true, whitespace: true, message: "نام دوره را وارد کنید." }]}><Input placeholder="جایزه تعالی سازمانی - ۱۴۰۵" /></Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
