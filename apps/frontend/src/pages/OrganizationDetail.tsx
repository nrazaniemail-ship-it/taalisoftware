import { useEffect, useState } from "react";
import { Alert, Button, Card, Descriptions, Empty, Space, Spin, Tag, Typography } from "antd";
import { ArrowRightOutlined, BankOutlined } from "@ant-design/icons";
import { useNavigate, useParams } from "react-router";
import { useAuth } from "../auth/AuthProvider";
import { organizationsService } from "../modules/organizations";
import { SIZE_LABELS, type CenterOrganization } from "./Organizations";
import ActiveStatusTag from "../design-system/ActiveStatusTag";
import { projectsService } from "../modules/projects";

const { Title, Text } = Typography;
interface OrgProject { id: string; code: string; title: string; status: string; organizationId: string; modelTitle: string }

export default function OrganizationDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { accessToken } = useAuth();
  const [organization, setOrganization] = useState<CenterOrganization | null | undefined>(undefined);
  const [projects, setProjects] = useState<OrgProject[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    Promise.all([
      organizationsService.list(accessToken),
      projectsService.list<OrgProject>(accessToken),
    ]).then(([orgs, all]) => {
      if (!active) return;
      setOrganization(orgs.find(item => item.id === id) ?? null);
      setProjects(all.filter(project => project.organizationId === id && project.status !== "cancelled"));
    }).catch((reason: unknown) => {
      if (active) { setOrganization(null); setError(reason instanceof Error ? reason.message : "بارگذاری انجام نشد."); }
    });
    return () => { active = false; };
  }, [accessToken, id]);

  if (organization === undefined) return <div className="data-state" role="status"><Spin /></div>;

  if (!organization) {
    return (
      <div className="page-stack">
        <div className="page-heading"><Title level={2}>سازمان پیدا نشد</Title></div>
        <Card className="content-card">
          {error && <Alert type="error" showIcon message={error} style={{ marginBottom: 12 }} />}
          <Empty description="سازمانی با این شناسه وجود ندارد." />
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
          <Space align="center"><BankOutlined /><Title level={2}>{organization.displayName}</Title></Space>
          <Text type="secondary">جزئیات سازمان و پروژه‌های مرتبط</Text>
        </div>
      </div>
      <Card className="content-card" title="اطلاعات سازمان">
        <Descriptions bordered column={{ xs: 1, sm: 1, md: 1, lg: 2 }}>
          <Descriptions.Item label="شناسه">{organization.code}</Descriptions.Item>
          <Descriptions.Item label="وضعیت"><ActiveStatusTag status={organization.status} /></Descriptions.Item>
          <Descriptions.Item label="نام حقوقی">{organization.legalName}</Descriptions.Item>
          <Descriptions.Item label="صنعت">{organization.industry || "—"}</Descriptions.Item>
          <Descriptions.Item label="اندازه سازمان">{(organization.sizeCategory && SIZE_LABELS[organization.sizeCategory]) || "—"}</Descriptions.Item>
          <Descriptions.Item label="تعداد پروژه‌ها">{projects.length}</Descriptions.Item>
        </Descriptions>
      </Card>
      <div className="section-heading"><Title level={4}>پروژه‌های مرتبط</Title><Text type="secondary">{projects.length} پروژه</Text></div>
      {projects.length ? (
        <div className="page-stack">
          {projects.map(project => (
            <Card key={project.id} className={`content-card project-card tone-${project.status === "completed" ? "green" : project.status === "draft" ? "yellow" : "blue"}`} hoverable onClick={() => navigate(`/projects/${project.id}`)}>
              <div className="card-band"><div className="card-band-title"><Title level={5} style={{ margin: 0 }}>{project.title}</Title></div></div>
              <div className="card-main"><div className="project-card-top"><Tag color="geekblue">{project.modelTitle}</Tag><Text type="secondary">{project.code}</Text></div></div>
            </Card>
          ))}
        </div>
      ) : (
        <Card className="content-card"><Empty description="هنوز پروژه‌ای برای این سازمان تعریف نشده است." /></Card>
      )}
      <div><Button icon={<ArrowRightOutlined />} onClick={() => navigate("/organizations")}>بازگشت به فهرست سازمان‌ها</Button></div>
    </div>
  );
}
