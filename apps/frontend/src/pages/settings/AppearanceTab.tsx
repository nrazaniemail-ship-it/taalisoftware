import { useEffect, useState } from "react";
import { Button, Card, Dropdown, InputNumber, Modal, Radio, Select, Space, Switch, Typography, Upload, message } from "antd";
import { DeleteOutlined, DownOutlined } from "@ant-design/icons";
import { FONT_SPECS, PALETTES, readP, setP } from "../../lib/legacySettings";
import { deleteUserFont, ensureGoogleFont, fontKey, importFonts } from "../../lib/legacyFonts";
import { DASHBOARD_STYLES, normalizeDashboardStyle } from "../../lib/dashboardStyle";
import { familyOf, fontOptions, useUserFonts } from "../../lib/useUserFonts";

const { Paragraph } = Typography;

/** رنگ زمینه، پوسته، قلم، دکمه‌های شناور و چیدمان لایه‌ها. */
export default function AppearanceTab() {
  const [, bump] = useState(0);
  const [api, holder] = message.useMessage();
  const { fonts, reload } = useUserFonts();
  const p = readP();
  useEffect(() => { ensureGoogleFont(p.font, FONT_SPECS[p.font]); }, [p.font]);
  const set = (path: string, v: unknown) => { setP(path, v); bump((n) => n + 1); };
  const fam = familyOf(p.font, fonts) ?? familyOf("tahoma", fonts);
  const clearUses = (key: string) => { if (readP().font === key) setP("font", "tahoma"); (["f1", "f2", "f3"] as const).forEach((k) => { if (readP().hd[k] === key) setP("hd." + k, ""); }); };
  const onImport = (files: File[]) => { void importFonts(files).then(async (n) => { await reload(); api.info(n ? `${n} فونت اضافه شد.` : "فونت معتبری در فایل پیدا نشد."); }).catch((e: Error) => api.error(e.message)); };
  return (
    <Space direction="vertical" size={16} style={{ width: "100%" }}>
      {holder}
      <Card className="content-card" title="رنگ زمینه برنامه">
        <Radio.Group value={p.theme} onChange={(e) => set("theme", e.target.value)} optionType="button" buttonStyle="solid"
          options={[{ value: "auto", label: "🖥️ خودکار (سیستم)" }, { value: "light", label: "☀️ روشن" }, { value: "dark", label: "🌙 تیره" }]} />
      </Card>
      <Card className="content-card" title="پوسته لایه‌های برنامه">
        <Space wrap>
          {Object.entries(PALETTES).map(([k, [label, color]]) => (
            <Button key={k} type={p.pal === k ? "primary" : "default"} onClick={() => set("pal", k)}>
              <span style={{ display: "inline-block", width: 12, height: 12, borderRadius: 6, background: color, marginInlineEnd: 6 }} />{label}
            </Button>
          ))}
        </Space>
      </Card>
      <Card className="content-card" title="قلم برنامه">
        <Space wrap size={[16, 8]} align="end" style={{ width: "100%" }}>
          <div>
            <div style={{ marginBottom: 4 }}>نوع قلم</div>
            <Select style={{ width: 240, maxWidth: "100%" }} value={p.font} onChange={(v) => set("font", v)} options={fontOptions(fonts)} aria-label="نوع قلم" />
          </div>
          <div>
            <div style={{ marginBottom: 4 }}>اندازه متن (۱۱ تا ۲۴)</div>
            <Space.Compact>
              <InputNumber min={11} max={24} step={0.5} value={+p.px || 15} onChange={(v) => v && set("px", v)} aria-label="اندازه متن" />
              <Button onClick={() => set("px", 15)}>پیش‌فرض ۱۵</Button>
            </Space.Compact>
          </div>
          <Dropdown trigger={["click"]} placement="bottomRight" menu={{ items: [
            { key: "add", label: <Upload multiple accept=".zip,.ttf,.otf,.woff,.woff2" showUploadList={false} beforeUpload={(f, list) => { if (f === list[0]) onImport(list as unknown as File[]); return false; }}><span>➕ افزودن فونت از فایل…</span></Upload> },
            { type: "divider" },
            ...(fonts.length ? fonts.map((f) => ({ key: f.id, label: (
              <Space style={{ display: "flex", justifyContent: "space-between", gap: 16 }}>
                <span style={{ fontFamily: familyOf(fontKey(f.id), fonts) }}>{f.label} — نمونه ۱۲۳</span>
                <DeleteOutlined role="button" tabIndex={0} aria-label={`حذف فونت ${f.label}`} style={{ color: "#cf1322" }} onClick={(e) => { e.stopPropagation(); Modal.confirm({ title: "این فونت حذف شود؟", okText: "حذف", cancelText: "انصراف", onOk: () => deleteUserFont(f.id, clearUses).then(async () => { await reload(); bump((n) => n + 1); }) }); }} />
              </Space>) })) : [{ key: "none", disabled: true, label: "هنوز فونتی اضافه نشده است" }]),
          ] }}><Button>فونت‌های اضافه‌شده ({fonts.length.toLocaleString("fa-IR")}) <DownOutlined /></Button></Dropdown>
        </Space>
        <Paragraph type="secondary" style={{ margin: "8px 0 0", fontSize: 12 }}>فونت‌ها در همین مرورگر ذخیره می‌شوند (zip فونت فارسی یا ttf / otf / woff) و در برنامه، PDF و چاپ قابل‌استفاده‌اند؛ در Word باید روی دستگاه نصب باشند.</Paragraph>
        <Paragraph ellipsis={{ rows: 1 }} style={{ fontFamily: fam, fontSize: +p.px || 15, margin: "8px 0 0" }}>نمونه متن فارسی: تعالی سازمانی ۱۲۳۴۵۶۷۸۹۰ — امتیاز کل پروژه ارزیابی</Paragraph>
      </Card>
      <Card className="content-card" title="دکمه‌های شناور دسترسی سریع">
        <Space direction="vertical">
          <Space><Switch checked={!!p.fab.book} onChange={(v) => set("fab.book", v ? 1 : 0)} /> 📘 کتابچه تعالی</Space>
          <Space><Switch checked={!!p.fab.decl} onChange={(v) => set("fab.decl", v ? 1 : 0)} /> 📄 اظهارنامه تعالی</Space>
          <Radio.Group value={p.fab.side} onChange={(e) => set("fab.side", e.target.value)} optionType="button" options={[{ value: "l", label: "سمت چپ" }, { value: "r", label: "سمت راست" }]} />
        </Space>
      </Card>
      <Card className="content-card" title="چیدمان منوی برنامه">
        <Paragraph type="secondary">جای منوی اصلی در هر دو محیط (مرکز تعالی و باشگاه تعالی سازمان‌ها).</Paragraph>
        <Radio.Group value={p.navw} onChange={(e) => set("navw", e.target.value)} optionType="button" buttonStyle="solid"
          options={[{ value: "r", label: "عمودی راست" }, { value: "l", label: "عمودی چپ" }, { value: "t", label: "افقی بالا" }, { value: "b", label: "افقی پایین" }]} />
      </Card>
      <Card className="content-card" title="سبک داشبورد">
        <Paragraph type="secondary">ظاهر صفحهٔ نخست (داشبورد) در هر دو محیط. داده‌ها یکی است؛ فقط چیدمان و نمایش فرق می‌کند.</Paragraph>
        <Radio.Group className="dash-style-group" value={normalizeDashboardStyle(p.dash)} onChange={(e) => set("dash", e.target.value)} optionType="button" buttonStyle="solid"
          aria-label="سبک داشبورد" options={DASHBOARD_STYLES.map((d) => ({ value: d.value, label: d.label }))} />
        <Paragraph type="secondary" style={{ marginTop: 8, marginBottom: 0 }}>{DASHBOARD_STYLES.find((d) => d.value === normalizeDashboardStyle(p.dash))?.hint}</Paragraph>
      </Card>
    </Space>
  );
}
