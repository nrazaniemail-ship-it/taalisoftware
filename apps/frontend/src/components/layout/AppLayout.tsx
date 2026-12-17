import { useMemo, useState } from "react";
import { Avatar, Breadcrumb, Button, Grid, Layout, Menu, Space, Typography } from "antd";
import { AppstoreOutlined, AuditOutlined, BankOutlined, BellOutlined, BookOutlined, FileExcelOutlined, FileSearchOutlined, FileTextOutlined, FolderOpenOutlined, FundProjectionScreenOutlined, HomeOutlined, MenuFoldOutlined, MenuUnfoldOutlined, RocketOutlined, SettingOutlined, TeamOutlined, ToolOutlined, UserOutlined } from "@ant-design/icons";
import { Outlet, useLocation, useNavigate } from "react-router";
import { organizations } from "../../data/mock";

const { Header, Sider, Content, Footer } = Layout;
const { Text } = Typography;
const legacyMenuItems = [
  { key: "legacy:decl", icon: <FileTextOutlined />, label: "اظهارنامه" },
  { key: "legacy:eval", icon: <AuditOutlined />, label: "ارزیابی" },
  { key: "legacy:impl", icon: <ToolOutlined />, label: "پروژه‌های بهبود" },
  { key: "legacy:ana", icon: <FileSearchOutlined />, label: "تحلیل" },
  { key: "legacy:home", icon: <TeamOutlined />, label: "سر ارزیاب" },
  { key: "legacy:evz", icon: <FundProjectionScreenOutlined />, label: "ارزشیابی" },
  { key: "legacy:book", icon: <BookOutlined />, label: "کتابخانه" },
  { key: "legacy:out", icon: <FileExcelOutlined />, label: "خروجی" },
  { key: "legacy:prefs", icon: <SettingOutlined />, label: "تنظیمات" },
];
const menuItems = [
  { key: "/", icon: <HomeOutlined />, label: "داشبورد" },
  { key: "/organizations", icon: <BankOutlined />, label: "سازمان‌ها" },
  { key: "/projects", icon: <FolderOpenOutlined />, label: "پروژه‌ها" },
  { key: "excellence", icon: <AppstoreOutlined />, label: "برنامه تعالی", children: legacyMenuItems },
];
const pageNames: Record<string, string> = {
  "/": "داشبورد",
  "/organizations": "سازمان‌ها",
  "/projects": "مدیریت پروژه‌ها",
};

export default function AppLayout() {
  const [collapsed, setCollapsed] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const screens = Grid.useBreakpoint();
  const isMobile = !screens.md;
  const organizationId = location.pathname.match(/^\/organizations\/([^/]+)$/)?.[1];
  const organization = organizations.find(item => item.id === organizationId);
  const currentPageName = organization?.name ?? pageNames[location.pathname] ?? "صفحه";
  const selectedMenuKey = location.pathname.startsWith("/organizations") ? "/organizations" : location.pathname;
  const handleMenuClick = ({ key }: { key: string }) => {
    if (key.startsWith("legacy:")) {
      const legacySection = key.slice("legacy:".length);
      window.location.assign(`${import.meta.env.BASE_URL}legacy-taali/index.html#${legacySection}`);
      return;
    }
    navigate(key);
  };
  const crumbs = useMemo(
    () => [
      { title: <Space size={4}><AppstoreOutlined /> پنل کاربری</Space> },
      ...(organization ? [{ title: <a href="/organizations" onClick={event => { event.preventDefault(); navigate("/organizations"); }}>سازمان‌ها</a> }] : []),
      { title: currentPageName },
    ],
    [currentPageName, navigate, organization],
  );

  return (
    <>
      <a className="skip-link" href="#main-content">رفتن به محتوای اصلی</a>
      <Layout className="shell" hasSider={!isMobile}>
        {!isMobile && (
          <Sider
            id="primary-navigation"
            className="app-sider"
            width={248}
            collapsedWidth={76}
            collapsed={collapsed}
            theme="light"
            trigger={null}
          >
            <div className="sider-brand" role="img" aria-label="نجات، سامانه تعالی سازمانی">
              <div className="brand-mark" aria-hidden="true">ن</div>
              {!collapsed && <div><strong>نجات</strong><Text type="secondary">سامانه تعالی سازمانی</Text></div>}
            </div>
            <div className="sider-section-label">{!collapsed ? "فضای کاری" : " "}</div>
            <nav aria-label="ناوبری اصلی">
              <Menu
                mode="inline"
                selectedKeys={[selectedMenuKey]}
                items={menuItems}
                onClick={handleMenuClick}
                className="side-menu"
                aria-label="صفحات اصلی"
              />
            </nav>
            {!collapsed && (
              <div className="sider-bottom">
                <div className="sider-help-icon"><RocketOutlined /></div>
                <strong>مسیر تعالی شما</strong>
                <Text type="secondary">گام‌به‌گام تا بهبود عملکرد سازمان</Text>
              </div>
            )}
          </Sider>
        )}
        <Layout className="main-layout">
          <Header className="top-header">
            <Space size={12}>
              {!isMobile && (
                <Button
                  type="text"
                  aria-label={collapsed ? "باز کردن منو" : "جمع کردن منو"}
                  aria-expanded={!collapsed}
                  aria-controls="primary-navigation"
                  icon={collapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
                  onClick={() => setCollapsed(!collapsed)}
                />
              )}
              {isMobile && <div className="brand-mark small" aria-hidden="true">ن</div>}
              <div className="header-title">
                <Text strong>سامانه جامع ارزیابی تعالی</Text>
                <Text type="secondary" className="header-subtitle">مدیریت و توسعه تعالی سازمانی</Text>
              </div>
            </Space>
            <Space size={16}>
              <Button
                type="text"
                shape="circle"
                icon={<BellOutlined />}
                aria-label="اعلان‌ها (غیرفعال در نسخه پیش‌نمایش)"
                disabled
              />
              <div className="user-chip">
                <span role="img" aria-label="حساب کاربری کارشناس تعالی"><Avatar icon={<UserOutlined />} /></span>
                <div className="user-meta"><Text strong>کارشناس تعالی</Text><Text type="secondary">مدیر سامانه</Text></div>
              </div>
            </Space>
          </Header>
          {isMobile && (
            <nav aria-label="ناوبری اصلی موبایل">
              <Menu
                mode="horizontal"
                selectedKeys={[location.pathname]}
                items={menuItems}
                onClick={handleMenuClick}
                className="mobile-menu"
              />
            </nav>
          )}
          <Content id="main-content" role="main" tabIndex={-1} className="page-content">
            <Breadcrumb items={crumbs} className="page-breadcrumb" />
            <Outlet />
          </Content>
          <Footer className="app-footer">
            <span>نجات © ۱۴۰۵ — نسخه پیش‌نمایش رابط کاربری</span>
            <span>اطلاعات این محیط آزمایشی است.</span>
          </Footer>
        </Layout>
      </Layout>
    </>
  );
}
