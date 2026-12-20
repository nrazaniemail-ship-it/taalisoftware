import { Button, Space, Typography } from "antd";
import { BankOutlined, ClusterOutlined } from "@ant-design/icons";
import { useNavigate } from "react-router";
import { useAuth, type PortalKey } from "../auth/AuthProvider";
import { PORTALS } from "./portals";

const { Title, Text } = Typography;

/** Portal chooser: logo, title, then one button per portal. Clicking enters the workspace directly. */
export default function PortalSelectPage() {
  const navigate = useNavigate();
  const { selectPortal } = useAuth();
  const enter = (key: PortalKey) => {
    selectPortal(key);
    navigate(PORTALS[key].home, { replace: true });
  };
  return (
    <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 24, background: "#f5f7fb" }}>
      <Space direction="vertical" size={16} style={{ width: "min(100%, 420px)", textAlign: "center" }}>
        <img src={`${import.meta.env.BASE_URL}nejat-logo.svg`} alt="لوگوی نجات" width={96} height={96} style={{ margin: "0 auto", display: "block", objectFit: "contain" }} />
        <div>
          <Title level={3} style={{ margin: 0 }}>نرم افزار جامع ارزیابی تعالی</Title>
          <Text strong style={{ fontSize: 18 }}>(نجات)</Text>
        </div>
        <Button type="primary" size="large" block icon={<BankOutlined />} style={{ height: 56, fontSize: 17 }} onClick={() => enter("center")}>
          {PORTALS.center.title}
        </Button>
        <Button size="large" block icon={<ClusterOutlined />} style={{ height: 56, fontSize: 17 }} onClick={() => enter("organization")}>
          {PORTALS.organization.title}
        </Button>
      </Space>
    </main>
  );
}
