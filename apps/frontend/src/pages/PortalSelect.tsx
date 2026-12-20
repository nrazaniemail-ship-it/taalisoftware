import { Button, Space, Typography } from "antd";
import { BankOutlined, ClusterOutlined } from "@ant-design/icons";
import { useNavigate } from "react-router";
import { useAuth } from "../auth/AuthProvider";
import { PORTALS } from "./portals";

const { Title, Text } = Typography;

export default function PortalSelectPage() {
  const navigate = useNavigate();
  const { previewMode, selectPortal } = useAuth();
  const items = [
    { key: "center" as const, icon: <BankOutlined /> },
    { key: "organization" as const, icon: <ClusterOutlined /> },
  ];

  const enter = (key: "center" | "organization") => {
    if (previewMode) {
      selectPortal(key);
      navigate(PORTALS[key].home, { replace: true });
    } else {
      navigate(`/login/${key}`);
    }
  };

  return (
    <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 24, background: "linear-gradient(145deg, #f5f7fb 0%, #eaf0f8 100%)" }}>
      <Space direction="vertical" size={18} style={{ width: "min(100%, 520px)", textAlign: "center" }}>
        <img src={`${import.meta.env.BASE_URL}nejat-logo.svg`} alt="لوگوی نجات" width={88} height={88} style={{ margin: "0 auto 4px", display: "block" }} />
        <Title level={3} style={{ margin: 0 }}>نرم‌افزار جامع ارزیابی تعالی</Title>
        <Title level={4} style={{ margin: 0, color: "#52647a" }}>(نجات)</Title>
        <Text type="secondary">درگاه مورد نظر خود را انتخاب کنید.</Text>
        <Space direction="vertical" size={14} style={{ width: "100%" }}>
          {items.map(({ key, icon }) => (
            <Button
              key={key}
              block
              size="large"
              icon={icon}
              onClick={() => enter(key)}
              style={{ minHeight: 66, borderRadius: 14, fontSize: 18, fontWeight: 600, whiteSpace: "normal" }}
            >
              {PORTALS[key].title}
            </Button>
          ))}
        </Space>
        {previewMode && <Text type="secondary" style={{ fontSize: 12 }}>حالت پیش‌نمایش مستقل · داده‌های این محیط آزمایشی هستند.</Text>}
      </Space>
    </main>
  );
}
