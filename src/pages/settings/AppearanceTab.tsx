import { useEffect, useState } from "react";
import { Button, Card, Form, InputNumber, Popconfirm, Radio, Select, Slider, Space, Switch, Typography, Upload, message } from "antd";
import { ArrowDownOutlined, ArrowUpOutlined } from "@ant-design/icons";
import { FONT_SPECS, LAYERS, PALETTES, readP, setP } from "../../lib/legacySettings";
import { deleteUserFont, ensureGoogleFont, fontKey, importFonts } from "../../lib/legacyFonts";
import { familyOf, fontOptions, useUserFonts } from "../../lib/useUserFonts";

const { Text, Paragraph } = Typography;

/** رنگ زمینه، پوسته، قلم، دکمه‌های شناور و چیدمان لایه‌ها. */
export default function AppearanceTab() {
  const [, bump] = useState(0);
  const [api, holder] = message.useMessage();
  const { fonts, reload } = useUserFonts();
  const p = readP();
  useEffect(() => { ensureGoogleFont(p.font, FONT_SPECS[p.font]); }, [p.font]);
  const set = (path: string, v: unknown) => { setP(path, v); bump((n) => n + 1); };
  const move = (i: number, d: number) => {
    const o: string[] = [...p.order]; const j = i + d;
    if (j < 0 || j >= o.length) return;
    [o[i], o[j]] = [o[j], o[i]]; set("order", o);
  };
  const fam = familyOf(p.font, fonts) ?? familyOf("vazir", fonts);
  const clearUses = (key: string) => { if (readP().font === key) setP("font", "vazir"); (["f1", "f2", "f3"] as const).forEach((k) => { if (readP().hd[k] === key) setP("hd." + k, ""); }); };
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
        <Form layout="vertical">
          <Form.Item label="نوع قلم"><Select style={{ maxWidth: 320 }} value={p.font} onChange={(v) => set("font", v)} options={fontOptions(fonts)} /></Form.Item>
          <Form.Item label="اندازه متن (پیکسل، ۱۱ تا ۲۴)">
            <Space style={{ width: "100%" }} wrap>
              <Slider style={{ width: 240 }} min={11} max={24} step={0.5} value={+p.px || 15} onChange={(v) => set("px", v)} />
              <InputNumber min={11} max={24} step={0.5} value={+p.px || 15} onChange={(v) => v && set("px", v)} />
              <Button onClick={() => set("px", 15)}>↩ پیش‌فرض (۱۵)</Button>
            </Space>
          </Form.Item>
        </Form>
        <Paragraph style={{ fontFamily: fam, fontSize: +p.px || 15 }}>نمونه متن فارسی: تعالی سازمانی ۱۲۳۴۵۶۷۸۹۰ — امتیاز کل پروژه ارزیابی</Paragraph>
        <Paragraph strong style={{ margin: "12px 0 4px" }}>افزودن فونت از فایل</Paragraph>
        <Paragraph type="secondary" style={{ margin: "0 0 8px" }}>فایل zip فونت فارسی یا فایل‌های ttf / otf / woff را انتخاب کنید. فونت‌ها در همین مرورگر ذخیره می‌شوند و در برنامه، PDF و چاپ قابل‌استفاده‌اند (در Word باید همان فونت روی رایانه نصب باشد).</Paragraph>
        <Upload multiple accept=".zip,.ttf,.otf,.woff,.woff2" showUploadList={false} beforeUpload={(_, list) => { if (_ === list[0]) onImport(list as unknown as File[]); return false; }}><Button>افزودن فونت</Button></Upload>
        {fonts.length > 0 && <div style={{ marginTop: 12 }}>
          {fonts.map((f) => (
            <Space key={f.id} style={{ display: "flex", marginBottom: 4 }}>
              <span style={{ fontFamily: familyOf(fontKey(f.id), fonts), minWidth: 220, display: "inline-block" }}>{f.label} — نمونه متن فارسی ۱۲۳</span>
              <Popconfirm title="این فونت حذف شود؟" okText="حذف" cancelText="انصراف" onConfirm={() => { void deleteUserFont(f.id, clearUses).then(async () => { await reload(); bump((n) => n + 1); }); }}><Button size="small" danger>حذف</Button></Popconfirm>
            </Space>
          ))}
        </div>}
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
      <Card className="content-card" title="چیدمان نمایش لایه‌ها">
        <Radio.Group value={p.chips} onChange={(e) => set("chips", e.target.value)} optionType="button" options={[{ value: "h", label: "افقی" }, { value: "v", label: "آبشاری عمودی" }]} />
        <Paragraph type="secondary" style={{ margin: "12px 0 6px" }}>ترتیب لایه‌های داشبورد</Paragraph>
        {(p.order as string[]).map((k, i) => (
          <Space key={k} style={{ display: "flex", marginBottom: 4 }}>
            <Text style={{ minWidth: 140, display: "inline-block" }}>{LAYERS[k] ?? k}</Text>
            <Button size="small" icon={<ArrowUpOutlined />} aria-label="بالا" disabled={i === 0} onClick={() => move(i, -1)} />
            <Button size="small" icon={<ArrowDownOutlined />} aria-label="پایین" disabled={i === p.order.length - 1} onClick={() => move(i, 1)} />
          </Space>
        ))}
      </Card>
    </Space>
  );
}
