import { useState, type SyntheticEvent } from "react";
import { Spin } from "antd";

/** Hides the old app's own header, bottom menu and "back" link: the portal menu replaces them. */
const EMBED_CSS = `
header, body > nav, a[href="../"] { display: none !important; }
main.w { max-width: 1100px !important; padding: 12px 14px 90px !important; }
html[data-nav] main.w { padding: 12px 14px 90px !important; }
`;

/** Shows one section of the old (single-file) app inside the portal workspace. */
export default function LegacyFrame({ section, title, hide = [], center = false, height }: { section: string; title: string; hide?: string[]; center?: boolean; height?: number | string }) {
  const [loading, setLoading] = useState(true);
  const src = `${import.meta.env.BASE_URL}legacy-taali/index.html${center ? "?center=1" : ""}#${section}`;

  const onLoad = (e: SyntheticEvent<HTMLIFrameElement>) => {
    try {
      const doc = e.currentTarget.contentDocument;
      if (doc) {
        const style = doc.createElement("style");
        style.textContent = EMBED_CSS + hide.map((s) => `${s} { display: none !important; }`).join("\n");
        doc.head.appendChild(style);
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
        style={{ width: "100%", height: height ?? "calc(100vh - 250px)", minHeight: 520, border: 0, borderRadius: 12, background: "#fff" }}
      />
    </div>
  );
}
