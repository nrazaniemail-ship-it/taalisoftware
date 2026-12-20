import OpenModeBanner from "../components/OpenModeBanner";
import { useState } from "react";
import { Alert, Avatar, Breadcrumb, Button, Card, Grid, Layout, Menu, Select, Space, Spin, Typography } from "antd";
import { AppstoreOutlined, AuditOutlined, BarChartOutlined, ExportOutlined, ReadOutlined, SearchOutlined, ToolOutlined, FileTextOutlined, FundProjectionScreenOutlined, HomeOutlined, LogoutOutlined, MenuFoldOutlined, MenuUnfoldOutlined, RocketOutlined, SendOutlined, SettingOutlined, UserOutlined } from "@ant-design/icons";
import { Outlet, useLocation, useNavigate } from "react-router";
import { useAuth } from "../auth/AuthProvider";
import { OrgProvider, useOrg } from "./OrgContext";

const { Header, Sider, Content, Footer } = Layout;
const { Title, Text } = Typography;

const items = [
  { key: "/portal", icon: <HomeOutlined />, label: "صفحه اصلی" },
  { key: "/portal/legacy/decl", icon: <FileTextOutlined />, label: "اظهارنامه" },
  { key: "/portal/legacy/eval", icon: <AuditOutlined />, label: "ارزیابی" },
  { key: "/portal/legacy/impl", icon: <ToolOutlined />, label: "پروژه‌های بهبود" },
  { key: "/portal/legacy/ana", icon: <SearchOutlined />, label: "تحلیل" },
  { key: "/portal/legacy/home", icon: <BarChartOutlined />, label: "سر ارزیاب" },
  { key: "/portal/legacy/evz", icon: <FundProjectionScreenOutlined />, label: "ارزشیابی" },
  { key: "/portal/legacy/book", icon: <ReadOutlined />, label: "کتابخانه" },
  { key: "/portal/legacy/out", icon: <ExportOutlined />, label: "خروجی" },
  { key: "/portal/submit", icon: <SendOutlined />, label: "ارسال به مرکز تعالی" },
  { key: "/portal/settings", icon: <SettingOutlined />, label: "تنظیمات و کاربران" },
];

