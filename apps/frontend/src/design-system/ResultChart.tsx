import type { Point } from "../lib/legacyDeclData";

const num = (v: string) => (v === "" || Number.isNaN(Number(v)) ? null : Number(v));

/** Bar (actual) + line (target) chart of one result indicator; same look as the old app. */
export default function ResultChart({ pts, keyIndicator, width = 300, height = 180 }: { pts: Point[]; keyIndicator?: boolean; width?: number; height?: number }) {
  const W = width, H = height;
  const P = pts.filter((q) => q.y !== "" || q.a !== "" || q.t !== "");
  const vs = P.flatMap((q) => [num(q.a), num(q.t)]).filter((v): v is number => v !== null);
  const font = "Vazirmatn,Tahoma,sans-serif";
  if (!vs.length) {
    return <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="نمودار خالی" style={{ width: "100%", maxWidth: W }}><rect width={W} height={H} fill="#fff" /><text x={W / 2} y={H / 2} textAnchor="middle" fontSize="13" fill="#888" fontFamily={font}>داده‌ای ثبت نشده است</text></svg>;
  }
  const mx = Math.max(...vs), mn = Math.min(...vs), rg = mx - mn;
  let lo = 0;
  if (mn > 0 && rg < mx * 0.4) lo = Math.max(0, Math.floor((mn - rg * 0.8 - 1) / 10) * 10);
  const hi = Math.ceil((mx + rg * 0.1 + 1) / 10) * 10 || 10;
  const L0 = 34, R0 = 8, T0 = 22, B0 = 50, iw = W - L0 - R0, ih = H - T0 - B0, sl = iw / P.length, bw = Math.min(34, sl * 0.5);
  const y = (v: number) => T0 + ih - ((v - lo) / (hi - lo)) * ih;
  const col = keyIndicator ? "#f59e0b" : "#1f5fd6";
  const line: [number, number][] = [];
  const ly = H - 12, x0 = W / 2 - 86, x1 = x0 + 98;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="نمودار عملکرد و هدف" fontFamily={font} style={{ width: "100%", maxWidth: W }}>
      <rect width={W} height={H} fill="#fff" />
      {[0, 1, 2, 3].map((k) => { const v = lo + ((hi - lo) * k) / 3, yy = y(v); return <g key={k}><line x1={L0} x2={W - R0} y1={yy} y2={yy} stroke="#e5e7eb" /><text x={L0 - 4} y={yy + 3} textAnchor="end" fontSize="9" fill="#222">{Math.round(v)}</text></g>; })}
      {P.map((q, i) => {
        const cx = L0 + sl * (i + 0.5), a = num(q.a), t = num(q.t);
        if (t !== null) line.push([cx, y(t)]);
        return <g key={i}>
          {a !== null && <><rect x={cx - bw / 2} y={y(a)} width={bw} height={T0 + ih - y(a)} fill={col} /><text x={cx} y={y(a) - 4} textAnchor="middle" fontSize="10" fontWeight="700" fill="#111">{a}</text></>}
          <text x={cx} y={T0 + ih + 14} textAnchor="middle" fontSize="10" fill="#111">{q.y}</text>
        </g>;
      })}
      {line.length > 0 && <><polyline points={line.map((p) => p.join(",")).join(" ")} fill="none" stroke="#e11d1d" strokeWidth="2" />{line.map((p, i) => <circle key={i} cx={p[0]} cy={p[1]} r="2.6" fill="#e11d1d" />)}</>}
      <rect x={x0} y={ly - 7} width="26" height="9" fill={col} /><text x={x0 + 54} y={ly + 1} textAnchor="middle" fontSize="10" fill="#111">عملکرد</text>
      <line x1={x1} x2={x1 + 26} y1={ly - 2} y2={ly - 2} stroke="#e11d1d" strokeWidth="2" /><text x={x1 + 54} y={ly + 1} textAnchor="middle" fontSize="10" fill="#111">هدف</text>
    </svg>
  );
}
