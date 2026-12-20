import { useState } from "react";
import { Alert, Button, Card, Input, Modal, Radio, Space, Switch, Typography, Upload, message } from "antd";
import { CloudDownloadOutlined, CloudUploadOutlined, UndoOutlined } from "@ant-design/icons";
import { backupText, downloadBackup, lastSnapshot, readP, restoreFromText, restoreSnapshot, setP, takeSnapshot } from "../../lib/legacySettings";

const { Paragraph, Text } = Typography;

/** امنیت (قفل PIN) و پشتیبان‌گیری/بازیابی. */
export default function SecurityTab() {
  const [, bump] = useState(0);
  const [api, holder] = message.useMessage();
  const [text, setText] = useState("");
  const [pin, setPin] = useState("");
  const p = readP();
  const snap = lastSnapshot();
  const refresh = () => bump((n) => n + 1);

  const savePin = () => {
    if (pin.length !== +p.lock.len || !/^\d+$/.test(pin)) { api.error(`PIN باید ${p.lock.len} رقم و فقط عدد باشد.`); return; }
    setP("lock.pin", pin); setPin(""); refresh(); api.success("PIN ثبت شد.");
  };
  const toggleLock = (on: boolean) => {
    if (on && !p.lock.pin) { api.warning("ابتدا یک PIN ثبت کنید."); return; }
    setP("lock.on", on ? 1 : 0); refresh();
  };
  const confirmRestore = (title: string, run: () => void) => Modal.confirm({
    title, okText: "بله، بازیابی شود", cancelText: "انصراف",
    onOk: () => { try { run(); api.success("بازیابی انجام شد."); setText(""); refresh(); } catch (e) { api.error(e instanceof Error ? e.message : "بازیابی انجام نشد."); } },
  });

  return (
    <Space direction="vertical" size={16} style={{ width: "100%" }}>
      {holder}
      <Card title="🔒 قفل برنامه">
        <Paragraph type="secondary">با فعال‌سازی، هر بار که بخش‌های قدیمی برنامه باز شوند باید PIN وارد کنید. این قفل داده‌ها را رمزنگاری نمی‌کند و فقط از دیده‌شدن اظهارنامه روی همین دستگاه جلوگیری می‌کند.</Paragraph>
        <Space direction="vertical">
          <Space><Switch checked={!!p.lock.on} onChange={toggleLock} /> فعال‌سازی قفل برنامه</Space>
          <Radio.Group value={+p.lock.len} onChange={(e) => { setP("lock.len", e.target.value); refresh(); }} optionType="button" options={[{ value: 4, label: "۴ رقم" }, { value: 6, label: "۶ رقم" }]} />
          <Space.Compact>
            <Input.Password value={pin} maxLength={6} inputMode="numeric" placeholder="PIN جدید" onChange={(e) => setPin(e.target.value)} onPressEnter={savePin} />
            <Button type="primary" onClick={savePin}>ثبت PIN</Button>
          </Space.Compact>
        </Space>
      </Card>

      <Card title="💾 پشتیبان‌گیری و بازیابی داده‌ها">
        <Paragraph type="secondary">پشتیبان شامل همه پروژه‌ها، امتیازها، یادداشت‌ها، فهرست افراد و تنظیمات است. فایل را در جای امنی نگه دارید.</Paragraph>
        <Alert type="info" showIcon style={{ marginBottom: 12 }} message="فایل پشتیبان شامل رمزهای رمزگذاری‌شده‌ی کاربران هم هست. آن را با دیگران به اشتراک نگذارید." />
        <Space wrap style={{ marginBottom: 12 }}>
          <Button type="primary" icon={<CloudDownloadOutlined />} onClick={() => api.success(`فایل ذخیره شد: ${downloadBackup()}`)}>ایجاد پشتیبان (دانلود فایل)</Button>
          <Button onClick={() => setText(backupText())}>نمایش متن پشتیبان</Button>
          <Upload accept=".json,application/json" showUploadList={false} beforeUpload={(f) => { void f.text().then((t) => setText(t)); return false; }}><Button icon={<CloudUploadOutlined />}>انتخاب فایل پشتیبان</Button></Upload>
        </Space>
        <Input.TextArea rows={4} dir="ltr" value={text} onChange={(e) => setText(e.target.value)} placeholder="متن پشتیبان اینجا نمایش داده یا چسبانده می‌شود" />
        <Button style={{ marginTop: 8 }} icon={<UndoOutlined />} disabled={!text.trim()} onClick={() => confirmRestore("داده‌های فعلی با پشتیبان جایگزین شود؟", () => restoreFromText(text))}>بازیابی از این متن</Button>
      </Card>

      <Card title="☁️ پشتیبان‌گیری خودکار">
        <Paragraph type="secondary">نسخه‌های خودکار در حافظه همین مرورگر نگهداری می‌شوند و فقط وقتی بخش‌های قدیمی برنامه باز هستند گرفته می‌شوند.</Paragraph>
        <Space direction="vertical">
          <Space><Switch checked={!!p.auto.on} onChange={(v) => { setP("auto.on", v ? 1 : 0); if (v) takeSnapshot(); refresh(); }} /> فعال‌سازی پشتیبان‌گیری خودکار</Space>
          <Radio.Group value={+p.auto.min} onChange={(e) => { setP("auto.min", e.target.value); refresh(); }} optionType="button" options={[{ value: 15, label: "۱۵ دقیقه" }, { value: 60, label: "۱ ساعت" }, { value: 360, label: "۶ ساعت" }]} />
          <Text type="secondary">{snap ? `آخرین نسخه: ${new Date(snap.t).toLocaleString("fa-IR")}` : "هنوز نسخه خودکاری گرفته نشده است."}</Text>
          {snap && <Button icon={<UndoOutlined />} onClick={() => confirmRestore("داده‌های فعلی با آخرین نسخه خودکار جایگزین شود؟", restoreSnapshot)}>بازیابی آخرین نسخه خودکار</Button>}
        </Space>
      </Card>
    </Space>
  );
}
