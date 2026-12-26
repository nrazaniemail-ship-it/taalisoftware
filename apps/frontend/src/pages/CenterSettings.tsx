import { Card, Tabs } from "antd";
import AppearanceTab from "./settings/AppearanceTab";
import HeaderTab from "./settings/HeaderTab";
import SecurityTab from "./settings/SecurityTab";
import AboutTab from "./settings/AboutTab";
import PageHeading from "../components/PageHeading";
import { useCenter } from "../components/layout/CenterContext";

/** «تنظیمات» of the Center — the same tabs as the Club's settings (appearance, report header, security and backup, guide). */
export default function CenterSettings() {
  const { isHead } = useCenter();
  const items = [
    { key: "look", label: "ظاهر و نمایش", children: <AppearanceTab /> },
    ...(isHead ? [
      { key: "header", label: "سربرگ گزارش", children: <HeaderTab /> },
      { key: "security", label: "امنیت و پشتیبان‌گیری", children: <SecurityTab /> },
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
