import { useParams } from "react-router";
import { Result } from "antd";
import { SECTION_LEVEL } from "../lib/legacyPeople";
import { Card } from "antd";
import PageHeading from "../components/PageHeading";
import LegacyFrame from "./LegacyFrame";
import { usePortalUser } from "./PortalUser";

const SECTIONS: Record<string, string> = {
  decl: "اظهارنامه", eval: "ارزیابی", impl: "پروژه‌های بهبود", ana: "تحلیل",
  home: "سر ارزیاب", evz: "ارزشیابی", book: "کتابخانه", out: "خروجی",
};

export function NoAccess() {
  return <Card className="content-card"><Result status="403" title="دسترسی ندارید" subTitle="این لایه برای جایگاه شما در دسترس نیست. در صورت نیاز با سرارزیاب تماس بگیرید." /></Card>;
}

export default function LegacyPage() {
  const { section = "decl" } = useParams();
  const { level } = usePortalUser();
  const key = SECTIONS[section] ? section : "decl";
  if (level < (SECTION_LEVEL[key] ?? 3)) return <NoAccess />;
  return (
    <div className="page-stack">
      <PageHeading title={SECTIONS[key]} subtitle="کار در همین بخش انجام و به‌طور خودکار در حافظه‌ی همین دستگاه ذخیره می‌شود" />
      <Card className="content-card" styles={{ body: { padding: 8 } }}><LegacyFrame section={key} title={SECTIONS[key]} /></Card>
    </div>
  );
}
