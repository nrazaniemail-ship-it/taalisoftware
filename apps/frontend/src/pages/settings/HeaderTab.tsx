import { useState } from "react";
import { Button, Card, Col, ColorPicker, Form, Input, InputNumber, Radio, Row, Select, Space, Tooltip, Typography, Upload, message } from "antd";
import { DeleteOutlined, UploadOutlined } from "@ant-design/icons";
import { readP, removeLogo, resetHeaderDefaults, saveLogo, setP } from "../../lib/legacySettings";
import { fontOptions, useUserFonts } from "../../lib/useUserFonts";
import HeaderPreview from "./HeaderPreview";

const { Text, Paragraph } = Typography;

/** طراحی سربرگ گزارش خروجی (PDF، چاپ و Word). */
export default function HeaderTab() {
  const [, bump] = useState(0);
  const [api, holder] = message.useMessage();
  const h = readP().hd;
  const { fonts } = useUserFonts();
  const set = (k: string, v: unknown) => { setP("hd." + k, v); bump((n) => n + 1); };
  const num = (k: string, label: string, props: { min: number; max: number; step: number }) => (
    <Form.Item label={label}><InputNumber {...props} value={+h[k] || props.min} onChange={(v) => set(k, v ?? 0)} style={{ width: "100%" }} /></Form.Item>
  );
  const logo = (k: "logo" | "logo2", label: string) => (
    <Card className="content-card" size="small" title={label}>
      {h[k] && <div style={{ background: "#fff", border: "1px solid #eee", borderRadius: 10, padding: 6, textAlign: "center", marginBottom: 8 }}><img src={h[k]} alt="" style={{ maxHeight: 56, maxWidth: "100%" }} /></div>}
      <Space>
        <Upload accept="image/*" showUploadList={false} beforeUpload={(f) => { void saveLogo(k, f).then(() => bump((n) => n + 1)).catch((e: Error) => api.error(e.message)); return false; }}><Button icon={<UploadOutlined />}>{h[k] ? "تغییر تصویر" : "بارگذاری تصویر"}</Button></Upload>
        {h[k] && <Tooltip title="حذف"><Button danger icon={<DeleteOutlined />} aria-label="حذف" onClick={() => { removeLogo(k); bump((n) => n + 1); }} /></Tooltip>}
      </Space>
    </Card>
  );
  return (
    <Space direction="vertical" size={16} style={{ width: "100%" }}>
      {holder}
      <Paragraph type="secondary" style={{ margin: 0 }}>نام شرکت، لوگو و قالب سربرگ در همه خروجی‌های PDF، چاپ و فایل Word اعمال می‌شود.</Paragraph>
      <Card className="content-card" title="پیش‌نمایش زنده"><HeaderPreview h={h} fonts={fonts} /></Card>
      <Card className="content-card" title="هویت سربرگ">
        <Form layout="vertical">
          <Form.Item label="نام شرکت"><Input maxLength={80} value={h.co} onChange={(e) => set("co", e.target.value)} /></Form.Item>
          <Row gutter={12}><Col xs={24} md={12}>{logo("logo", "لوگوی اصلی")}</Col><Col xs={24} md={12}>{logo("logo2", "لوگوی دوم (اختیاری)")}</Col></Row>
          <Form.Item label="قالب سربرگ" style={{ marginTop: 12 }}>
            <Select value={h.tpl} onChange={(v) => set("tpl", v)} options={[{ value: "classic", label: "کلاسیک" }, { value: "band", label: "نوار رنگی" }, { value: "center", label: "مرکزچین" }, { value: "minimal", label: "مینیمال" }, { value: "none", label: "بدون سربرگ" }]} />
          </Form.Item>
          <Form.Item label="رنگ سربرگ"><ColorPicker value={h.col} showText onChangeComplete={(c) => set("col", c.toHexString())} /></Form.Item>
          <Form.Item label="پاورقی"><Input maxLength={120} value={h.foot} onChange={(e) => set("foot", e.target.value)} placeholder="متن پاورقی (اختیاری)..." /></Form.Item>
        </Form>
      </Card>
      <Card className="content-card" title="صفحه و حاشیه‌ها">
        <Form layout="vertical">
          <Row gutter={12}>
            <Col xs={24} md={12}><Form.Item label="اندازه صفحه"><Select value={h.size} onChange={(v) => set("size", v)} options={["A4", "A3", "A5", "Letter", "Legal"].map((x) => ({ value: x, label: x })).concat([{ value: "custom", label: "سفارشی" }])} /></Form.Item></Col>
            <Col xs={24} md={12}><Form.Item label="نوع صفحه"><Radio.Group value={h.ori} onChange={(e) => set("ori", e.target.value)} optionType="button" options={[{ value: "portrait", label: "عمودی" }, { value: "landscape", label: "افقی" }]} /></Form.Item></Col>
            {h.size === "custom" && <><Col xs={12}>{num("w", "عرض (mm)", { min: 60, max: 2000, step: 1 })}</Col><Col xs={12}>{num("h", "ارتفاع (mm)", { min: 60, max: 3000, step: 1 })}</Col></>}
            <Col xs={12} md={6}>{num("mr", "حاشیه راست (cm)", { min: 0.3, max: 6, step: 0.1 })}</Col>
            <Col xs={12} md={6}>{num("ml", "حاشیه چپ (cm)", { min: 0.3, max: 6, step: 0.1 })}</Col>
            <Col xs={12} md={6}>{num("mt", "حاشیه بالا (cm)", { min: 0.3, max: 6, step: 0.1 })}</Col>
            <Col xs={12} md={6}>{num("mb", "حاشیه پایین (cm)", { min: 0.3, max: 6, step: 0.1 })}</Col>
          </Row>
        </Form>
      </Card>
      <Card className="content-card" title="فونت و اندازه" extra={<Button onClick={() => { resetHeaderDefaults(); bump((n) => n + 1); api.success("به مشخصات ظاهری IMI بازنشانی شد."); }}>↺ بازنشانی (مشخصات ظاهری IMI)</Button>}>
        <Form layout="vertical">
          <Row gutter={12}>
            {([["1", "عناوین اصلی"], ["2", "عناوین فرعی"], ["3", "متن"]] as const).map(([k, l]) => (
              <Col xs={24} md={8} key={k}>
                <Form.Item label={`${l} — فونت`}><Select value={h["f" + k] ?? ""} onChange={(v) => set("f" + k, v)} options={fontOptions(fonts, true)} /></Form.Item>
                {num("s" + k, `${l} — اندازه (pt)`, { min: 7, max: 40, step: 0.5 })}
              </Col>
            ))}
            <Col xs={12}>{num("s4", "اندازه جدول‌ها (pt)", { min: 6, max: 40, step: 0.5 })}</Col>
            <Col xs={12}>{num("ls", "فاصله خطوط (ضریب)", { min: 0.7, max: 2, step: 0.05 })}</Col>
          </Row>
        </Form>
        <Text type="secondary">فونت‌های B Nazanin و B Roya باید روی دستگاه نصب باشند؛ در غیر این صورت فونت جایگزین استفاده می‌شود.</Text>
      </Card>
      <Card className="content-card" title="شماره‌گذاری صفحه، تاریخ و تخصیص‌ها">
        <Form layout="vertical">
          <Row gutter={12}>
            <Col xs={24} md={8}><Form.Item label="نوع نمایش شماره"><Select value={h.pnt} onChange={(v) => set("pnt", v)} options={[{ value: "none", label: "بدون شماره" }, { value: "n", label: "۱" }, { value: "p", label: "صفحه ۱" }, { value: "pt", label: "صفحه ۱ از ۱۰" }, { value: "s", label: "۱ / ۱۰" }, { value: "d", label: "- ۱ -" }]} /></Form.Item></Col>
            <Col xs={12} md={8}><Form.Item label="موقعیت"><Select value={h.pnp} onChange={(v) => set("pnp", v)} options={[{ value: "r", label: "راست‌چین" }, { value: "c", label: "وسط‌چین" }, { value: "l", label: "چپ‌چین" }]} /></Form.Item></Col>
            <Col xs={12} md={8}><Form.Item label="ارقام"><Select value={h.pnd} onChange={(v) => set("pnd", v)} options={[{ value: "fa", label: "فارسی" }, { value: "en", label: "لاتین" }]} /></Form.Item></Col>
            <Col xs={12} md={8}><Form.Item label="تاریخ در سربرگ"><Select value={+h.dt ? 1 : 0} onChange={(v) => set("dt", v)} options={[{ value: 1, label: "نمایش" }, { value: 0, label: "عدم نمایش" }]} /></Form.Item></Col>
            <Col xs={12} md={8}><Form.Item label="قالب تاریخ"><Select value={h.dtf} onChange={(v) => set("dtf", v)} options={[{ value: "s", label: "کوتاه ۱۴۰۵/۰۹/۱۸" }, { value: "l", label: "بلند ۱۸ آذر ۱۴۰۵" }]} /></Form.Item></Col>
            <Col xs={24} md={8}><Form.Item label="چاپ تخصیص‌ها (انجام‌دهنده‌ی هر گام/معیار)"><Select value={h.asg === 0 ? 0 : 1} onChange={(v) => set("asg", v)} options={[{ value: 1, label: "فعال — درج در خروجی‌ها" }, { value: 0, label: "غیرفعال" }]} /></Form.Item></Col>
          </Row>
        </Form>
      </Card>
    </Space>
  );
}
