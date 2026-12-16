import { useState } from "react";
import { Button, Card, Col, Modal, Progress, Row, Tag, Typography } from "antd";
import { ArrowLeftOutlined, PlusOutlined, RocketOutlined } from "@ant-design/icons";
import { projects } from "../data/mock";
import DataState from "../components/common/DataState";

const { Title, Text } = Typography;

export default function Projects() {
  const [selectedProject, setSelectedProject] = useState<string | null>(null);
  const selected = projects.find((project) => project.id === selectedProject);

  return (
    <div className="page-stack">
      <div className="page-heading">
        <div>
          <Title level={2}>مدیریت پروژه‌ها</Title>
          <Text type="secondary">
            انتخاب فضای کاری و پیگیری پروژه‌های تعالی سازمانی
          </Text>
        </div>
        <Tag color="blue">داده‌های نمونه</Tag>
      </div>

      <Card className="launcher-banner" bordered={false}>
        <div className="launcher-symbol">
          <RocketOutlined />
        </div>
        <div className="launcher-copy">
          <Title level={4}>به فضای پروژه‌های تعالی خوش آمدید</Title>
          <Text>
            برای ورود به فضای کاری، یکی از پروژه‌های زیر را انتخاب کنید.
          </Text>
        </div>
        <Button type="primary" icon={<PlusOutlined />} disabled>
          ایجاد پروژه جدید
        </Button>
      </Card>

      <div className="section-heading">
        <Title level={4}>پروژه‌های در دسترس</Title>
        <Text type="secondary">{projects.length} پروژه نمونه</Text>
      </div>

      <DataState
        status={projects.length ? "success" : "empty"}
        emptyDescription="پروژه‌ای برای نمایش وجود ندارد."
      >
        <Row gutter={[16, 16]}>
          {projects.map((project) => (
            <Col xs={24} md={12} xl={6} key={project.id}>
              <Card className="project-card" hoverable>
                <div className="project-card-top">
                  <Tag color="geekblue">{project.model}</Tag>
                  <Text type="secondary">{project.id}</Text>
                </div>
                <Title level={5}>{project.name}</Title>
                <Text type="secondary">{project.organization}</Text>
                <div className="project-progress-label">
                  <Text type="secondary">پیشرفت پروژه</Text>
                  <Text strong>{project.progress}٪</Text>
                </div>
                <div
                  role="progressbar"
                  aria-label={`پیشرفت پروژه ${project.name}`}
                  aria-valuenow={project.progress}
                  aria-valuemin={0}
                  aria-valuemax={100}
                >
                  <Progress percent={project.progress} showInfo={false} aria-hidden="true" />
                </div>
                <div className="project-card-bottom">
                  <Tag
                    color={
                      project.status === "در حال اجرا"
                        ? "processing"
                        : project.status === "در انتظار ارزیابی"
                          ? "success"
                          : "default"
                    }
                  >
                    {project.status}
                  </Tag>
                  <Button
                    type="link"
                    aria-label={`ورود به پروژه ${project.name}`}
                    onClick={() => setSelectedProject(project.id)}
                  >
                    ورود به پروژه <ArrowLeftOutlined />
                  </Button>
                </div>
              </Card>
            </Col>
          ))}
        </Row>
      </DataState>

      <Modal
        title="پیش‌نمایش فضای پروژه"
        open={Boolean(selected)}
        onCancel={() => setSelectedProject(null)}
        footer={
          <Button type="primary" onClick={() => setSelectedProject(null)}>
            متوجه شدم
          </Button>
        }
      >
        {selected && (
          <div className="modal-project-info">
            <Title level={5}>{selected.name}</Title>
            <Text type="secondary">{selected.organization}</Text>
            <p>
              این انتخاب در نسخه پیش‌نمایش صرفاً نمایشی است و هنوز فضای
              عملیاتی یا داده‌ای در Backend ایجاد نمی‌کند.
            </p>
          </div>
        )}
      </Modal>
    </div>
  );
}
