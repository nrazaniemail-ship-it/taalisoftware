import { useParams } from "react-router";
import { Result } from "antd";
import { SECTION_LEVEL } from "../lib/legacyPeople";
import LegacyFrame from "./LegacyFrame";
import { usePortalUser } from "./PortalUser";

const SECTIONS: Record<string, string> = {
  decl: "اظهارنامه", eval: "ارزیابی", impl: "پروژه‌های بهبود", ana: "تحلیل",
  home: "سر ارزیاب", evz: "ارزشیابی", book: "کتابخانه", out: "خروجی",
};

export function NoAccess() {
  return <Result status="403" title="دسترسی ندارید" subTitle="این لایه برای جایگاه شما در دسترس نیست. در صورت نیاز با سرارزیاب تماس بگیرید." />;
}

export default function LegacyPage() {
  const { section = "decl" } = useParams();
  const { level } = usePortalUser();
  const key = SECTIONS[section] ? section : "decl";
  if (level < (SECTION_LEVEL[key] ?? 3)) return <NoAccess />;
  return <LegacyFrame section={key} title={SECTIONS[key]} />;
}
