import { useCallback, useEffect, useState } from "react";
import { Alert, Button, Card, Descriptions, Empty, Modal, Popconfirm, Space, Spin, Table, Tag, Typography, message } from "antd";
import { useNavigate, useParams } from "react-router";
import { ArrowRightOutlined, DownloadOutlined, EyeOutlined, FormOutlined, SendOutlined } from "@ant-design/icons";
import { useAuth } from "../auth/AuthProvider";
import { apiRequest } from "../lib/api";
import { useCenter } from "../components/layout/CenterContext";
import PageHeading from "../components/PageHeading";
import { STATUS_FA } from "../components/evaluation/AssessorEvaluation";
import { linkedEvaluation } from "../lib/centerEvalLink";
import { awardText, evaluationCompletion, evaluationScore, getEvaluation } from "../lib/legacyEval";
import { projectBackup } from "../lib/report/reports/evaluation";
import { toFa } from "../lib/legacyDecl";
import { downloadText } from "../components/evaluation/ProjectReports";

const { Text } = Typography;
interface Line { project: { id: string; title: string; code: string; organizationName: string; status: string }; role: string }
interface Sub { id: string; kind: string; title: string; status: string; submittedAt: string; submittedByName: string }
interface ReportRow { userId: string; fullName: string; role: string; received: boolean; sentAt: string | null; summary: { score: number; completion: number; award: string } | null }
const SUB_STATUS: Record<string, string> = { pending: "در انتظار بررسی", accepted: "پذیرفته‌شده", returned: "برگشت‌خورده" };

