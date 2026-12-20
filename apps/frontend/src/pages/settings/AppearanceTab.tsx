import { useState } from "react";
import { Button, Card, Form, InputNumber, Radio, Select, Slider, Space, Switch, Typography } from "antd";
import { ArrowDownOutlined, ArrowUpOutlined } from "@ant-design/icons";
import { FONTS, LAYERS, PALETTES, readP, setP } from "../../lib/legacySettings";

const { Text, Paragraph } = Typography;

/** رنگ زمینه، پوسته، قلم، دکمه‌های شناور و چیدمان لایه‌ها. */
export default function AppearanceTab() {
  const [, bump] = useState(0);
  const p = readP();
  const set = (path: string, v: unknown) => { setP(path, v); bump((n) => n + 1); };
  const move = (i: number, d: number) => {
    const o: string[] = [...p.order]; const j = i + d;
    if (j < 0 || j >= o.length) return;
    [o[i], o[j]] = [o[j], o[i]]; set("order", o);
  };
  const fam = (FONTS[p.font] ?? FONTS.vazir)[1];
  return (
    <Space direction="vertical" size={16} style={{ width: "100%" }}>
      <Card title="رنگ زمینه برنامه">
        <Radio.Group value={p.theme} onChange={(e) => set("theme", e.target.value)} optionType="button" buttonStyle="solid"
          options={[{ value: "auto", label: "🖥️ خودکار (سیستم)" }, { value: "light", label: "☀️ روشن" }, { value: "dark", label: "🌙 تیره" }]} />
      </Card>
      <Card title="پوسته لایه‌های برنامه">
        <Space wrap>
          {Object.entries(PALETTES).map(([k, [label, color]]) => (
            <Button key={k} type={p.pal === k ? "primary" : "default"} onClick={() => set("pal", k)}>
              <span style={{ display: "inline-block", width: 12, height: 12, borderRadius: 6, background: color, marginInlineEnd: 6 }} />{label}
            </Button>
          ))}
        </Space>
      </Card>
      <Card title="قلم برنامه">
        <Form layout="vertical">
          <Form.Item label="نوع قلم"><Select style={{ maxWidth: 320 }} value={FONTS[p.font] ? p.font : "vazir"} onChange={(v) => set("font", v)} options={Object.entries(FONTS).map(([k, [l]]) => ({ value: k, label: l }))} /></Form.Item>
          <Form.Item label="اندازه متن (پیکسل، ۱۱ تا ۲۴)">
            <Space style={{ width: "100%" }} wrap>
              <Slider style={{ width: 240 }} min={11} max={24} step={0.5} value={+p.px || 15} onChange={(v) => set("px", v)} />
              <InputNumber min={11} max={24} step={0.5} value={+p.px || 15} onChange={(v) => v && set("px", v)} />
              <Button onClick={() => set("px", 15)}>↩ پیش‌فرض (۱۵)</Button>
            </Space>
          </Form.Item>
        </Form>
        <Paragraph style={{ fontFamily: fam, fontSize: +p.px || 15 }}>نمونه متن فارسی: تعالی سازمانی ۱۲۳۴۵۶۷۸۹۰ — امتیاز کل پروژه ارزیابی</Paragraph>
        <Text type="secondary">افزودن فونت از فایل در این نسخه پشتیبانی نمی‌شود.</Text>
      </Card>
      <Card title="دکمه‌های شناور دسترسی سریع">
        <Space direction="vertical">
          <Space><Switch checked={!!p.fab.book} onChange={(v) => set("fab.book", v ? 1 : 0)} /> 📘 کتابچه تعالی</Space>
          <Space><Switch checked={!!p.fab.decl} onChange={(v) => set("fab.decl", v ? 1 : 0)} /> 📄 اظهارنامه تعالی</Space>
          <Radio.Group value={p.fab.side} onChange={(e) => set("fab.side", e.target.value)} optionType="button" options={[{ value: "l", label: "سمت چپ" }, { value: "r", label: "سمت راست" }]} />
        </Space>
      </Card>
      <Card title="چیدمان نمایش لایه‌ها">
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
