import { useState, type SyntheticEvent } from "react";
import { Spin } from "antd";
import { LEGACY_THEME_CSS } from "../lib/legacyTheme";

/** Hides the old app's own header, bottom menu and "back" link: the portal menu replaces them. */
const EMBED_CSS = `
header, body > nav, a[href="../"] { display: none !important; }
main.w { max-width: 1100px !important; padding: 12px 14px 90px !important; }
html[data-nav] main.w { padding: 12px 14px 90px !important; }
`;

/** Shows one section of the old (single-file) app inside the portal workspace. */
export default function LegacyFrame({ section, title, hide = [], center = false, height, query, onNavigate }: { section: string; title: string; hide?: string[]; center?: boolean; height?: number | string; query?: Record<string, string>; onNavigate?: (hash: string) => void }) {
  const [loading, setLoading] = useState(true);
  const params = new URLSearchParams(query ?? {});
  if (center) params.set("center", "1");
  const qs = params.toString();
  const src = `${import.meta.env.BASE_URL}legacy-taali/index.html${qs ? `?${qs}` : ""}#${section}`;

  const onLoad = (e: SyntheticEvent<HTMLIFrameElement>) => {
    try {
      const doc = e.currentTarget.contentDocument;
      if (doc) {
        const style = doc.createElement("style");
        style.textContent = EMBED_CSS + LEGACY_THEME_CSS + hide.map((s) => `${s} { display: none !important; }`).join("\n");
        doc.head.appendChild(style);
        // text on the accent colour must stay readable for any palette
        const win = e.currentTarget.contentWindow, root = doc.documentElement;
        if (win) {
          const fix = () => {
            const m = /^#([0-9a-f]{6})$/i.exec(win.getComputedStyle(root).getPropertyValue("--acc").trim());
            if (!m) return;
            const n = parseInt(m[1]!, 16), lum = (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
            const val = lum > 0.62 ? "#1a1405" : "#fff";
            if (root.style.getPropertyValue("--on") !== val) root.style.setProperty("--on", val, "important");
          };
          fix();
          new (win as Window & typeof globalThis).MutationObserver(fix).observe(root, { attributes: true, attributeFilter: ["style"] });
          if (onNavigate) win.addEventListener("hashchange", () => onNavigate(win.location.hash.replace(/^#/, "")));
        }
      }
    } catch { /* cross-origin: leave the old layout as it is */ }
    setLoading(false);
  };

  return (
    <div style={{ position: "relative" }}>
      {loading && <div style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center" }}><Spin size="large" /></div>}
      <iframe
        key={section}
        title={title}
        src={src}
        onLoad={onLoad}
        style={{ width: "100%", height: height ?? "calc(100vh - 250px)", minHeight: 520, border: 0, background: "transparent" }}
      />
    </div>
  );
}
