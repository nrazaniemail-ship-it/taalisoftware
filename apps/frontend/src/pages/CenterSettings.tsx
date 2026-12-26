import { Card, Tabs, message } from "antd";
import AppearanceTab from "./settings/AppearanceTab";
import HeaderTab from "./settings/HeaderTab";
import SecurityTab from "./settings/SecurityTab";
import AboutTab from "./settings/AboutTab";
import SampleTab from "./settings/SampleTab";
import PageHeading from "../components/PageHeading";
import AccessMatrixTable from "../components/common/AccessMatrixTable";
import { CENTER_DEFAULT, CENTER_LOCKED, CENTER_ROLES, CENTER_SECTIONS } from "../lib/accessMatrix";
import { useAuth } from "../auth/AuthProvider";
import { apiRequest } from "../lib/api";
import { useCenter } from "../components/layout/CenterContext";

/** «تنظیمات» of the Center — the same tabs as the Club's settings (appearance, report header, security and backup, guide). */
function AccessTab() {
  const { user, access, reloadAccess } = useCenter();
  const { accessToken } = useAuth();
  const [api, holder] = message.useMessage();
  return (
    <>
      {holder}
      <AccessMatrixTable roles={CENTER_ROLES} sections={CENTER_SECTIONS} matrix={access} defaults={CENTER_DEFAULT} locked={CENTER_LOCKED}
        onSave={async (matrix) => {
          try { await apiRequest("/center/access", accessToken, { method: "POST", body: { actorId: user?.id, matrix } }); await reloadAccess(); void api.success("دسترسی‌ها ذخیره شد."); }
          catch (e) { void api.error(e instanceof Error ? e.message : "ذخیره انجام نشد."); }
        }} />
    </>
  );
}

export default function CenterSettings() {
  const { isHead } = useCenter();
  const items = [
    { key: "look", label: "ظاهر و نمایش", children: <AppearanceTab /> },
    ...(isHead ? [
      { key: "header", label: "سربرگ گزارش", children: <HeaderTab /> },
      { key: "security", label: "امنیت و پشتیبان‌گیری", children: <SecurityTab /> },
      { key: "access", label: "دسترسی", children: <AccessTab /> },
      { key: "sample", label: "نمونه‌کار", children: <SampleTab /> },
    ] : []),
    { key: "about", label: "راهنما و درباره", children: <AboutTab /> },
  ];
  return (
    <div className="page-stack">
      <PageHeading title="تنظیمات" subtitle="ظاهر برنامه، سربرگ گزارش و پشتیبان‌گیری" />
      <Card className="content-card"><Tabs destroyInactiveTabPane items={items} /></Card>
    </div>
  );
}