function Shell() {
  const { profile, logout } = useAuth();
  const { orgs, org, orgId, selectOrg, error } = useOrg();
  const navigate = useNavigate();
  const location = useLocation();
  const [collapsed, setCollapsed] = useState(false);
  const screens = Grid.useBreakpoint();
  const isMobile = !screens.md;

  const onMenu = ({ key }: { key: string }) => navigate(key);

  if (orgs === null) return <div style={{ minHeight: "60vh", display: "grid", placeItems: "center" }}><Spin size="large" /></div>;

  // The user must pick the organization first (list comes from the Center's registry).
  if (!orgId) {
    return (
      <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 24, background: "#f5f7fb" }}>
        <Card style={{ width: "min(100%, 460px)", borderRadius: 16 }}>
          <Title level={4}>انتخاب سازمان</Title>
          {error && <Alert type="error" showIcon message={error} style={{ marginBottom: 12 }} />}
          {orgs.length === 0 && !error
            ? <Alert type="warning" showIcon message="سازمانی به حساب شما متصل نشده است. با مرکز تعالی سازمانی تماس بگیرید." />
            : <Select
                size="large" style={{ width: "100%" }} placeholder="نام سازمان خود را انتخاب کنید"
                aria-label="انتخاب سازمان"
                options={orgs.map((o) => ({ value: o.id, label: o.displayName ?? o.legalName }))}
                onChange={(id: string) => selectOrg(id)}
              />}
          <Button style={{ marginTop: 16 }} icon={<LogoutOutlined />} onClick={() => void logout().then(() => navigate("/portals", { replace: true }))}>خروج</Button>
        </Card>
      </main>
    );
  }

  const selected = items.find((i) => i.key === location.pathname)?.key ?? "/portal";
  const pageName = items.find((i) => i.key === selected)?.label ?? "صفحه";
  const crumbs = [
    { title: <Space size={4}><AppstoreOutlined /> درگاه تعالی سازمان‌ها</Space> },
    { title: pageName },
  ];
  const doLogout = () => void logout().then(() => navigate("/portals", { replace: true }));
  const orgOptions = (orgs ?? []).map((o) => ({ value: o.id, label: o.displayName ?? o.legalName }));

  return (
    <>
      <a className="skip-link" href="#main-content">رفتن به محتوای اصلی</a>
      <Layout className="shell" hasSider={!isMobile}>
        {!isMobile && <Sider id="primary-navigation" className="app-sider" width={248} collapsedWidth={76} collapsed={collapsed} theme="light" trigger={null}>
          <div className="sider-brand" role="img" aria-label="نجات، درگاه تعالی سازمان‌ها">
            <img className="brand-logo" src={`${import.meta.env.BASE_URL}nejat-logo.svg`} alt="نشان نجات" />
            {!collapsed && <div><strong>نجات</strong><Text type="secondary">درگاه تعالی سازمان‌ها</Text></div>}
          </div>
          <div className="sider-section-label">{!collapsed ? "فضای کاری" : " "}</div>
          <nav aria-label="ناوبری اصلی"><Menu mode="inline" selectedKeys={[selected]} items={items} onClick={onMenu} className="side-menu" aria-label="صفحات درگاه سازمان" /></nav>
          {!collapsed && <div className="sider-bottom"><div className="sider-help-icon"><RocketOutlined /></div><strong>مسیر تعالی شما</strong><Text type="secondary">گام‌به‌گام تا بهبود عملکرد سازمان</Text></div>}
        </Sider>}
        <Layout className="main-layout">
          <Header className="top-header">
            <Space size={12}>
              {!isMobile && <Button type="text" aria-label={collapsed ? "باز کردن منو" : "جمع کردن منو"} aria-expanded={!collapsed} aria-controls="primary-navigation" icon={collapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />} onClick={() => setCollapsed(!collapsed)} />}
              {isMobile && <img className="brand-logo small" src={`${import.meta.env.BASE_URL}nejat-logo.svg`} alt="نشان نجات" />}
              <div className="header-title"><Text strong>{org?.displayName ?? org?.legalName}</Text><Text type="secondary" className="header-subtitle">درگاه تعالی سازمان‌ها{org?.code ? ` · ${org.code}` : ""}</Text></div>
            </Space>
            <Space size={12}>
              {orgOptions.length > 1 && <Select style={{ minWidth: 200 }} value={orgId} options={orgOptions} aria-label="سازمان فعال" onChange={(id: string) => selectOrg(id)} />}
              <div className="user-chip"><span role="img" aria-label="حساب کاربری"><Avatar icon={<UserOutlined />} /></span><div className="user-meta"><Text strong>{profile?.fullName ?? "کاربر"}</Text><Text type="secondary">{profile?.email ?? ""}</Text></div></div>
              <Button type="text" icon={<LogoutOutlined />} onClick={doLogout} aria-label="خروج از نرم‌افزار">خروج</Button>
            </Space>
          </Header>
          {isMobile && <nav aria-label="ناوبری اصلی موبایل"><Menu mode="horizontal" selectedKeys={[selected]} items={items} onClick={onMenu} className="mobile-menu" /></nav>}
          <Content id="main-content" role="main" tabIndex={-1} className="page-content"><OpenModeBanner /><Breadcrumb items={crumbs} className="page-breadcrumb" /><Outlet /></Content>
          <Footer className="app-footer"><span>نجات © ۱۴۰۵ — درگاه تعالی سازمان‌ها</span><span>ارتباط با مرکز تعالی سازمانی از بخش «ارسال به مرکز» انجام می‌شود.</span></Footer>
        </Layout>
      </Layout>
    </>
  );
}

export default function OrgPortalLayout() {
  return <OrgProvider><Shell /></OrgProvider>;
}
