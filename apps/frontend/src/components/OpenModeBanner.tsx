import { Alert } from "antd";

/** Shown in every workspace: the data is sample data kept in memory only. */
export default function OpenModeBanner() {
  return <Alert type="info" showIcon banner style={{ marginBottom: 12 }}
    message="داده‌های این نسخه نمونه‌اند و با بارگذاری دوباره‌ی صفحه از بین می‌روند." />;
}
