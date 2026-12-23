import type { ReactNode } from "react";
import { Button, Popconfirm, Space, Tooltip } from "antd";
import { DeleteOutlined, EditOutlined, SaveOutlined } from "@ant-design/icons";

/* Compact controls for project cards: edit/delete as small icons at the top-left, exports as app icons at the bottom-left. */

const box = { width: 20, height: 20, display: "block" } as const;
/** Simplified app-style icons (coloured square + glyph); drawn here so no image files are needed. */
export const WordIcon = () => (
  <svg viewBox="0 0 24 24" style={box} aria-hidden="true"><rect x="2" y="2" width="20" height="20" rx="4" fill="#185abd" /><path d="M6 8l2 8 2-6 2 6 2-8" fill="none" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" transform="translate(1 0)" /></svg>
);
export const ExcelIcon = () => (
  <svg viewBox="0 0 24 24" style={box} aria-hidden="true"><rect x="2" y="2" width="20" height="20" rx="4" fill="#107c41" /><path d="M7.5 7.5l9 9M16.5 7.5l-9 9" stroke="#fff" strokeWidth="2" strokeLinecap="round" /></svg>
);
export const PdfIcon = () => (
  <svg viewBox="0 0 24 24" style={box} aria-hidden="true"><rect x="2" y="2" width="20" height="20" rx="4" fill="#d32f2f" /><path d="M12 5.5c-1.2 2.6-1.2 5 .4 7.2 1.6 2.100 3.600 3.100 5.100 2.700.9-.3.800-1.500-.700-1.900-1.800-.5-5.600.4-8.600 2-1.100.6-1.300 1.700-.400 2 1.100.4 2.600-1.400 3.600-3.700 1-2.400 1.100-4.200.6-5.600-.200-.5-.7-.7-1-.5z" fill="none" stroke="#fff" strokeWidth="1.3" strokeLinejoin="round" /></svg>
);

type Kind = "word" | "pdf" | "excel";
const ICONS: Record<Kind, { node: ReactNode; label: string }> = {
  word: { node: <WordIcon />, label: "خروجی Word" },
  pdf: { node: <PdfIcon />, label: "خروجی PDF" },
  excel: { node: <ExcelIcon />, label: "خروجی Excel" },
};

/** One export button shown as the app's icon. */
export function ExportIcon({ kind, onClick }: { kind: Kind; onClick: () => void }) {
  const { node, label } = ICONS[kind];
  return <Tooltip title={label}><Button type="text" size="small" aria-label={label} className="export-icon" onClick={onClick}>{node}</Button></Tooltip>;
}

/** Export row for a card: Excel, PDF, Word icons (only those given) and an optional backup icon. */
export function ExportIcons({ onExcel, onPdf, onWord, onBackup, className }: { onExcel?: () => void; onPdf?: () => void; onWord?: () => void; onBackup?: () => void; className?: string }) {
  return (
    <div className={`card-foot${className ? " " + className : ""}`}>
      <Space size={2}>
        {onExcel && <ExportIcon kind="excel" onClick={onExcel} />}
        {onPdf && <ExportIcon kind="pdf" onClick={onPdf} />}
        {onWord && <ExportIcon kind="word" onClick={onWord} />}
        {onBackup && <Tooltip title="فایل پشتیبان پروژه"><Button type="text" size="small" aria-label="فایل پشتیبان پروژه" icon={<SaveOutlined />} onClick={onBackup} /></Tooltip>}
      </Space>
    </div>
  );
}

/** Edit / delete (or cancel) as small icon buttons, meant for the top-left corner of a card. */
export function CardIconActions({ onEdit, onDelete, deleteTitle, deleteDescription, deleteLabel = "حذف", editLabel = "ویرایش", okText, hideDelete }: {
  onEdit?: () => void; onDelete?: () => void; deleteTitle?: string; deleteDescription?: string; deleteLabel?: string; editLabel?: string; okText?: string; hideDelete?: boolean;
}) {
  return (
    <Space size={2} className="card-icon-actions">
      {onEdit && <Tooltip title={editLabel}><Button type="text" size="small" aria-label={editLabel} icon={<EditOutlined />} onClick={onEdit} /></Tooltip>}
      {onDelete && !hideDelete && (
        <Popconfirm title={deleteTitle ?? "حذف شود؟"} description={deleteDescription} okText={okText ?? deleteLabel} cancelText="انصراف" okButtonProps={{ danger: true }} onConfirm={onDelete}>
          <Tooltip title={deleteLabel}><Button type="text" size="small" danger aria-label={deleteLabel} icon={<DeleteOutlined />} /></Tooltip>
        </Popconfirm>
      )}
    </Space>
  );
}
