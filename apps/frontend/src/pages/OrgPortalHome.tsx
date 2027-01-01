import { useEffect, useState } from "react";
import { Alert, Card, Col, Row, Statistic, Table, Tag, Typography } from "antd";
import { CompassOutlined, EditOutlined, CheckCircleOutlined, ClockCircleOutlined, FileTextOutlined, RollbackOutlined, SendOutlined } from "@ant-design/icons";
import { useAuth } from "../auth/AuthProvider";
import { listDocs } from "../lib/legacyDocs";
import { taskCount } from "../lib/legacyPeople";
import PageHeading from "../components/PageHeading";
import { useOrg } from "../portal/OrgContext";
import { usePortalUser } from "../portal/PortalUser";
import { clubService } from "../modules/club";
import { useDashboardStyle } from "../lib/useDashboardStyle";
import { dashboardLayout } from "../lib/dashboardStyle";
import { HeroBanner, ProcessRoadmap, QuickActions, StatusDonut } from "../components/dashboard/DashboardWidgets";

const { Text } = Typography;
const faNum = (v: unknown) => Number(v).toLocaleString("fa-IR");
export interface SubmissionRow {
  id: string; title: string; kind: string; status: string; projectTitle: string;
  submittedAt: string; reviewNote: string | null;
}
export const STATUS: Record<string, { text: string; color: string }> = {
  pending: { text: "در انتظار بررسی مرکز", color: "gold" },
  accepted: { text: "پذیرفته‌شده", color: "green" },
  returned: { text: "برگشت‌خورده", color: "red" },
};
export const KIND: Record<string, string> = { statement: "اظهارنامه", assessment: "گزارش ارزیابی میدانی" };

