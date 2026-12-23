import { Navigate } from "react-router";
import { Card, Result } from "antd";

export function NoAccess() {
  return <Card className="content-card"><Result status="403" title="دسترسی ندارید" subTitle="این لایه برای جایگاه شما در دسترس نیست. در صورت نیاز با سرارزیاب تماس بگیرید." /></Card>;
}

/** Every layer has its own React page; unknown addresses are forwarded to the declaration layer. */
export default function LegacyPage() {
  return <Navigate to="/portal/legacy/decl" replace />;
}
