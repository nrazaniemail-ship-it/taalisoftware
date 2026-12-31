import type { ReactNode } from "react";
import { Button, Card, Typography } from "antd";
import { CheckOutlined } from "@ant-design/icons";
import { useNavigate } from "react-router";

const { Text, Title } = Typography;
const fa = (v: number) => v.toLocaleString("fa-IR");

export interface HeroAction { label: string; to: string; primary?: boolean }

/** Welcome banner on the dashboards; its colour follows the environment (Center = blue, Club = amber). */
export function HeroBanner({ title, subtitle, actions }: { title: string; subtitle: string; actions: HeroAction[] }) {
  const navigate = useNavigate();
  return (
    <section className="dash-hero" aria-label={title}>
      <div className="dash-hero-text">
        <Title level={3} className="dash-hero-title">{title}</Title>
        <Text className="dash-hero-sub">{subtitle}</Text>
        <div className="dash-hero-actions">
          {actions.map((a) => <Button key={a.to} size="large" type={a.primary ? "primary" : "default"} onClick={() => navigate(a.to)}>{a.label}</Button>)}
        </div>
      </div>
      <svg className="dash-hero-art" viewBox="0 0 220 110" aria-hidden="true" focusable="false">
        <path d="M0 110 L60 52 L95 80 L150 20 L220 110 Z" fill="currentColor" opacity=".16" />
        <path d="M30 110 L90 62 L125 88 L170 40 L220 110 Z" fill="currentColor" opacity=".24" />
        <path d="M150 20 V4 L168 10 L150 16" fill="currentColor" opacity=".6" />
      </svg>
    </section>
  );
}

export interface Stage { label: string; count: number; /** done = finished stage (green tick) */ done?: boolean; hint?: string }

/** Horizontal «نقشهٔ راه فرایند»: one circle per stage with the number of items in it. */
export function ProcessRoadmap({ title, stages, extra }: { title: string; stages: Stage[]; extra?: ReactNode }) {
  return (
    <Card title={title} extra={extra} className="content-card">
      <ol className="dash-road" aria-label={title}>
        {stages.map((s, i) => (
          <li key={s.label} className={`dash-road-step${s.done ? " done" : s.count > 0 ? " active" : ""}`}>
            <span className="dash-road-dot" aria-hidden="true">{s.done && s.count > 0 ? <CheckOutlined /> : fa(i + 1)}</span>
            <strong>{s.label}</strong>
            <Text type="secondary">{fa(s.count)}{s.hint ? ` ${s.hint}` : ""}</Text>
          </li>
        ))}
      </ol>
    </Card>
  );
}

export interface DonutPart { label: string; value: number; color: string }

/** Pure-CSS donut (no chart dependency): the first part is the one shown as the headline percent. */
export function StatusDonut({ title, parts, caption }: { title: string; parts: DonutPart[]; caption: string }) {
  const total = parts.reduce((t, p) => t + p.value, 0);
  let acc = 0;
  const stops = total === 0 ? "var(--border) 0 100%" : parts.filter((p) => p.value > 0).map((p) => { const from = (acc / total) * 100; acc += p.value; return `${p.color} ${from}% ${(acc / total) * 100}%`; }).join(",");
  const head = total === 0 ? 0 : Math.round(((parts[0]?.value ?? 0) / total) * 100);
  return (
    <Card title={title} className="content-card">
      <div className="dash-donut-wrap">
        <div className="dash-donut" role="img" aria-label={`${title}: ${fa(head)}٪ ${parts[0]?.label ?? ""}`} style={{ background: `conic-gradient(${stops})` }}>
          <div className="dash-donut-hole"><strong>{fa(head)}٪</strong><small>{caption}</small></div>
        </div>
        <ul className="dash-legend">
          {parts.map((p) => <li key={p.label}><i style={{ background: p.color }} /> <span>{p.label}</span><b>{fa(p.value)}</b></li>)}
        </ul>
      </div>
    </Card>
  );
}

export interface QuickItem { label: string; to: string; icon: ReactNode }

/** Big tiles for the things people do most. */
export function QuickActions({ title, items }: { title: string; items: QuickItem[] }) {
  const navigate = useNavigate();
  return (
    <Card title={title} className="content-card">
      <div className="dash-quick">
        {items.map((q) => (
          <button key={q.to} type="button" className="dash-quick-tile" onClick={() => navigate(q.to)}>
            <span className="dash-quick-icon" aria-hidden="true">{q.icon}</span>{q.label}
          </button>
        ))}
      </div>
    </Card>
  );
}
