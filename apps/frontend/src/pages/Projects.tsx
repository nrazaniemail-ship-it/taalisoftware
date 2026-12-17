import { Button, Card, Col, Progress, Row, Tag, Typography } from "antd";
import { ArrowLeftOutlined, PlusOutlined, RocketOutlined } from "@ant-design/icons";
import { useNavigate } from "react-router";
import { projects } from "../data/mock";
import DataState from "../components/common/DataState";

const { Title, Text } = Typography;

export default function Projects() {
  const navigate = useNavigate();
  return <div className="page-stack">
    <div className="page-heading"><div><Title level={2}>پروژه‌های ارزیابی تعالی</Title><Text type="secondary">پرونده اصلی هر سازمان و پیگیری یکپارچه مراحل ارزیابی</Text></div><Tag color="blue">داده‌های نمونه</Tag></div>
    <Card className="launcher-banner" bordered={false}>
      <div className="launcher-symbol"><RocketOutlined /></div>
      <div className="launcher-copy"><Title level={4}>پرونده اصلی ارزیابی تعالی</Title><Text>تدوین اظهارنامه و اجرای ارزیابی در فضاهای کاری تخصصی همین پرونده انجام می‌شود؛ خروجی تأییدشده به مرحله متناظر متصل خواهد شد.</Text></div>
      <Button type="primary" icon={<PlusOutlined />} disabled>ایجاد پروژه جدید</Button>
    </Card>
    <div className="section-heading"><Title level={4}>پروژه‌های در دسترس</Title><Text type="secondary">{projects.length} پروژه نمونه</Text></div>
    <DataState status={projects.length ? "success" : "empty"} emptyDescription="پروژه‌ای برای نمایش وجود ندارد.">
      <Row gutter={[16, 16]}>
        {projects.map(project => <Col xs={24} md={12} xl={6} key={project.id}>
          <Card className="project-card" hoverable>
            <div className="project-card-top"><Tag color="geekblue">{project.model}</Tag><Text type="secondary">{project.id}</Text></div>
            <Title level={5}>{project.name}</Title><Text type="secondary">{project.organization}</Text>
            <div className="project-progress-label"><Text type="secondary">پیشرفت گردش کار اصلی</Text><Text strong>{project.progress}٪</Text></div>
            <div role="progressbar" aria-label={`پیشرفت پروژه ${project.name}`} aria-valuenow={project.progress} aria-valuemin={0} aria-valuemax={100}><Progress percent={project.progress} showInfo={false} aria-hidden="true" /></div>
            <div className="project-card-bottom"><Tag color={project.status === "در حال اجرا" ? "processing" : project.status === "در انتظار ارزیابی" ? "success" : "default"}>{project.status}</Tag><Button type="link" aria-label={`مشاهده پرونده ${project.name}`} onClick={() => navigate(`/projects/${project.id}`)}>مشاهده پرونده <ArrowLeftOutlined /></Button></div>
          </Card>
        </Col>)}
      </Row>
    </DataState>
    <Text type="secondary">این پیش‌نمایش از داده‌های نمونه استفاده می‌کند. ایجاد پرونده و ثبت عملیات واقعی پس از اتصال API فعال خواهد شد.</Text>
  </div>;
}
