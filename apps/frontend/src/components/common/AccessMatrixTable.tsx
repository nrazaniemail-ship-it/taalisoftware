import { Button, Checkbox, Space, Typography } from "antd";
import { useEffect, useState } from "react";
import { mergeMatrix, type AccessMatrix, type AccessRole, type AccessSection } from "../../lib/accessMatrix";

const { Text } = Typography;
/** The access table: one row per section, one column per role; a tick lets the role open the section. */
export default function AccessMatrixTable({ roles, sections, matrix, defaults, locked, onSave }: {
  roles: AccessRole[]; sections: AccessSection[]; matrix: AccessMatrix; defaults: AccessMatrix;
  locked: (role: string, section: string) => boolean; onSave: (m: AccessMatrix) => Promise<void> | void;
}) {
  const [draft, setDraft] = useState<AccessMatrix>(matrix);
  const [busy, setBusy] = useState(false);
  useEffect(() => setDraft(matrix), [matrix]);
  const has = (r: string, s: string) => (draft[r] ?? []).includes(s);
  const toggle = (r: string, s: string, on: boolean) => setDraft((d) => ({ ...d, [r]: on ? [...(d[r] ?? []), s] : (d[r] ?? []).filter((k) => k !== s) }));
  const dirty = JSON.stringify(mergeMatrix(draft, defaults, sections, locked)) !== JSON.stringify(mergeMatrix(matrix, defaults, sections, locked));
  return (
    <Space direction="vertical" style={{ width: "100%" }}>
      <Text type="secondary">هر ردیف یک بخش از برنامه است و هر ستون یک نقش. با گذاشتن تیک، آن نقش به آن بخش دسترسی دارد و با برداشتن تیک دسترسی‌اش بسته می‌شود. خانه‌های قفل‌شده برای جلوگیری از بسته‌شدن دسترسی مدیر تغییر نمی‌کنند.</Text>
      <div style={{ overflowX: "auto" }}>
        <table className="access-table">
          <thead><tr><th scope="col">بخش</th>{roles.map((r) => <th scope="col" key={r.key}>{r.label}</th>)}</tr></thead>
          <tbody>
            {sections.map((s) => (
              <tr key={s.key}>
                <th scope="row">{s.label}</th>
                {roles.map((r) => (
                  <td key={r.key}><Checkbox checked={has(r.key, s.key) || locked(r.key, s.key)} disabled={locked(r.key, s.key)} aria-label={`${r.label} — ${s.label}`} onChange={(e) => toggle(r.key, s.key, e.target.checked)} /></td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Space>
        <Button type="primary" disabled={!dirty} loading={busy} onClick={async () => { setBusy(true); try { await onSave(mergeMatrix(draft, defaults, sections, locked)); } finally { setBusy(false); } }}>ذخیرهٔ دسترسی‌ها</Button>
        <Button onClick={() => setDraft(mergeMatrix(defaults, defaults, sections, locked))}>بازگشت به پیش‌فرض</Button>
      </Space>
    </Space>
  );
}
