import OpenModeBanner from "../components/OpenModeBanner";
import { useEffect, useState } from "react";
import { Alert, Avatar, Breadcrumb, Button, Grid, Layout, Menu, Space, Spin, Typography } from "antd";
import { AppstoreOutlined, AuditOutlined, BarChartOutlined, ExportOutlined, ReadOutlined, SearchOutlined, ToolOutlined, FileTextOutlined, FundProjectionScreenOutlined, HomeOutlined, LogoutOutlined, MenuFoldOutlined, MenuUnfoldOutlined, RocketOutlined, SendOutlined, SettingOutlined, TeamOutlined, UserOutlined } from "@ant-design/icons";
import { Outlet, useLocation, useNavigate } from "react-router";
import { useMenuLayout } from "../lib/useMenuLayout";
import { useAuth } from "../auth/AuthProvider";
import { OrgProvider, useOrg } from "./OrgContext";
import { PortalUserProvider, usePortalUser } from "./PortalUser";
import UserGate from "./UserGate";
import { ROLE_LABEL } from "../lib/legacyPeople";
import { APP_VERSION } from "../lib/appVersion";
import { toFa } from "../modules/declarations";
import { clubAllowed } from "../lib/legacyAccess";
import { lastBackupAt, readP } from "../lib/legacySettings";

const { Header, Sider, Content, Footer } = Layout;
const { Text } = Typography;

const items = [
  { key: "/portal", icon: <HomeOutlined />, label: "صفحه اصلی" },
  { key: "/portal/path", icon: <RocketOutlined />, label: "مسیر تعالی شما" },
  { key: "/portal/legacy/decl", icon: <FileTextOutlined />, label: "اظهارنامه" },
  { key: "/portal/legacy/eval", icon: <AuditOutlined />, label: "ارزیابی میدانی" },
  { key: "/portal/legacy/home", icon: <BarChartOutlined />, label: "سرارزیاب" },
  { key: "/portal/legacy/impl", icon: <ToolOutlined />, label: "پروژه‌های بهبود" },
  { key: "/portal/legacy/ana", icon: <SearchOutlined />, label: "تحلیل" },
  { key: "/portal/legacy/evz", icon: <FundProjectionScreenOutlined />, label: "ارزشیابی میدانی" },
  { key: "/portal/legacy/book", icon: <ReadOutlined />, label: "کتابخانه" },
  { key: "/portal/legacy/out", icon: <ExportOutlined />, label: "خروجی" },
  { key: "/portal/submit", icon: <SendOutlined />, label: "ارسال به مرکز تعالی" },
  { key: "/portal/users", icon: <TeamOutlined />, label: "کاربران" },
  { key: "/portal/settings", icon: <SettingOutlined />, label: "تنظیمات" },
];

