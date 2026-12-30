import OpenModeBanner from "../OpenModeBanner";
import { useMemo, useState } from "react";
import { Avatar, Breadcrumb, Button, Grid, Layout, Menu, Space, Typography } from "antd";
import { AppstoreOutlined, AuditOutlined, FormOutlined, BankOutlined, BellOutlined, FileSearchOutlined, FolderOpenOutlined, FundProjectionScreenOutlined, HomeOutlined, MenuFoldOutlined, MenuUnfoldOutlined, RocketOutlined, SettingOutlined, TeamOutlined, UserOutlined, LogoutOutlined } from "@ant-design/icons";
import { Outlet, useLocation, useNavigate } from "react-router";
import { useMenuLayout } from "../../lib/useMenuLayout";
import { useAuth } from "../../auth/AuthProvider";
import { APP_VERSION } from "../../lib/appVersion";
import { toFa } from "../../modules/declarations";
import CenterGate from "./CenterGate";
import { useCenter } from "./CenterContext";
import TaskGuide from "../evaluation/TaskGuide";

const { Header, Sider, Content, Footer } = Layout;
const { Text } = Typography;
const menuItems = [
  { key: "/", icon: <HomeOutlined />, label: "داشبورد" },
  { key: "/organizations", icon: <BankOutlined />, label: "سازمان‌ها" },
  { key: "/projects", icon: <FolderOpenOutlined />, label: "پروژه‌ها" },
  { key: "/directory", icon: <TeamOutlined />, label: "کاربران" },
  { key: "/submissions", icon: <FileSearchOutlined />, label: "اسناد دریافتی از سازمان‌ها" },
  { key: "/assess", icon: <FormOutlined />, label: "ارزیابی" },
  { key: "/evaluation", icon: <FundProjectionScreenOutlined />, label: "ارزشیابی" },
  { key: "/rules", icon: <AuditOutlined />, label: "ضوابط ارزیابی" },
  { key: "/path", icon: <RocketOutlined />, label: "مسیر تعالی شما" },
  { key: "/settings", icon: <SettingOutlined />, label: "تنظیمات" },
];
const pageNames: Record<string, string> = { "/": "داشبورد", "/organizations": "سازمان‌ها", "/projects": "مدیریت پروژه‌ها", "/directory": "کاربران", "/submissions": "اسناد دریافتی از سازمان‌ها", "/evaluation": "ارزشیابی", "/rules": "ضوابط ارزیابی", "/path": "مسیر تعالی شما", "/assess": "ارزیابی", "/settings": "تنظیمات", "/completed": "پروژه‌های ارزیابی تکمیل‌شده" };

