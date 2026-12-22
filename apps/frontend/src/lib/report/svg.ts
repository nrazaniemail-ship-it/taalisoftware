import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import ResultChart from "../../components/ResultChart";
import type { Point } from "../legacyDeclData";

/** Indicator chart as an SVG data URI (used in PDF / Word reports). */
export function chartDataUri(pts: Point[], keyIndicator: boolean, width = 300, height = 180): string {
  let svg = renderToStaticMarkup(createElement(ResultChart, { pts, keyIndicator, width, height }));
  svg = svg.replace("<svg ", `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" `).replace(/style="[^"]*"/, "");
  return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
}
