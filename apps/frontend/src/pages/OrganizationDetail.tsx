import { Button, Card, Descriptions, Empty, Progress, Space, Tag, Typography } from "antd";
import { ArrowRightOutlined, BankOutlined } from "@ant-design/icons";
import { useNavigate, useParams } from "react-router";
import { organizations, projects } from "../data/mock";

const { Title, Text } = Typography;

export default function OrganizationDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const organization = organizations.find(item => item.id === id);
  const relatedProjects = projects.filter(project => project.organization === organization?.name);

  if (!organization) {
    return (
      <div className="page-stack">
        <div className="page-heading"><Title level={2}>سازمان پیدا نشد</Title></div>
        <Card className="content-card">
          <Empty description="سازمانی با این شناسه در داده‌های نمونه وجود ندارد." />
          <div style={{ display: "flex", justifyContent: "center" }}>
            <Button onClick={() => navigate("/organizations")}>بازگشت به فهرست سازمان‌ها</Button>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="page-stack">
      <div className="page-heading">
        <div>
          <Space align="center">
            <BankOutlined />
            <Title level={2}>{organization.name}</Title>
          </Space>
          <Text type="secondary">جزئیات سازمان و پروژه‌های مرتبط</Text>
        </div>
        <Tag color="blue">داده‌های نمونه</Tag>
      </div>

      <Card className="content-card" title="اطلاعات سازمان">
        <Descriptions bordered column={{ xs: 1, sm: 2, md: 2 }}>
          <Descriptions.Item label="شناسه">{organization.id}</Descriptions.Item>
          <Descriptions.Item label="وضعیت">
            <Tag color={organization.status === "فعال" ? "success" : "default"}>{organization.status}</Tag>
          </Descriptions.Item>
          <Descriptions.Item label="حوزه فعالیت">{organization.industry}</Descriptions.Item>
          <Descriptions.Item label="اندازه سازمان">{organization.size}</Descriptions.Item>
          <Descriptions.Item label="پروژه‌های فعال">{organization.activeProjects}</Descriptions.Item>
        </Descriptions>
      </Card>

      <div className="section-heading">
        <Title level={4}>پروژه‌های مرتبط</Title>
        <Text type="secondary">{relatedProjects.length} پروژه نمونه</Text>
      </div>

      {relatedProjects.length ? (
        <div className="page-stack">
          {relatedProjects.map(project => (
            <Card key={project.id} className="content-card">
              <div className="project-card-top">
                <Tag color="geekblue">{project.model}</Tag>
                <Text type="secondary">{project.id}</Text>
              </div>
              <Title level={5}>{project.name}</Title>
              <div className="project-progress-label">
                <Text type="secondary">پیشرفت پروژه</Text>
                <Text strong>{project.progress}٪</Text>
              </div>
              <Progress percent={project.progress} showInfo={false} />
              <Space wrap>
                <Tag color={project.status === "در حال اجرا" ? "processing" : project.status === "در انتظار ارزیابی" ? "success" : "default"}>
                  {project.status}
                </Tag>
                <Text type="secondary">آخرین به‌روزرسانی: {project.updatedAt}</Text>
              </Space>
            </Card>
          ))}
        </div>
      ) : (
        <Card className="content-card">
          <Empty description="هنوز پروژه‌ای برای این سازمان در داده‌های نمونه ثبت نشده است." />
        </Card>
      )}

      <div>
        <Button icon={<ArrowRightOutlined />} onClick={() => navigate("/organizations")}>
          بازگشت به فهرست سازمان‌ها
        </Button>
      </div>
      <Text type="secondary">این صفحه در نسخه پیش‌نمایش از داده‌های نمونه استفاده می‌کند و هنوز به Backend متصل نیست.</Text>
    </div>
  );
}
