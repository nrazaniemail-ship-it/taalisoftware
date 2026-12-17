import { Card, Col, Progress, Row, Space, Statistic, Table, Tag, Typography } from "antd";
import { ArrowUpOutlined, BankOutlined, CheckCircleOutlined, FileTextOutlined, FolderOpenOutlined } from "@ant-design/icons";
import type { ColumnsType } from "antd/es/table";
import { projects, type Project } from "../data/mock";
const { Title, Text } = Typography;

export function ProjectProgress({ value, projectName }: { value: number; projectName: string }) {
  return (
    <div
      role="progressbar"
      aria-label={`پیشرفت پروژه ${projectName}`}
      aria-valuenow={value}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <Progress percent={value} size="small" showInfo={false} aria-hidden="true" />
    </div>
  );
}

export function ProjectMobileSummary({ progress, status }: { progress: number; status: Project["status"] }) {
  return (
    <div className="project-mobile-meta" role="group" aria-label={`پیشرفت ${progress} درصد، وضعیت ${status}`}>
      <Text type="secondary">پیشرفت: {progress}٪</Text>
      <Text type="secondary">وضعیت: {status}</Text>
    </div>
  );
}

export function ProjectProgressCell({ value, projectName }: { value: number; projectName: string }) {
  return (
    <div className="progress-cell">
      <ProjectProgress value={value} projectName={projectName} />
      <Text type="secondary">{value}٪</Text>
    </div>
  );
}

const columns: ColumnsType<Project> = [
  { title: "نام پروژه", dataIndex: "name", key: "name", width: 180, render: (value: string, record) => <Space direction="vertical" size={0}><Text strong>{value}</Text><Text type="secondary" className="table-subtext">{record.id}</Text><ProjectMobileSummary progress={record.progress} status={record.status} /></Space> },
  { title: "سازمان", dataIndex: "organization", key: "organization", width: 180, responsive: ["xl"] },
  { title: "پیشرفت", dataIndex: "progress", key: "progress", width: 130, responsive: ["md"], render: (value: number, record) => <ProjectProgressCell value={value} projectName={record.name} /> },
  { title: "وضعیت", dataIndex: "status", key: "status", width: 110, responsive: ["md"], render: (value: Project["status"]) => <Tag color={value === "در حال اجرا" ? "processing" : value === "در انتظار ارزیابی" ? "success" : "default"}>{value}</Tag> },
];
const activities = [{ title: "به‌روزرسانی اظهارنامه", detail: "شرکت توسعه فناوری نجات", time: "امروز، ۱۰:۴۵", icon: <FileTextOutlined /> }, { title: "ایجاد پروژه جدید", detail: "گروه صنعتی پارس", time: "دیروز، ۱۴:۲۰", icon: <FolderOpenOutlined /> }, { title: "تکمیل اطلاعات سازمان", detail: "سازمان مدیریت انرژی", time: "۲ روز پیش", icon: <CheckCircleOutlined /> }];
export default function Dashboard() {
  return <div className="page-stack">
    <div className="page-heading"><div><Title level={2}>داشبورد</Title><Text type="secondary">نمای کلی فعالیت‌ها و وضعیت پروژه‌های تعالی سازمانی</Text></div><Tag color="blue">داده‌های نمونه</Tag></div>
    <Row gutter={[16, 16]}>
      <Col xs={24} sm={12} xl={6}><Card className="metric-card"><Statistic title="سازمان‌های ثبت‌شده" value={12} prefix={<BankOutlined />} /><Text className="metric-note"><ArrowUpOutlined /> ۲ سازمان در این ماه</Text></Card></Col>
      <Col xs={24} sm={12} xl={6}><Card className="metric-card"><Statistic title="پروژه‌های فعال" value={8} prefix={<FolderOpenOutlined />} /><Text className="metric-note">در ۵ سازمان</Text></Card></Col>
      <Col xs={24} sm={12} xl={6}><Card className="metric-card"><Statistic title="اظهارنامه‌های تکمیل‌شده" value={5} prefix={<FileTextOutlined />} /><Text className="metric-note">از ۹ اظهارنامه</Text></Card></Col>
      <Col xs={24} sm={12} xl={6}><Card className="metric-card"><Statistic title="ارزیابی‌های خاتمه‌یافته" value={3} prefix={<CheckCircleOutlined />} /><Text className="metric-note">در دوره جاری</Text></Card></Col>
    </Row>
    <Row gutter={[16, 16]}>
      <Col xs={24} xl={16}><Card title="پروژه‌های اخیر" extra={<Text type="secondary">۴ پروژه</Text>} className="content-card"><div className="table-scroll-region" role="region" aria-label="جدول پروژه‌های اخیر" tabIndex={0}><Table rowKey="id" columns={columns} dataSource={projects} pagination={false} /></div></Card></Col>
      <Col xs={24} xl={8}><Card title="آخرین فعالیت‌ها" className="content-card"><div className="activity-list">{activities.map(item => <div className="activity-item" key={item.title}><div className="activity-icon">{item.icon}</div><div className="activity-copy"><Text strong>{item.title}</Text><Text type="secondary">{item.detail}</Text><Text type="secondary" className="table-subtext">{item.time}</Text></div></div>)}</div></Card></Col>
    </Row>
    <Card className="welcome-strip" bordered={false}><div><Text strong>گام بعدی در مسیر تعالی</Text><div><Text type="secondary">پروژه‌های خود را مدیریت کنید و پیشرفت تدوین اظهارنامه را دنبال کنید.</Text></div></div><div className="welcome-strip-icon"><ArrowUpOutlined /></div></Card>
  </div>;
}
