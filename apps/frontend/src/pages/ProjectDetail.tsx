import { useMemo, useState } from "react";
import { Alert, Button, Card, Col, Descriptions, Divider, Empty, Progress, Row, Space, Tag, Timeline, Typography, message } from "antd";
import { ArrowRightOutlined, CheckCircleOutlined, ClockCircleOutlined, FileTextOutlined, SafetyCertificateOutlined, SendOutlined, UndoOutlined } from "@ant-design/icons";
import { useNavigate, useParams } from "react-router";
import { organizations, projects } from "../data/mock";

const { Title, Text } = Typography;
type HandoffState = "pending" | "delivered" | "returned";
const stages = [
  "دریافت اظهارنامه", "ارزیابی و مطالعه انفرادی", "ارزیابی تیمی", "بازدید از محل",
  "اجماع نهایی و پیشنهاد سطح", "بررسی در کمیته علمی", "بررسی در کمیته داوری", "تعیین نتیجه نهایی ارزیابی",
];
const initialStageStatus = ["در انتظار دریافت", "آماده شروع", "آماده شروع", "آماده شروع", "آماده شروع", "آماده شروع", "آماده شروع", "آماده شروع"];

export default function ProjectDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const project = projects.find(item => item.id === id);
  const organization = organizations.find(item => item.name === project?.organization);
  const [statementState, setStatementState] = useState<HandoffState>("pending");
  const [assessmentState, setAssessmentState] = useState<HandoffState>("pending");
  const [notice, setNotice] = useState("این صفحه پیش‌نمایش تعاملی است؛ تأییدها فقط در همین صفحه شبیه‌سازی می‌شوند و در پایگاه داده ثبت نمی‌شوند.");
  const [messageApi, contextHolder] = message.useMessage();
  const stageStatuses = useMemo(() => {
    const values = [...initialStageStatus];
    values[0] = statementState === "delivered" ? "اظهارنامه دریافت شد" : statementState === "returned" ? "در انتظار اصلاح اظهارنامه" : "در انتظار دریافت";
    values[1] = assessmentState === "delivered" ? "گزارش ارزیابی دریافت شد" : assessmentState === "returned" ? "در انتظار اصلاح گزارش" : "در انتظار خروجی ارزیابی";
    return values;
  }, [statementState, assessmentState]);

  if (!project) return <div className="page-stack"><Title level={2}>پرونده پیدا نشد</Title><Card><Empty description="پروژه‌ای با این شناسه در داده‌های نمونه وجود ندارد." /><Button onClick={() => navigate("/projects")}>بازگشت به پروژه‌ها</Button></Card></div>;

  const approve = (kind: "statement" | "assessment") => {
    if (kind === "statement") setStatementState("delivered");
    else setAssessmentState("delivered");
    setNotice("در پیش‌نمایش، تأیید و تحویل نمایشی انجام شد. عملیات واقعی پس از اتصال API فعال می‌شود.");
    messageApi.success("وضعیت نمایشی خروجی به «تحویل‌شده» تغییر کرد.");
  };
  const returnForCorrection = (kind: "statement" | "assessment") => {
    if (kind === "statement") setStatementState("returned");
    else setAssessmentState("returned");
    setNotice("در پیش‌نمایش، خروجی برای اصلاح برگشت داده شد. نسخه قبلی در مدل نهایی حفظ خواهد شد.");
    messageApi.info("وضعیت نمایشی خروجی به «برگشت برای اصلاح» تغییر کرد.");
  };

  const outputCard = (kind: "statement" | "assessment") => {
    const isStatement = kind === "statement";
    const state = isStatement ? statementState : assessmentState;
    const label = isStatement ? "اظهارنامه تعالی" : "گزارش ارزیابی تعالی";
    const destination = isStatement ? "مرحله ۱: دریافت اظهارنامه" : "مرحله ۲: ارزیابی و مطالعه انفرادی";
    const version = isStatement ? "نسخه ۳" : "نسخه ۲";
    return <Card className="content-card handoff-card" title={<Space><FileTextOutlined />{label}</Space>} extra={<Tag color={state === "delivered" ? "success" : state === "returned" ? "warning" : "processing"}>{state === "delivered" ? "تحویل‌شده" : state === "returned" ? "برگشت برای اصلاح" : "در انتظار تأیید سازمان"}</Tag>}>
      <Descriptions size="small" column={1}>
        <Descriptions.Item label="نسخه خروجی">{version}</Descriptions.Item>
        <Descriptions.Item label="پیشرفت فضای کاری"><Progress percent={100} size="small" /></Descriptions.Item>
        <Descriptions.Item label="مرحله مقصد">{destination}</Descriptions.Item>
        <Descriptions.Item label="تأییدکننده">کارشناس مجاز سازمان</Descriptions.Item>
      </Descriptions>
      {state === "delivered" && <Alert type="success" showIcon message="خروجی به پرونده اصلی متصل شد (نمایشی)." description="نسخه تحویل‌شده حفظ می‌شود و در صورت اصلاح، نسخه جدید جایگزین خواهد شد." />}
      {state === "returned" && <Alert type="warning" showIcon message="خروجی برای اصلاح برگشت داده شد." description="در فرآیند واقعی، علت برگشت ثبت و نسخه اصلاحی جدید ایجاد می‌شود." />}
      {state === "pending" && <Alert type="info" showIcon message="تکمیل ۱۰۰٪ به‌تنهایی باعث تحویل نمی‌شود." description="ابتدا کارشناس سازمان باید نسخه مشخص را بررسی و تأیید کند." />}
      <Space wrap className="handoff-actions">
        <Button type="primary" icon={<CheckCircleOutlined />} disabled={state === "delivered"} onClick={() => approve(kind)}>تأیید و تحویل نمایشی</Button>
        <Button icon={<UndoOutlined />} disabled={state === "returned"} onClick={() => returnForCorrection(kind)}>برگشت برای اصلاح</Button>
      </Space>
    </Card>;
  };

  return <div className="page-stack">
    {contextHolder}
    <div className="page-heading"><div><Title level={2}>{project.name}</Title><Text type="secondary">پرونده اصلی ارزیابی تعالی سازمان</Text></div><Tag color="blue">داده‌های نمونه</Tag></div>
    <Card className="content-card" title="مشخصات پرونده">
      <Descriptions bordered size="small" column={{ xs: 1, sm: 2, lg: 3 }}>
        <Descriptions.Item label="شناسه پروژه">{project.id}</Descriptions.Item>
        <Descriptions.Item label="سازمان">{project.organization}</Descriptions.Item>
        <Descriptions.Item label="دوره ارزیابی">۱۴۰۵</Descriptions.Item>
        <Descriptions.Item label="مدل مرجع نمایشی">{project.model}</Descriptions.Item>
        <Descriptions.Item label="وضعیت">{project.status}</Descriptions.Item>
        <Descriptions.Item label="آخرین به‌روزرسانی">{project.updatedAt}</Descriptions.Item>
      </Descriptions>
      {organization && <Text type="secondary" className="project-detail-note">شناسه سازمان: {organization.id} — پروژه اصلی مرجع واحد گردش کار مرکز تعالی است.</Text>}
    </Card>
    <div className="section-heading"><Title level={4}>فضاهای کاری برنامه تعالی و خروجی‌های قابل تحویل</Title><Tag color="gold">پیش‌نمایش تعاملی</Tag></div>
    <Alert type="warning" showIcon message="تأیید سازمان با تأیید فنی ارزیابی یا تصویب نتیجه نهایی مرکز متفاوت است." description="تأیید کارشناس سازمان فقط نسخه مشخص خروجی را برای اتصال به پرونده اصلی تأیید می‌کند؛ امتیازها و تصمیم نهایی در اختیار مراجع ارزیابی و مرکز تعالی باقی می‌ماند." />
    <Row gutter={[16, 16]}><Col xs={24} xl={12}>{outputCard("statement")}</Col><Col xs={24} xl={12}>{outputCard("assessment")}</Col></Row>
    <Card className="content-card" title={<Space><SafetyCertificateOutlined />گردش کار هشت‌مرحله‌ای مرکز تعالی</Space>} extra={<Tag color="processing">{project.progress}٪ پیشرفت کلی نمونه</Tag>}>
      <Progress percent={project.progress} />
      <Timeline items={stages.map((stage, index) => ({
        color: index === 0 && statementState === "delivered" || index === 1 && assessmentState === "delivered" ? "green" : "blue",
        dot: index === 0 && statementState === "delivered" || index === 1 && assessmentState === "delivered" ? <CheckCircleOutlined /> : <ClockCircleOutlined />,
        children: <div className="workflow-stage-row"><div><Text strong>{index + 1}. {stage}</Text><Text type="secondary" className="workflow-stage-status">{stageStatuses[index]}</Text></div>{index < 2 && <Tag color={stageStatuses[index].includes("دریافت شد") ? "success" : "default"}>{stageStatuses[index]}</Tag>}</div>,
      }))} />
      <Divider />
      <Text type="secondary">تحویل خروجی به مرحله مقصد، به‌تنهایی به معنی تکمیل آن مرحله یا شروع خودکار مرحله بعد نیست. شروط ورود و خروج هر مرحله مستقل بررسی می‌شود.</Text>
    </Card>
    <Alert type="info" showIcon message="وضعیت پیاده‌سازی" description={notice} />
    <Space><Button icon={<ArrowRightOutlined />} onClick={() => navigate("/projects")}>بازگشت به فهرست پروژه‌ها</Button><Button type="link" icon={<SendOutlined />} onClick={() => messageApi.info("اتصال به Backend هنوز فعال نشده است.")}>وضعیت اتصال Backend</Button></Space>
  </div>;
}
