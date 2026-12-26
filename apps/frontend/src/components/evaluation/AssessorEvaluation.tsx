import { useCallback, useEffect, useState } from "react";
import { Alert, Button, Card, Empty, Input, Modal, Progress, Select, Space, Spin, Table, Tag, Typography, message } from "antd";
import type { ColumnsType } from "antd/es/table";
import { FormOutlined, EyeOutlined } from "@ant-design/icons";
import { useNavigate } from "react-router";
import { useAuth } from "../../auth/AuthProvider";
import { apiRequest } from "../../lib/api";
import { toFa } from "../../lib/legacyDecl";

const { Text, Title } = Typography;

export interface EvalCard {
  projectId: string; code: string; title: string; organizationName: string; status: string;
  leadUserId: string; leadId: string; leadName: string;
  filled: number; total: number; avg: number; submitted: boolean; updatedAt: string | null;
}
interface Score { s: (number | null)[]; ov: number | null; sr: number | null; note: string }
interface Detail extends EvalCard {
  axes: { t: string; i: string[] }[];
  assessors: { userId: string; fullName: string }[];
  eval: { byAssessor: Record<string, Score>; strengths: string; submitted: boolean; updatedAt: string | null };
}

export const STATUS_FA: Record<string, string> = {
  draft: "آماده شروع", statement_in_progress: "تدوین اظهارنامه", submitted: "اظهارنامه دریافت شد",
  assessment_in_progress: "در حال ارزیابی", consensus: "اجماع", completed: "تکمیل‌شده", cancelled: "لغو شده",
};
const SCORES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((i) => ({ value: i, label: toFa(i) }));
const fa = (n: number) => (n > 0 ? toFa(n) : "—");
const dateFa = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("fa-IR") : "—");
const blank = (n: number): Score => ({ s: Array.from({ length: n }, () => null), ov: null, sr: null, note: "" });

