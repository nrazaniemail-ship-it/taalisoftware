import type { ReactNode } from "react";
import { Alert, Button, Empty, Spin } from "antd";

export type DataStatus = "loading" | "empty" | "error" | "success";

type DataStateProps = {
  status: DataStatus;
  children?: ReactNode;
  emptyDescription?: string;
  errorMessage?: string;
  loadingLabel?: string;
  onRetry?: () => void;
};

export default function DataState({
  status,
  children,
  emptyDescription = "اطلاعاتی برای نمایش وجود ندارد.",
  errorMessage = "دریافت اطلاعات با خطا مواجه شد.",
  loadingLabel = "در حال بارگذاری اطلاعات...",
  onRetry,
}: DataStateProps) {
  if (status === "loading") {
    return (
      <div className="data-state data-state-loading" role="status" aria-live="polite">
        <Spin /><span>{loadingLabel}</span>
      </div>
    );
  }

  if (status === "empty") {
    return (
      <div className="data-state data-state-empty" role="status" aria-live="polite">
        <Empty description={emptyDescription} />
      </div>
    );
  }

  if (status === "error") {
    return (
      <Alert
        type="error"
        showIcon
        message="خطا در دریافت اطلاعات"
        description={errorMessage}
        action={onRetry ? <Button size="small" onClick={onRetry}>تلاش مجدد</Button> : undefined}
      />
    );
  }

  return <>{children}</>;
}
