import { useMemo, useState } from "react";
import { Button, Empty, Space, Tag, Typography } from "antd";
import { EditOutlined, LeftOutlined, LoginOutlined, LogoutOutlined, RightOutlined } from "@ant-design/icons";
import { useNavigate } from "react-router";
import { JALALI_MONTHS, JALALI_WEEKDAYS, jalaliMonthLength, jalaliMonthStartColumn, jalaliOf } from "../../lib/jalali";

const { Text } = Typography;
export interface LoginEvent { at: string; kind: "login" | "logout" }
/** Something the person edited: «title» is the project or section, «chip» the step or page it leads to. */
export interface CalendarEdit { at: string; title: string; href?: string; chip?: { label: string; href: string }; text?: string }

const fa = (n: number | string) => String(n).replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[Number(d)]!);
const timeFmt = new Intl.DateTimeFormat("fa-IR", { hour: "2-digit", minute: "2-digit" });
const dayKey = (jy: number, jm: number, jd: number) => `${jy}-${jm}-${jd}`;

/** Monthly Jalali calendar (Saturday first) marking the days with sign-ins; selecting a day lists its times. */
export default function LoginCalendar({ events, edits = [] }: { events: LoginEvent[]; edits?: CalendarEdit[] }) {
  const navigate = useNavigate();
  const byDay = useMemo(() => {
    const map = new Map<string, LoginEvent[]>();
    for (const e of events) {
      const [jy, jm, jd] = jalaliOf(new Date(e.at));
      const key = dayKey(jy, jm, jd);
      map.set(key, [...(map.get(key) ?? []), e]);
    }
    return map;
  }, [events]);

  const editsByDay = useMemo(() => {
    const map = new Map<string, CalendarEdit[]>();
    for (const e of edits) {
      const [jy, jm, jd] = jalaliOf(new Date(e.at));
      const key = dayKey(jy, jm, jd);
      map.set(key, [...(map.get(key) ?? []), e]);
    }
    return map;
  }, [edits]);
  const first = events[0]?.at ?? edits[0]?.at;
  const start = useMemo(() => jalaliOf(first ? new Date(first) : new Date()), [first]);
  const [month, setMonth] = useState<[number, number]>([start[0], start[1]]);
  const [selected, setSelected] = useState<string | null>(null);
  const [jy, jm] = month;
  const length = jalaliMonthLength(jy, jm), offset = jalaliMonthStartColumn(jy, jm);
  const today = jalaliOf(new Date());
  const step = (d: number) => { const n = jm + d; setSelected(null); setMonth(n < 1 ? [jy - 1, 12] : n > 12 ? [jy + 1, 1] : [jy, n]); };
  const cells: (number | null)[] = [...Array<null>(offset).fill(null), ...Array.from({ length }, (_, i) => i + 1)];
  const chosen = selected ? (byDay.get(selected) ?? []) : [];
  const chosenEdits = selected ? (editsByDay.get(selected) ?? []) : [];
  // edits of one day grouped by project / section: the title once, each step or page as a button
  const groups = useMemo(() => {
    type Group = { title: string; href?: string; chips: Map<string, { label: string; href: string }>; texts: string[] };
    const g = new Map<string, Group>();
    for (const e of chosenEdits) {
      const cur: Group = g.get(e.title) ?? { title: e.title, href: e.href, chips: new Map<string, { label: string; href: string }>(), texts: [] };
      if (e.chip) cur.chips.set(e.chip.href, e.chip);
      if (e.text && !cur.texts.includes(e.text)) cur.texts.push(e.text);
      g.set(e.title, cur);
    }
    return [...g.values()];
  }, [chosenEdits]);

  return (
    <div className="login-calendar">
      <Space style={{ width: "100%", justifyContent: "space-between", marginBottom: 8 }}>
        <Button size="small" icon={<RightOutlined />} aria-label="ماه قبل" onClick={() => step(-1)} />
        <Text strong aria-live="polite">{JALALI_MONTHS[jm - 1]} {fa(jy)}</Text>
        <Button size="small" icon={<LeftOutlined />} aria-label="ماه بعد" onClick={() => step(1)} />
      </Space>
      <div className="cal-grid" role="grid" aria-label={`تقویم ${JALALI_MONTHS[jm - 1]} ${fa(jy)}`}>
        {JALALI_WEEKDAYS.map((w) => <div key={w} className="cal-head" role="columnheader">{w}</div>)}
        {cells.map((d, i) => {
          if (d === null) return <div key={`b${i}`} className="cal-cell blank" />;
          const key = dayKey(jy, jm, d), list = byDay.get(key) ?? [], ed = editsByDay.get(key) ?? [];
          const isToday = today[0] === jy && today[1] === jm && today[2] === d;
          return (
            <button key={key} type="button" role="gridcell" className={`cal-cell${list.length || ed.length ? " has" : ""}${isToday ? " today" : ""}${selected === key ? " sel" : ""}`}
              aria-label={`${fa(d)} ${JALALI_MONTHS[jm - 1]}${list.length ? `، ${fa(list.length)} رویداد` : ""}${ed.length ? "، ویرایش" : ""}`} onClick={() => setSelected(key)}>
              <span>{fa(d)}</span>{list.length > 0 && <i className="cal-dot">{fa(list.length)}</i>}{ed.length > 0 && <em className="cal-edit">ویرایش</em>}
            </button>
          );
        })}
      </div>
      <div style={{ marginTop: 12 }}>
        {selected === null ? <Text type="secondary">روی یک روز علامت‌دار بزنید تا ساعت ورود و خروج و ویرایش‌ها را ببینید.</Text>
          : chosen.length === 0 && groups.length === 0 ? <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="در این روز ورود، خروج یا ویرایشی ثبت نشده است." />
          : <Space direction="vertical" size={10} style={{ width: "100%" }}>
            {chosen.length > 0 && <Space wrap>{chosen.slice().reverse().map((e) => (
              <Tag key={e.at + e.kind} icon={e.kind === "login" ? <LoginOutlined /> : <LogoutOutlined />} color={e.kind === "login" ? "green" : "default"}>{e.kind === "login" ? "ورود" : "خروج"} {timeFmt.format(new Date(e.at))}</Tag>
            ))}</Space>}
            {groups.length > 0 && <div className="cal-edits" aria-label="ویرایش‌های این روز">
              <Text strong><EditOutlined /> ویرایش‌های این روز</Text>
              {groups.map((g) => (
                <div key={g.title} className="cal-edit-group">
                  {g.href ? <Button type="link" style={{ padding: 0 }} onClick={() => navigate(g.href!)}>{g.title}</Button> : <Text strong>{g.title}</Text>}
                  <Space wrap size={[4, 4]} style={{ marginInlineStart: 8 }}>{[...g.chips.values()].map((c) => <Button key={c.href} size="small" onClick={() => navigate(c.href)}>{c.label}</Button>)}</Space>
                  {g.texts.map((t) => <div key={t}><Text type="secondary" className="table-subtext">{t}</Text></div>)}
                </div>
              ))}
            </div>}
          </Space>}
      </div>
    </div>
  );
}
