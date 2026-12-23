import { Button, Space, Typography } from "antd";
import { BankOutlined, ClusterOutlined } from "@ant-design/icons";
import { useNavigate } from "react-router";
import { useAuth, type PortalKey } from "../auth/AuthProvider";
import { PORTALS } from "./portals";

const { Title, Text } = Typography;

/** Islamic-style geometric lattice (eight-point stars joined by diamonds), drawn as an SVG pattern; colours follow the app palette. */
function GeometricBackdrop() {
  const star = "M30 6l6.5 13.5L51 15l-4.5 14.5L60 36l-13.5 6.5L51 57l-14.5-4.5L30 66l-6.5-13.5L9 57l4.5-14.5L0 36l13.5-6.5L9 15l14.5 4.5z";
  return (
    <svg className="portal-backdrop" aria-hidden="true" focusable="false" width="100%" height="100%" preserveAspectRatio="xMidYMid slice">
      <defs>
        <pattern id="geo" width="60" height="60" patternUnits="userSpaceOnUse">
          <path d={star} transform="translate(0 -6) scale(1)" fill="none" stroke="currentColor" strokeWidth="1" strokeLinejoin="round" />
          <circle cx="30" cy="30" r="5" fill="none" stroke="currentColor" strokeWidth="1" />
          <path d="M0 0l8 8M60 0l-8 8M0 60l8-8M60 60l-8-8" stroke="currentColor" strokeWidth="1" />
        </pattern>
        <radialGradient id="geoFade" cx="50%" cy="45%" r="70%">
          <stop offset="0" stopColor="#fff" stopOpacity="0" />
          <stop offset="1" stopColor="#fff" stopOpacity="1" />
        </radialGradient>
        <mask id="geoMask"><rect width="100%" height="100%" fill="url(#geoFade)" /></mask>
      </defs>
      <rect width="100%" height="100%" fill="url(#geo)" mask="url(#geoMask)" />
    </svg>
  );
}

/** Portal chooser: logo, title, then one button per portal. Clicking enters the workspace directly. */
export default function PortalSelectPage() {
  const navigate = useNavigate();
  const { selectPortal } = useAuth();
  const enter = (key: PortalKey) => {
    selectPortal(key);
    navigate(PORTALS[key].home, { replace: true });
  };
  return (
    <main className="portal-select" style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 24, position: "relative", overflow: "hidden" }}>
      <GeometricBackdrop />
      <Space direction="vertical" size={16} style={{ width: "min(100%, 420px)", textAlign: "center", position: "relative", zIndex: 1 }}>
        <img src={`${import.meta.env.BASE_URL}nejat-logo.png`} alt="لوگوی نجات" width={96} height={96} style={{ margin: "0 auto", display: "block", objectFit: "contain" }} />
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
