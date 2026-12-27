import { Tag } from "antd";

/** Single place for the active / inactive badge: colour plus a text label (never colour alone). */
export const ACTIVE_STATUS = {
  active: { color: "success", label: "فعال" },
  inactive: { color: "default", label: "غیرفعال" },
} as const;

export default function ActiveStatusTag({ status }: { status: string }) {
  const s = status === "active" ? ACTIVE_STATUS.active : ACTIVE_STATUS.inactive;
  return <Tag color={s.color}>{s.label}</Tag>;
}