export default function AppLayout() {
  const [collapsed, setCollapsed] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const { logout } = useAuth();
  const { user, signOut, allowed } = useCenter();
  const items = useMemo(() => menuItems.filter((i) => allowed(i.key)), [allowed]);
  const screens = Grid.useBreakpoint();
  const isMobile = !screens.md;
  const menuLayout = useMenuLayout();
  const horizontal = isMobile || menuLayout === "t" || menuLayout === "b";
  const bottomMenu = !isMobile && menuLayout === "b";
  const organizationId = location.pathname.match(/^\/organizations\/([^/]+)$/)?.[1];
  const personId = location.pathname.match(/^\/directory\/([^/]+)$/)?.[1];
  const projectId = location.pathname.match(/^\/projects\/([^/]+)$/)?.[1];
  const organization = organizationId ?? null;
  const project = projectId ?? null;
  const currentPageName = location.pathname.startsWith("/assess/") ? "ارزیابی پروژه" : personId ? "پروفایل کاربر" : organization ? "جزئیات سازمان" : project ? "پرونده پروژه" : pageNames[location.pathname] ?? (location.pathname.startsWith("/dash/") ? "جزئیات داشبورد" : "صفحه");
  const selectedMenuKey = location.pathname.startsWith("/dash/") || location.pathname.startsWith("/completed") ? "/" : location.pathname.startsWith("/assess") ? "/assess" : location.pathname.startsWith("/path") ? "/path" : location.pathname.startsWith("/organizations") ? "/organizations" : location.pathname.startsWith("/projects") ? "/projects" : location.pathname.startsWith("/rules") ? "/rules" : location.pathname.startsWith("/settings") ? "/settings" : location.pathname.startsWith("/evaluation") ? "/evaluation" : location.pathname.startsWith("/directory") ? "/directory" : location.pathname.startsWith("/submissions") ? "/submissions" : location.pathname;
  const handleMenuClick = ({ key }: { key: string }) => {
    navigate(key);
  };
  const crumbs = useMemo(() => [
    { title: <Space size={4}><AppstoreOutlined /> پنل کاربری</Space> },
    ...(organization ? [{ title: <a href="/organizations" onClick={event => { event.preventDefault(); navigate("/organizations"); }}>سازمان‌ها</a> }] : []),
    ...(project ? [{ title: <a href="/projects" onClick={event => { event.preventDefault(); navigate("/projects"); }}>پروژه‌ها</a> }] : []),
    { title: currentPageName },
  ], [currentPageName, navigate, organization, project]);

  if (!user) return <CenterGate />;

  return (
    <>
      <a className="skip-link" href="#main-content">رفتن به محتوای اصلی</a>
      <Layout className={`shell env-center${menuLayout === "l" && !horizontal ? " nav-left" : ""}`} hasSider={!horizontal}>
        {!horizontal && <Sider id="primary-navigation" className="app-sider" width={248} collapsedWidth={76} collapsed={collapsed} theme="light" trigger={null}>
          <div className="sider-brand" role="img" aria-label="نجات، نرم افزار جامع ارزیابی تعالی">
            <img className="brand-logo" src={`${import.meta.env.BASE_URL}nejat-logo.png`} alt="نشان نجات" />
            {!collapsed && <div><strong>نجات</strong><Text type="secondary">نرم افزار جامع ارزیابی تعالی</Text></div>}
          </div>
          <nav aria-label="ناوبری اصلی"><Menu mode="inline" selectedKeys={[selectedMenuKey]} items={items} onClick={handleMenuClick} className="side-menu" aria-label="صفحات اصلی" /></nav>
        </Sider>}
        <Layout className="main-layout">
          <Header className="top-header">
            <Space size={12}>
              {!horizontal && <Button type="text" aria-label={collapsed ? "باز کردن منو" : "جمع کردن منو"} aria-expanded={!collapsed} aria-controls="primary-navigation" icon={collapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />} onClick={() => setCollapsed(!collapsed)} />}
              {isMobile && <img className="brand-logo small" src={`${import.meta.env.BASE_URL}nejat-logo.png`} alt="نشان نجات" />}
              <div className="header-title"><Text strong>مرکز تعالی سازمانی</Text><Text type="secondary" className="header-subtitle">مدیریت و توسعه تعالی سازمانی</Text></div>
            </Space>
            <Space size={12}>
              <Button type="text" shape="circle" icon={<BellOutlined />} aria-label="اعلان‌ها (غیرفعال در نسخه پیش‌نمایش)" disabled />
              <div className="user-chip"><span role="img" aria-label="حساب کاربری کارشناس تعالی"><Avatar icon={<UserOutlined />} /></span><div className="user-meta"><Text strong>{user.fullName}</Text><Text type="secondary">مرکز تعالی سازمانی</Text></div></div>
              <Button type="text" icon={<LogoutOutlined />} onClick={() => { signOut(); void logout(); }} aria-label="خروج از نرم‌افزار">خروج</Button>
            </Space>
          </Header>
          {horizontal && <nav aria-label="ناوبری اصلی موبایل" className={bottomMenu ? "bottom-menu" : undefined}><Menu mode="horizontal" selectedKeys={[selectedMenuKey]} items={items} onClick={handleMenuClick} className="mobile-menu" /></nav>}
          <Content id="main-content" role="main" tabIndex={-1} className="page-content"><OpenModeBanner /><Breadcrumb items={crumbs} className="page-breadcrumb" /><TaskGuide /><Outlet /></Content>
          <Footer className="app-footer"><span>نجات © ۱۴۰۵ — نسخه {toFa(APP_VERSION)} (پیش‌نمایش رابط کاربری)</span><span>اطلاعات این محیط آزمایشی است.</span></Footer>
        </Layout>
      </Layout>
    </>
  );
}
