/** Radar chart of the seven criteria (values are percentages 0..100). */
export default function RadarChart({ labels, values, size = 300 }: { labels: string[]; values: number[]; size?: number }) {
  const n = values.length, cx = size / 2, cy = size / 2, R0 = size * 0.317;
  const pt = (k: number, p: number): [number, number] => { const a = -Math.PI / 2 + (2 * Math.PI * k) / n; return [cx + ((R0 * p) / 100) * Math.cos(a), cy + ((R0 * p) / 100) * Math.sin(a)]; };
  const poly = (f: (k: number) => number) => values.map((_, k) => pt(k, f(k)).map((v) => v.toFixed(1)).join(",")).join(" ");
  return (
    <svg viewBox={`0 0 ${size} ${size}`} role="img" aria-label="نمودار رادار (RADAR) معیارها" style={{ width: "100%", height: "auto", display: "block", maxWidth: 380, margin: "auto" }} fontFamily="Vazirmatn,Tahoma,sans-serif">
      {[25, 50, 75, 100].map((r) => <polygon key={r} points={poly(() => r)} fill="none" stroke="#d1d5db" />)}
      {values.map((_, k) => { const [x, y] = pt(k, 100), [lx, ly] = pt(k, 120); return <g key={k}><line x1={cx} y1={cy} x2={x} y2={y} stroke="#d1d5db" /><text x={lx} y={ly + 3} textAnchor="middle" fontSize="10" fill="currentColor">{labels[k]}</text></g>; })}
      <polygon points={poly((k) => Math.max(0, Math.min(100, values[k] ?? 0)))} fill="var(--ant-color-primary, #1f5fd6)" fillOpacity={0.35} stroke="var(--ant-color-primary, #1f5fd6)" strokeWidth={2} />
      {values.map((v, k) => { const [x, y] = pt(k, Math.max(0, Math.min(100, v))); return <circle key={k} cx={x} cy={y} r={3} fill="var(--ant-color-primary, #1f5fd6)" />; })}
    </svg>
  );
}
