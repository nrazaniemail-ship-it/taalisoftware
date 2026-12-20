import { useParams } from "react-router";
import LegacyFrame from "./LegacyFrame";

const SECTIONS: Record<string, string> = {
  decl: "اظهارنامه", eval: "ارزیابی", impl: "پروژه‌های بهبود", ana: "تحلیل",
  home: "سر ارزیاب", evz: "ارزشیابی", book: "کتابخانه", out: "خروجی",
};

export default function LegacyPage() {
  const { section = "decl" } = useParams();
  const title = SECTIONS[section] ?? SECTIONS.decl;
  return <LegacyFrame section={SECTIONS[section] ? section : "decl"} title={title} />;
}