export default function OrgPortalHome() {
  const { accessToken } = useAuth();
  const { orgId, org } = useOrg();
  const { me } = usePortalUser();
  const [rows, setRows] = useState<SubmissionRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    setLoading(true);
    clubService.submissions<SubmissionRow>(accessToken, orgId)
      .then((d) => { if (active) { setRows(d); setError(""); } })
      .catch((r: unknown) => { if (active) setError(r instanceof Error ? r.message : "بارگذاری انجام نشد."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [accessToken, orgId]);

  const dashStyle = useDashboardStyle();
  const ds = dashboardLayout(dashStyle);
  const count = (s: string) => rows.filter((r) => r.status === s).length;
  const declarations = listDocs("statement").length;
  const projects = listDocs("assessment").length;
  const mine = me ? taskCount(me.id) : 0;

  return (
    <div className={`page-stack dash-skin dash-skin-${dashStyle}`}>
      <PageHeading title={org?.displayName ?? org?.legalName ?? "باشگاه تعالی سازمان‌ها"} subtitle="نمای کلی اسناد ارسال‌شده به مرکز تعالی سازمانی و کارهای در دست اقدام" />
      {ds === "b" && <HeroBanner title="مسیر تعالی، با نجات" subtitle="از تدوین اظهارنامه و ارزیابی تا ارسال به مرکز؛ گام‌به‌گام و با راهنما" actions={[
        { label: "مسیر تعالی شما", to: "/portal/path", primary: true }, { label: "ارسال به مرکز", to: "/portal/submit" }]} />}
      {error && <Alert type="error" showIcon message={error} />}
      <Row gutter={[16, 16]}>
        <Col xs={24} sm={12} xl={6}><Card className="metric-card" loading={loading}><Statistic formatter={faNum} title="ارسال‌شده به مرکز" value={faNum(rows.length)} prefix={<SendOutlined />} /></Card></Col>
        <Col xs={24} sm={12} xl={6}><Card className="metric-card" loading={loading}><Statistic formatter={faNum} title="در انتظار بررسی" value={count("pending")} prefix={<ClockCircleOutlined />} /><Text className="metric-note">{count("pending") ? "منتظر تصمیم کارشناس مرکز" : "موردی در صف نیست"}</Text></Card></Col>
        <Col xs={24} sm={12} xl={6}><Card className="metric-card" loading={loading}><Statistic formatter={faNum} title="پذیرفته‌شده" value={count("accepted")} prefix={<CheckCircleOutlined />} /></Card></Col>
        <Col xs={24} sm={12} xl={6}><Card className="metric-card" loading={loading}><Statistic formatter={faNum} title="برگشت‌خورده" value={count("returned")} prefix={<RollbackOutlined />} /><Text className="metric-note">{count("returned") ? "نیازمند اصلاح و ارسال دوباره" : "موردی برگشت نخورده است"}</Text></Card></Col>
      </Row>
      {ds !== "a" && <Row gutter={[16, 16]}>
        {ds === "b" && <Col xs={24} xl={14}><ProcessRoadmap title="نقشهٔ راه سازمان شما" stages={[
          { label: "تدوین اظهارنامه", count: declarations, hint: "اظهارنامه" }, { label: "ارزیابی", count: projects, hint: "پروژه" },
          { label: "ارسال به مرکز", count: rows.length, hint: "سند" }, { label: "پذیرش مرکز", count: count("accepted"), done: true, hint: "سند" }]} /></Col>}
        <Col xs={24} xl={ds === "b" ? 10 : 8}><StatusDonut title="وضعیت اسناد ارسالی" caption="پذیرفته‌شده" parts={[
          { label: "پذیرفته‌شده", value: count("accepted"), color: "#2fa36b" }, { label: "در انتظار", value: count("pending"), color: "#d9902b" }, { label: "برگشت‌خورده", value: count("returned"), color: "#d6453d" }]} /></Col>
        {ds === "c" && <Col xs={24} xl={16}><QuickActions title="دسترسی سریع" items={[
        { label: "مسیر تعالی", to: "/portal/path", icon: <CompassOutlined /> }, { label: "اظهارنامه‌ها", to: "/portal/legacy/decl", icon: <EditOutlined /> },
        { label: "ارسال به مرکز", to: "/portal/submit", icon: <SendOutlined /> }, { label: "ارزیابی", to: "/portal/legacy/eval", icon: <CheckCircleOutlined /> }]} /></Col>}
      </Row>}
      {ds === "b" && <QuickActions title="دسترسی سریع" items={[
        { label: "مسیر تعالی", to: "/portal/path", icon: <CompassOutlined /> }, { label: "اظهارنامه‌ها", to: "/portal/legacy/decl", icon: <EditOutlined /> },
        { label: "ارسال به مرکز", to: "/portal/submit", icon: <SendOutlined /> }, { label: "ارزیابی", to: "/portal/legacy/eval", icon: <CheckCircleOutlined /> }]} />}
      <Row gutter={[16, 16]}>
        <Col xs={24} xl={16}>
          <Card title="اسناد ارسال‌شده به مرکز تعالی سازمانی" className="content-card" extra={<Text type="secondary">{faNum(rows.length)} سند</Text>}>
            <div className="table-scroll-region" role="region" aria-label="جدول اسناد ارسال‌شده" tabIndex={0}>
              <Table<SubmissionRow> rowKey="id" size="middle" loading={loading} dataSource={rows} pagination={{ pageSize: 8, hideOnSinglePage: true }} scroll={{ x: 700 }}
                locale={{ emptyText: "هنوز سندی به مرکز ارسال نشده است." }} columns={[
                  { title: "عنوان", dataIndex: "title" },
                  { title: "نوع", dataIndex: "kind", render: (v: string) => KIND[v] ?? v },
                  { title: "پروژه", dataIndex: "projectTitle" },
                  { title: "وضعیت", dataIndex: "status", render: (v: string) => <Tag color={STATUS[v]?.color}>{STATUS[v]?.text ?? v}</Tag> },
                  { title: "توضیح مرکز", dataIndex: "reviewNote" },
                ]} />
            </div>
          </Card>
        </Col>
        <Col xs={24} xl={8}>
          <Card title="کارهای من" className="content-card">
            <div className="activity-list">
              <div className="activity-item"><div className="activity-icon"><FileTextOutlined /></div><div><Text strong>اظهارنامه‌های تعریف‌شده</Text><div><Text type="secondary">{faNum(declarations)} مورد</Text></div></div></div>
              <div className="activity-item"><div className="activity-icon"><FileTextOutlined /></div><div><Text strong>پروژه‌های ارزیابی</Text><div><Text type="secondary">{faNum(projects)} مورد</Text></div></div></div>
              <div className="activity-item"><div className="activity-icon"><CheckCircleOutlined /></div><div><Text strong>وظایف محول‌شده به شما</Text><div><Text type="secondary">{faNum(mine)} مورد</Text></div></div></div>
            </div>
          </Card>
        </Col>
      </Row>
      <Card className="welcome-strip" bordered={false}><div><Text strong>گام بعدی در مسیر تعالی</Text><div><Text type="secondary">اظهارنامه و ارزیابی را تکمیل کنید و سند نهایی را از بخش «ارسال به مرکز تعالی» برای مرکز بفرستید.</Text></div></div></Card>
    </div>
  );
}
