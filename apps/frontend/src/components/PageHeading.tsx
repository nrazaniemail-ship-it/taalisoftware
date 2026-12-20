import type { ReactNode } from "react";
import { Typography } from "antd";

const { Title, Text } = Typography;

/** The same page title block the Center pages use (title, grey subtitle, optional actions on the left). */
export default function PageHeading({ title, subtitle, extra }: { title: ReactNode; subtitle?: ReactNode; extra?: ReactNode }) {
  return (
    <div className="page-heading">
      <div><Title level={2}>{title}</Title>{subtitle && <Text type="secondary">{subtitle}</Text>}</div>
      {extra}
    </div>
  );
}
