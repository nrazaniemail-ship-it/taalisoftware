import type { ReactNode } from "react";
import { Button, Popconfirm, Space, Tooltip } from "antd";
import { DeleteOutlined, EditOutlined, SaveOutlined } from "@ant-design/icons";

/* Compact controls for project cards: edit/delete as small icons at the top-left, exports as app icons at the bottom-left. */

const box = { width: 24, height: 24, display: "block" } as const;

/** Office-style export icon: coloured tile, a white page with text lines on the left and a darker folded panel with the letter on the right. */
function AppIcon({ tile, panel, label, small }: { tile: string; panel: string; label: string; small?: boolean }) {
  return (
    <svg viewBox="0 0 48 48" style={box} aria-hidden="true">
      <rect x="1" y="1" width="46" height="46" rx="8" fill={tile} />
      <rect x="7" y="12" width="17" height="24" rx="1.5" fill="#fff" />
      {[16, 21, 26, 31].map((y) => <rect key={y} x="9.5" y={y} width="12" height="2.4" fill={tile} />)}
      <path d="M20 9l22 4v22l-22 4z" fill={panel} />
      <text x="31.5" y="29" textAnchor="middle" fontSize={small ? 10 : 17} fontWeight="700" fontFamily="Arial, Helvetica, sans-serif" fill="#fff">{label}</text>
    </svg>
  );
}
export const WordIcon = () => <AppIcon tile="#2a6bd6" panel="#1a4fa3" label="W" />;
export const ExcelIcon = () => <AppIcon tile="#22a84f" panel="#12743a" label="X" />;
export const PdfIcon = () => <AppIcon tile="#e5322d" panel="#b01610" label="PDF" small />;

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
        <Popconfirm placement="bottom" title={deleteTitle ?? "حذف شود؟"} description={deleteDescription} okText={okText ?? deleteLabel} cancelText="انصراف" okButtonProps={{ danger: true }} onConfirm={onDelete}>
          <Tooltip title={deleteLabel}><Button type="text" size="small" danger aria-label={deleteLabel} icon={<DeleteOutlined />} /></Tooltip>
        </Popconfirm>
      )}
    </Space>
  );
}