/** One project card of an assessor / lead assessor: the declaration file, the evaluation, and sending the evaluation report to the main project card. */
export default function MyProject() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const { user } = useCenter();
  const { accessToken } = useAuth();
  const [line, setLine] = useState<Line | null>(null);
  const [subs, setSubs] = useState<Sub[]>([]);
  const [reports, setReports] = useState<ReportRow[]>([]);
  const [error, setError] = useState("");
  const [view, setView] = useState<{ title: string; text: string } | null>(null);
  const [version, setVersion] = useState(0);
  const [api, holder] = message.useMessage();

  const load = useCallback(async () => {
    if (!user) return;
    try {
      const prof = await apiRequest<{ tasks: Line[]; history: Line[] }>(`/center/directory/${user.id}/profile`, accessToken);
      const mine = [...prof.tasks, ...prof.history].find((x) => x.project.id === id);
      if (!mine) { setError("این پروژه جزو پروژه‌های شما نیست."); return; }
      setLine(mine);
      const [all, rep] = await Promise.all([
        apiRequest<Sub[] & { projectId?: string }[]>(`/center/submissions?projectId=${id}`, accessToken),
        apiRequest<ReportRow[]>(`/center/projects/${id}/assessor-reports`, accessToken),
      ]);
      setSubs((all as Sub[]).filter((s) => s.kind === "statement")); setReports(rep);
    } catch (e) { setError(e instanceof Error ? e.message : "بارگذاری انجام نشد."); }
  }, [user, accessToken, id]);
  useEffect(() => { void load(); }, [load]);

  const fetchPayload = async (s: Sub) => JSON.stringify((await apiRequest<{ payload: unknown }>(`/center/submissions/${s.id}`, accessToken)).payload, null, 2);
  const evalId = user && version >= 0 ? linkedEvaluation(id, user.id) : null;
  const ev = evalId ? getEvaluation(evalId) : null;
  const completion = ev ? evaluationCompletion(ev) : 0;
  const mineReport = reports.find((r) => user && line && r.userId !== "" && r.fullName === user.fullName);

  const send = async () => {
    if (!user || !ev || !evalId) return;
    try {
      await apiRequest(`/center/projects/${id}/assessor-reports`, accessToken, { method: "POST", body: {
        actorId: user.id,
        summary: { evalName: ev.name, level: ev.lvl, score: evaluationScore(ev), completion, award: ev.lvl === "m" ? awardText(ev) : "" },
        backup: projectBackup(evalId)?.text ?? "",
      } });
      void api.success("گزارش ارزیابی شما به کارت پروژهٔ ارزیابی ارسال شد.");
      setVersion((v) => v + 1); await load();
    } catch (e) { void api.error(e instanceof Error ? e.message : "ارسال انجام نشد."); }
  };

  if (error) return <Alert type="error" showIcon message={error} />;
  if (!line) return <div className="data-state"><Spin size="large" /></div>;
  const p = line.project;
  return (
    <div className="page-stack">
      {holder}
      <PageHeading title={p.title} subtitle={`${p.organizationName} · ${p.code}`}
        extra={<Button icon={<ArrowRightOutlined />} onClick={() => user && navigate(`/directory/${user.id}`)}>بازگشت به پروفایل من</Button>} />
      <Card className="content-card">
        <Descriptions column={{ xs: 1, sm: 3 }} size="small">
          <Descriptions.Item label="وظیفهٔ من در پروژه"><Tag color={line.role === "سرارزیاب" ? "purple" : "blue"}>{line.role}</Tag></Descriptions.Item>
          <Descriptions.Item label="وضعیت پروژه">{STATUS_FA[p.status] ?? p.status}</Descriptions.Item>
          <Descriptions.Item label="گزارش من">{mineReport?.received ? <Tag color="green">به کارت پروژه ارسال شده</Tag> : <Tag>ارسال نشده</Tag>}</Descriptions.Item>
        </Descriptions>
      </Card>
      <Card className="content-card" title="۱. اظهارنامهٔ سازمان">
        {subs.length === 0 ? <Empty description="هنوز اظهارنامه‌ای برای این پروژه دریافت نشده است." /> : (
          <Table<Sub> rowKey="id" size="small" pagination={false} scroll={{ x: 560 }} dataSource={subs} columns={[
            { title: "عنوان", dataIndex: "title" }, { title: "ارسال‌کننده", dataIndex: "submittedByName" },
            { title: "تاریخ", dataIndex: "submittedAt", render: (v: string) => new Date(v).toLocaleDateString("fa-IR") },
            { title: "وضعیت", dataIndex: "status", render: (v: string) => SUB_STATUS[v] ?? v },
            { title: "فایل", key: "f", render: (_: unknown, s) => (
              <Space>
                <Button size="small" icon={<EyeOutlined />} onClick={() => void fetchPayload(s).then((text) => setView({ title: s.title, text })).catch(() => api.error("بارگذاری سند انجام نشد."))}>مشاهده</Button>
                <Button size="small" icon={<DownloadOutlined />} onClick={() => void fetchPayload(s).then((text) => downloadText(`اظهارنامه-${p.code}-${s.id}.json`, text)).catch(() => api.error("دریافت سند انجام نشد."))}>دانلود</Button>
              </Space>) },
          ]} />
        )}
      </Card>
      <Card className="content-card" title="۲. ارزیابی">
        <Space direction="vertical" style={{ width: "100%" }}>
          <Text type="secondary">با ورود به ارزیابی، همان مراحل «ارزیابی» باشگاه تعالی را برای این پروژه انجام می‌دهید. پیشرفت شما: {ev ? `${toFa(completion)}٪ — امتیاز ${toFa(evaluationScore(ev))}` : "شروع نشده"}</Text>
          <div><Button type="primary" icon={<FormOutlined />} onClick={() => navigate(`/my-eval/${id}`)}>{ev ? "ادامهٔ ارزیابی" : "ارزیابی"}</Button></div>
        </Space>
      </Card>
      <Card className="content-card" title="۳. ارسال گزارش ارزیابی به کارت پروژه">
        <Space direction="vertical" style={{ width: "100%" }}>
          <Text type="secondary">پس از پایان ارزیابی، گزارش خود را به کارت پروژهٔ ارزیابی اصلی بفرستید تا مسئول مرکز از دریافت آن مطمئن شود. ارسال با اختیار خودتان است و می‌توانید دوباره (با نسخهٔ تازه) بفرستید.</Text>
          {mineReport?.received && mineReport.sentAt && <Alert type="success" showIcon message={`آخرین ارسال: ${new Date(mineReport.sentAt).toLocaleString("fa-IR")}`} />}
          <Popconfirm title={completion < 100 ? `ارزیابی شما ${toFa(completion)}٪ کامل است؛ با این حال ارسال شود؟` : "گزارش ارزیابی ارسال شود؟"} okText="ارسال" cancelText="انصراف" disabled={!ev} onConfirm={() => void send()}>
            <Button type="primary" icon={<SendOutlined />} disabled={!ev}>{mineReport?.received ? "ارسال دوبارهٔ گزارش" : "ارسال گزارش به کارت پروژه"}</Button>
          </Popconfirm>
          {!ev && <Text type="secondary">ابتدا ارزیابی را شروع کنید.</Text>}
        </Space>
      </Card>
      <Modal open={!!view} title={view?.title} onCancel={() => setView(null)} footer={<Button onClick={() => setView(null)}>بستن</Button>} width={720}>
        <pre dir="ltr" style={{ maxHeight: 420, overflow: "auto", whiteSpace: "pre-wrap" }}>{view?.text}</pre>
      </Modal>
    </div>
  );
}