/** The evaluation card of one project: the lead assessor scores each assessor on the 360° axes. Read-only for everyone else. */
export function EvaluationModal({ projectId, actorId, onClose, onSaved }: { projectId: string; actorId: string; onClose: () => void; onSaved?: () => void }) {
  const { accessToken } = useAuth();
  const [data, setData] = useState<Detail | null>(null);
  const [by, setBy] = useState<Record<string, Score>>({});
  const [strengths, setStrengths] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let live = true;
    apiRequest<Detail>(`/center/projects/${projectId}/assessor-eval`, accessToken).then((d) => {
      if (!live) return;
      setData(d); setStrengths(d.eval.strengths);
      setBy(Object.fromEntries(d.assessors.map((a) => [a.userId, d.eval.byAssessor[a.userId] ?? blank(d.axes.length)])));
    }).catch((r: unknown) => { if (live) setError(r instanceof Error ? r.message : "بارگذاری انجام نشد."); });
    return () => { live = false; };
  }, [projectId, accessToken]);

  const editable = !!data && data.leadId === actorId;
  const patch = (uid: string, f: (x: Score) => Score) => setBy((cur) => ({ ...cur, [uid]: f(cur[uid] ?? blank(data?.axes.length ?? 0)) }));
  const save = async (submitted: boolean) => {
    setBusy(true); setError("");
    try {
      await apiRequest(`/center/projects/${projectId}/assessor-eval`, accessToken, { method: "POST", body: { actorId, byAssessor: by, strengths, submitted } });
      void message.success(submitted ? "ارزشیابی ثبت نهایی شد و در پروفایل شما نگهداری می‌شود." : "پیش‌نویس ذخیره شد.");
      onSaved?.(); if (submitted) onClose();
    } catch (r) { setError(r instanceof Error ? r.message : "ذخیره انجام نشد."); }
    finally { setBusy(false); }
  };

  return (
    <Modal open width={Math.min(1040, typeof window === "undefined" ? 1040 : window.innerWidth - 24)} onCancel={onClose} destroyOnClose
      title={data ? `ارزشیابی ارزیابان — ${data.title}` : "ارزشیابی ارزیابان"}
      footer={editable ? [
        <Button key="x" onClick={onClose}>بستن</Button>,
        <Button key="d" loading={busy} onClick={() => void save(false)}>ذخیرهٔ پیش‌نویس</Button>,
        <Button key="s" type="primary" loading={busy} onClick={() => void save(true)}>ثبت نهایی</Button>,
      ] : [<Button key="x" onClick={onClose}>بستن</Button>]}>
      {error && <Alert type="error" showIcon message={error} style={{ marginBottom: 12 }} />}
      {!data && !error && <div className="data-state"><Spin /></div>}
      {data && (
        <Space direction="vertical" style={{ width: "100%" }}>
          <Text type="secondary">سرارزیاب: <b>{data.leadName}</b> · سازمان: {data.organizationName} · کد: {data.code} · مقیاس: ۱ (خیلی ضعیف) تا ۱۰ (عالی)</Text>
          {!editable && <Alert type="info" showIcon message="این کارت فقط برای مشاهده است؛ تکمیل آن با سرارزیاب همین پروژه است." />}
          <div style={{ overflowX: "auto" }}>
            <table style={{ borderCollapse: "collapse", width: "100%", fontSize: 13 }}>
              <thead><tr><th style={{ textAlign: "right", padding: 6 }}>محور ارزشیابی</th>{data.assessors.map((a) => <th key={a.userId} style={{ padding: 6 }}>{a.fullName}</th>)}</tr></thead>
              <tbody>
                {data.axes.map((ax, k) => (
                  <tr key={ax.t} style={{ borderTop: "1px solid var(--ant-color-border, #ddd)" }}>
                    <td style={{ padding: 6 }}><b>{toFa(k + 1)} – {ax.t}</b>
                      <details><summary>معیارهای راهنما</summary><ul style={{ margin: 0 }}>{ax.i.map((x) => <li key={x}>{x}</li>)}</ul></details></td>
                    {data.assessors.map((a) => (
                      <td key={a.userId} style={{ textAlign: "center" }}>
                        <Select size="small" style={{ width: 68 }} allowClear disabled={!editable} placeholder="—" aria-label={`${ax.t} — ${a.fullName}`} options={SCORES}
                          value={by[a.userId]?.s[k] ?? undefined} onChange={(v: number | undefined) => patch(a.userId, (x) => ({ ...x, s: x.s.map((y, j) => (j === k ? v ?? null : y)) }))} />
                      </td>
                    ))}
                  </tr>
                ))}
                <tr style={{ borderTop: "1px solid var(--ant-color-border, #ddd)" }}>
                  <td style={{ padding: 6 }}><b>جمع‌بندی نهایی توانایی ایشان به‌عنوان ارزیاب</b></td>
                  {data.assessors.map((a) => (
                    <td key={a.userId} style={{ textAlign: "center" }}>
                      <Select size="small" style={{ width: 68 }} allowClear disabled={!editable} placeholder="—" aria-label={`جمع‌بندی — ${a.fullName}`} options={SCORES}
                        value={by[a.userId]?.ov ?? undefined} onChange={(v: number | undefined) => patch(a.userId, (x) => ({ ...x, ov: v ?? null }))} />
                    </td>
                  ))}
                </tr>
                <tr>
                  <td style={{ padding: 6 }}><b>توضیحات دربارهٔ هر ارزیاب</b></td>
                  {data.assessors.map((a) => (
                    <td key={a.userId} style={{ padding: 4, minWidth: 160 }}>
                      <Input.TextArea rows={2} disabled={!editable} aria-label={`توضیح — ${a.fullName}`} value={by[a.userId]?.note ?? ""} onChange={(e) => patch(a.userId, (x) => ({ ...x, note: e.target.value }))} />
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
          <Text>نظرات تکمیلی دربارهٔ نقاط قوت و زمینه‌های قابل بهبود تیم ارزیابی</Text>
          <Input.TextArea rows={3} disabled={!editable} value={strengths} onChange={(e) => setStrengths(e.target.value)} />
        </Space>
      )}
    </Modal>
  );
}

function CardTag({ c }: { c: EvalCard }) {
  return c.submitted ? <Tag color="green">ثبت نهایی</Tag> : c.filled > 0 ? <Tag color="gold">پیش‌نویس</Tag> : <Tag>شروع‌نشده</Tag>;
}

/** Project cards of the evaluation: one per project the person leads (the head sees every lead's cards). */
export function EvaluationCards({ personId, head }: { personId: string; head: boolean }) {
  const { accessToken } = useAuth();
  const [cards, setCards] = useState<EvalCard[] | null>(null);
  const [error, setError] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const navigate = useNavigate();
  const load = useCallback(() => {
    apiRequest<EvalCard[]>(`/center/evaluation/cards/${personId}`, accessToken).then(setCards).catch((r: unknown) => { setCards([]); setError(r instanceof Error ? r.message : "بارگذاری انجام نشد."); });
  }, [personId, accessToken]);
  useEffect(() => { load(); }, [load]);

  if (error) return <Alert type="error" showIcon message={error} />;
  if (!cards) return <div className="data-state"><Spin /></div>;
  return (
    <>
      <Text type="secondary">{head ? "کارت ارزشیابی ارزیابانِ همهٔ پروژه‌ها (برای مشاهده). هر سرارزیاب با ورود به نام خود کارت‌های پروژه‌های خودش را تکمیل می‌کند." : "برای هر پروژه‌ای که سرارزیاب آن هستید یک کارت دارید؛ ارزشیابی ارزیابان را در آن ثبت کنید. کارت‌های ثبت‌شده در پروفایل شما نگهداری می‌شوند."}</Text>
      {cards.length === 0 ? <Empty style={{ marginTop: 24 }} description="پروژه‌ای برای ارزشیابی ارزیابان ندارید." /> : (
        <div className="eval-cards">
          {cards.map((c) => (
            <Card key={c.projectId} size="small" className="eval-card" title={<Space wrap>{c.title}</Space>} extra={<CardTag c={c} />}>
              <Space direction="vertical" size={4} style={{ width: "100%" }}>
                <Text type="secondary">{c.organizationName} · {c.code} · {STATUS_FA[c.status] ?? c.status}</Text>
                {head && <Text>سرارزیاب: <b>{c.leadName}</b></Text>}
                <Progress size="small" percent={c.total ? Math.round((c.filled / c.total) * 100) : 0} format={() => `${toFa(c.filled)} از ${toFa(c.total)} ارزیاب`} />
                <Text>میانگین امتیاز: <b>{fa(c.avg)}</b></Text>
                <Button type={c.leadId === personId && !c.submitted ? "primary" : "default"} icon={c.leadId === personId ? <FormOutlined /> : <EyeOutlined />} onClick={() => (c.leadId === personId ? navigate(`/evaluation/${c.projectId}`) : setOpen(c.projectId))}>
                  {c.leadId === personId ? (c.submitted ? "مشاهده و ویرایش" : "ارزشیابی ارزیابان") : "مشاهده"}
                </Button>
              </Space>
            </Card>
          ))}
        </div>
      )}
      {open && <EvaluationModal projectId={open} actorId={personId} onClose={() => setOpen(null)} onSaved={load} />}
    </>
  );
}

/** The repository of one lead assessor's evaluation history, shown inside the profile. */
export function EvaluationHistory({ items, viewerId }: { items: EvalCard[]; viewerId: string }) {
  const [open, setOpen] = useState<string | null>(null);
  const columns: ColumnsType<EvalCard> = [
    { title: "پروژه", dataIndex: "title" }, { title: "سازمان", dataIndex: "organizationName" },
    { title: "وضعیت پروژه", render: (_: unknown, c) => STATUS_FA[c.status] ?? c.status },
    { title: "ارزیابان امتیازدهی‌شده", render: (_: unknown, c) => `${toFa(c.filled)} از ${toFa(c.total)}` },
    { title: "میانگین", render: (_: unknown, c) => fa(c.avg) },
    { title: "وضعیت کارت", render: (_: unknown, c) => <CardTag c={c} /> },
    { title: "آخرین تغییر", render: (_: unknown, c) => dateFa(c.updatedAt) },
    { title: "", render: (_: unknown, c) => <Button size="small" icon={<EyeOutlined />} onClick={() => setOpen(c.projectId)}>مشاهده</Button> },
  ];
  return (
    <>
      <Title level={5} style={{ marginTop: 0 }}>مخزن سوابق ارزشیابی</Title>
      {items.length ? <Table rowKey="projectId" size="small" pagination={false} scroll={{ x: 760 }} columns={columns} dataSource={items} />
        : <Empty description="هنوز کارت ارزشیابی‌ای برای این سرارزیاب ثبت نشده است." />}
      {open && <EvaluationModal projectId={open} actorId={viewerId} onClose={() => setOpen(null)} />}
    </>
  );
}