function Shell() {
  const { logout } = useAuth();
  const { me, level, logout: userLogout } = usePortalUser();
  const { orgs, org, orgId } = useOrg();
  const navigate = useNavigate();
  const location = useLocation();
  const [backupHidden, setBackupHidden] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const screens = Grid.useBreakpoint();
  const isMobile = !screens.md;
  const menuLayout = useMenuLayout();
  const horizontal = isMobile || menuLayout === "t" || menuLayout === "b";
  const bottomMenu = !isMobile && menuLayout === "b";

  const onMenu = ({ key }: { key: string }) => navigate(key);

  if (!me) return <UserGate />;
  if (orgs === null) return <div style={{ minHeight: "60vh", display: "grid", placeItems: "center" }}><Spin size="large" /></div>;

  const menuItems = items.filter((i) => i.key === "/portal" || i.key === "/portal/path" || clubAllowed(me, i.key));
  const path = location.pathname.startsWith("/portal/legacy/dform") ? "/portal/legacy/decl" : location.pathname.startsWith("/portal/legacy/impl") ? "/portal/legacy/impl" : location.pathname.startsWith("/portal/legacy/eval") ? "/portal/legacy/eval" : location.pathname;
  const selected = items.find((i) => i.key === path)?.key ?? "/portal";
  const pageName = items.find((i) => i.key === selected)?.label ?? "صفحه";
  const crumbs = [
    { title: <Space size={4}><AppstoreOutlined /> باشگاه تعالی سازمان‌ها</Space> },
    { title: pageName },
  ];
  const doLogout = () => { userLogout(); void logout().then(() => navigate("/portals", { replace: true })); };

  return (
    <>
      <a className="skip-link" href="#main-content">رفتن به محتوای اصلی</a>
      <QuickButtons enabled={level >= 1} go={navigate} />
      <Layout className={`shell env-club${menuLayout === "l" && !horizontal ? " nav-left" : ""}`} hasSider={!horizontal}>
        {!horizontal && <Sider id="primary-navigation" className="app-sider" width={248} collapsedWidth={76} collapsed={collapsed} theme="light" trigger={null}>
          <div className="sider-brand" role="img" aria-label="نجات، نرم افزار جامع ارزیابی تعالی">
            <img className="brand-logo" src={`${import.meta.env.BASE_URL}nejat-logo.png`} alt="نشان نجات" />
            {!collapsed && <div><strong>نجات</strong><Text type="secondary">نرم افزار جامع ارزیابی تعالی</Text></div>}
          </div>
          <nav aria-label="ناوبری اصلی"><Menu mode="inline" selectedKeys={[selected]} items={menuItems} onClick={onMenu} className="side-menu" aria-label="صفحات باشگاه سازمان" /></nav>
          {!collapsed && <div className="sider-bottom" role="link" tabIndex={0} style={{ cursor: "pointer" }} onClick={() => navigate("/portal/path")} onKeyDown={(e) => { if (e.key === "Enter") navigate("/portal/path"); }}><div className="sider-help-icon"><RocketOutlined /></div><strong>مسیر تعالی شما</strong><Text type="secondary">گام‌به‌گام تا بهبود عملکرد سازمان</Text></div>}
        </Sider>}
        <Layout className="main-layout">
          <Header className="top-header">
            <Space size={12}>
              {!horizontal && <Button type="text" aria-label={collapsed ? "باز کردن منو" : "جمع کردن منو"} aria-expanded={!collapsed} aria-controls="primary-navigation" icon={collapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />} onClick={() => setCollapsed(!collapsed)} />}
              {isMobile && <img className="brand-logo small" src={`${import.meta.env.BASE_URL}nejat-logo.png`} alt="نشان نجات" />}
              <div className="header-title"><Text strong>{org?.displayName ?? org?.legalName}</Text><Text type="secondary" className="header-subtitle">باشگاه تعالی سازمان‌ها{org?.code ? ` · ${org.code}` : ""}</Text></div>
            </Space>
            <Space size={12}>
              <div className="user-chip"><span role="img" aria-label="حساب کاربری"><Avatar icon={<UserOutlined />} /></span><div className="user-meta"><Text strong>{me.n}</Text><Text type="secondary">{ROLE_LABEL[me.r]}</Text></div></div>
              <Button type="text" icon={<LogoutOutlined />} onClick={doLogout} aria-label="خروج از نرم‌افزار">خروج</Button>
            </Space>
          </Header>
          {horizontal && <nav aria-label="ناوبری اصلی موبایل" className={bottomMenu ? "bottom-menu" : undefined}><Menu mode="horizontal" selectedKeys={[selected]} items={menuItems} onClick={onMenu} className="mobile-menu" /></nav>}
          <Content id="main-content" role="main" tabIndex={-1} className="page-content"><OpenModeBanner /><Breadcrumb items={crumbs} className="page-breadcrumb" />{level >= 3 && !backupHidden && Date.now() - lastBackupAt() > 7 * 86_400_000 && <Alert type="info" showIcon closable onClose={() => setBackupHidden(true)} style={{ marginBottom: 12 }} message="یادآوری پشتیبان‌گیری" description={<span>داده‌های برنامه فقط در حافظه‌ی همین مرورگر هستند و بیش از ۷ روز است پشتیبان نگرفته‌اید. از «تنظیمات و کاربران ← امنیت و پشتیبان‌گیری» یک پشتیبان بگیرید.</span>} />}{!orgId && <Alert type="warning" showIcon style={{ marginBottom: 12 }} message="سازمان شما در پروفایل‌تان مشخص نشده است. سرارزیاب باید در «تنظیمات و کاربران» سازمان مربوطه را برای شما تعیین کند؛ تا آن زمان ارسال به مرکز ممکن نیست." />}<Outlet /></Content>
          <Footer className="app-footer"><span>نجات © ۱۴۰۵ — باشگاه تعالی سازمان‌ها — نسخه {toFa(APP_VERSION)}</span><span>ارتباط با مرکز تعالی سازمانی از بخش «ارسال به مرکز» انجام می‌شود.</span></Footer>
        </Layout>
      </Layout>
    </>
  );
}

export default function OrgPortalLayout() {
  return <PortalUserProvider><OrgProvider><Shell /></OrgProvider></PortalUserProvider>;
}

/** Floating quick-access buttons (settings → ظاهر و نمایش → دکمه‌های شناور). */
function QuickButtons({ enabled, go }: { enabled: boolean; go: (to: string) => void }) {
  const [, bump] = useState(0);
  useEffect(() => {
    const on = () => bump((n) => n + 1);
    window.addEventListener("nejat-prefs", on);
    return () => window.removeEventListener("nejat-prefs", on);
  }, []);
  const fab = readP().fab as { book?: number; decl?: number; side?: string };
  if (!enabled || (!fab.book && !fab.decl)) return null;
  return (
    <div className={`fab-quick ${fab.side === "r" ? "r" : "l"}`}>
      {!!fab.book && <Button type="primary" shape="round" onClick={() => go("/portal/legacy/book")}>📘 کتابچه</Button>}
      {!!fab.decl && <Button type="primary" shape="round" onClick={() => go("/portal/legacy/decl")}>📄 اظهارنامه</Button>}
    </div>
  );
}
