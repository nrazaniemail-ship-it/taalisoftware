import { useMemo, useState } from "react";
import { Button, Empty, Space, Tag, Typography } from "antd";
import { LeftOutlined, LoginOutlined, LogoutOutlined, RightOutlined } from "@ant-design/icons";
import { JALALI_MONTHS, JALALI_WEEKDAYS, jalaliMonthLength, jalaliMonthStartColumn, jalaliOf } from "../../lib/jalali";

const { Text } = Typography;
export interface LoginEvent { at: string; kind: "login" | "logout" }

const fa = (n: number | string) => String(n).replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[Number(d)]!);
const timeFmt = new Intl.DateTimeFormat("fa-IR", { hour: "2-digit", minute: "2-digit" });
const dayKey = (jy: number, jm: number, jd: number) => `${jy}-${jm}-${jd}`;

/** Monthly Jalali calendar (Saturday first) marking the days with sign-ins; selecting a day lists its times. */
export default function LoginCalendar({ events }: { events: LoginEvent[] }) {
  const byDay = useMemo(() => {
    const map = new Map<string, LoginEvent[]>();
    for (const e of events) {
      const [jy, jm, jd] = jalaliOf(new Date(e.at));
      const key = dayKey(jy, jm, jd);
      map.set(key, [...(map.get(key) ?? []), e]);
    }
    return map;
  }, [events]);

  const start = useMemo(() => jalaliOf(events.length ? new Date(events[0]!.at) : new Date()), [events]);
  const [month, setMonth] = useState<[number, number]>([start[0], start[1]]);
  const [selected, setSelected] = useState<string | null>(null);
  const [jy, jm] = month;
  const length = jalaliMonthLength(jy, jm), offset = jalaliMonthStartColumn(jy, jm);
  const today = jalaliOf(new Date());
  const step = (d: number) => { const n = jm + d; setSelected(null); setMonth(n < 1 ? [jy - 1, 12] : n > 12 ? [jy + 1, 1] : [jy, n]); };
  const cells: (number | null)[] = [...Array<null>(offset).fill(null), ...Array.from({ length }, (_, i) => i + 1)];
  const chosen = selected ? (byDay.get(selected) ?? []) : [];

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
          const key = dayKey(jy, jm, d), list = byDay.get(key) ?? [];
          const isToday = today[0] === jy && today[1] === jm && today[2] === d;
          return (
            <button key={key} type="button" role="gridcell" className={`cal-cell${list.length ? " has" : ""}${isToday ? " today" : ""}${selected === key ? " sel" : ""}`}
              aria-label={`${fa(d)} ${JALALI_MONTHS[jm - 1]}${list.length ? `، ${fa(list.length)} رویداد` : ""}`} onClick={() => setSelected(key)}>
              <span>{fa(d)}</span>{list.length > 0 && <i className="cal-dot">{fa(list.length)}</i>}
            </button>
          );
        })}
      </div>
      <div style={{ marginTop: 12 }}>
        {selected === null ? <Text type="secondary">روی یک روز علامت‌دار بزنید تا ساعت ورود و خروج را ببینید.</Text>
          : chosen.length === 0 ? <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="در این روز ورود یا خروجی ثبت نشده است." />
          : <Space wrap>{chosen.slice().reverse().map((e) => (
            <Tag key={e.at + e.kind} icon={e.kind === "login" ? <LoginOutlined /> : <LogoutOutlined />} color={e.kind === "login" ? "green" : "default"}>{e.kind === "login" ? "ورود" : "خروج"} {timeFmt.format(new Date(e.at))}</Tag>
          ))}</Space>}
      </div>
    </div>
  );
}
