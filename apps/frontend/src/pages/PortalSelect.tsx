import { Card, Space, Typography } from "antd";
import { BankOutlined, ClusterOutlined } from "@ant-design/icons";
import { useNavigate } from "react-router";
import { PORTALS } from "./portals";

const { Title, Text } = Typography;

export default function PortalSelectPage() {
  const navigate = useNavigate();
  const items = [
    { key: "center" as const, icon: <BankOutlined style={{ fontSize: 40 }} /> },
    { key: "organization" as const, icon: <ClusterOutlined style={{ fontSize: 40 }} /> },
  ];
  return (
    <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 24, background: "#f5f7fb" }}>
      <Space direction="vertical" size={24} style={{ width: "min(100%, 760px)", textAlign: "center" }}>
        <img src={`${import.meta.env.BASE_URL}nejat-logo.svg`} alt="لوگوی نجات" width={76} height={76} style={{ margin: "0 auto", display: "block" }} />
        <Title level={3} style={{ margin: 0 }}>نجات | نرم افزار جامع ارزیابی تعالی</Title>
        <Text type="secondary">درگاه مورد نظر خود را انتخاب کنید.</Text>
        <div style={{ display: "grid", gap: 16, gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))" }}>
          {items.map(({ key, icon }) => (
            <Card
              key={key}
              hoverable
              role="button"
              tabIndex={0}
              aria-label={`ورود به ${PORTALS[key].title}`}
              onClick={() => navigate(`/login/${key}`)}
              onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") navigate(`/login/${key}`); }}
              style={{ borderRadius: 16 }}
            >
              <Space direction="vertical" size={12}>
                {icon}
                <Title level={4} style={{ margin: 0 }}>{PORTALS[key].title}</Title>
                <Text type="secondary">{PORTALS[key].description}</Text>
              </Space>
            </Card>
          ))}
        </div>
      </Space>
    </main>
  );
}
