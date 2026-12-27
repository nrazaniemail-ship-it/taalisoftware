import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import ResultChart from "../../design-system/ResultChart";
import type { Point } from "../legacyDeclData";

/** Indicator chart as an SVG data URI (used in PDF / Word reports). */
export function chartDataUri(pts: Point[], keyIndicator: boolean, width = 300, height = 180): string {
  let svg = renderToStaticMarkup(createElement(ResultChart, { pts, keyIndicator, width, height }));
  svg = svg.replace("<svg ", `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" `).replace(/style="[^"]*"/, "");
  return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
}

/** Radar as a standalone SVG data URI for reports (no CSS variables). */
export function radarDataUri(labels: string[], values: number[], size = 420): string {
  const n = values.length, cx = size / 2, cy = size / 2, R0 = size * 0.3;
  const pt = (k: number, p: number): [number, number] => { const a = -Math.PI / 2 + (2 * Math.PI * k) / n; return [cx + ((R0 * p) / 100) * Math.cos(a), cy + ((R0 * p) / 100) * Math.sin(a)]; };
  const poly = (f: (k: number) => number) => values.map((_, k) => pt(k, f(k)).map((v) => v.toFixed(1)).join(",")).join(" ");
  let s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" font-family="Tahoma,sans-serif"><rect width="${size}" height="${size}" fill="#fff"/>`;
  [25, 50, 75, 100].forEach((r) => { s += `<polygon points="${poly(() => r)}" fill="none" stroke="#bbb"/>`; });
  values.forEach((_, k) => { const [x, y] = pt(k, 100), [lx, ly] = pt(k, 124); s += `<line x1="${cx}" y1="${cy}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" stroke="#bbb"/><text x="${lx.toFixed(1)}" y="${(ly - 2).toFixed(1)}" text-anchor="middle" font-size="12" font-weight="bold">${labels[k]}</text><text x="${lx.toFixed(1)}" y="${(ly + 12).toFixed(1)}" text-anchor="middle" font-size="11">${Math.round(values[k] ?? 0)}%</text>`; });
  s += `<polygon points="${poly((k) => Math.max(0, Math.min(100, values[k] ?? 0)))}" fill="#1f3a8a" fill-opacity="0.28" stroke="#1f3a8a" stroke-width="2.5"/></svg>`;
  return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(s);
}
