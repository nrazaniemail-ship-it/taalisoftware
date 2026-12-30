import { useState } from "react";
import { Button, Card, Space, Typography } from "antd";
import { SyncOutlined } from "@ant-design/icons";
import { APP_VERSION } from "../../lib/appVersion";
import { currentEvaluation, scoringProgress, totalScore } from "../../modules/evaluations";
import { toFa } from "../../modules/declarations";

const { Paragraph } = Typography;

function ProjectStatus() {
  const p = currentEvaluation();
  if (!p) return <Paragraph type="secondary" style={{ margin: 0 }}>هنوز پروژه ارزیابی ثبت نشده است.</Paragraph>;
  const [d, a] = scoringProgress(p.id);
  return (
    <>
      <Paragraph type="secondary" style={{ margin: 0 }}>پروژهٔ فعال: «{p.name}»</Paragraph>
      <Paragraph strong style={{ margin: 0 }}>{toFa(Math.round(totalScore(p.id)))} از ۱،۰۰۰ امتیاز · {toFa(d)} از {toFa(a)} زیرمعیار</Paragraph>
    </>
  );
}

/** Fetches the newest published build: clears the app caches and service workers (the saved data is kept), then reloads. */
async function refreshApp(): Promise<void> {
  try {
    if ("serviceWorker" in navigator) for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister();
    if ("caches" in window) for (const k of await caches.keys()) await caches.delete(k);
  } catch { /* nothing to clear */ }
  const url = new URL(window.location.href); url.searchParams.set("v", String(Date.now()));
  window.location.replace(url.toString());
}

function UpdateCard() {
  const [busy, setBusy] = useState(false);
  return (
    <Card className="content-card" title="🔄 بروزرسانی">
      <Space direction="vertical" size={8}>
        <Paragraph style={{ margin: 0 }}>نسخهٔ فعلی برنامه: <b>{toFa(APP_VERSION)}</b></Paragraph>
        <Paragraph type="secondary" style={{ margin: 0 }}>با زدن دکمه، آخرین نسخهٔ منتشرشده بارگیری می‌شود. اطلاعات و پروژه‌های ذخیره‌شده روی این دستگاه پاک نمی‌شود.</Paragraph>
        <Button type="primary" icon={<SyncOutlined spin={busy} />} loading={busy} onClick={() => { setBusy(true); void refreshApp(); }}>بروزرسانی برنامه</Button>
      </Space>
    </Card>
  );
}

export default function AboutTab() {
  return (
    <Space direction="vertical" size={16} style={{ width: "100%" }}>
      <Card className="content-card" title="⭐ وضعیت پروژه"><ProjectStatus /></Card>
      <Card className="content-card" title="📖 دفترچه راهنما">
        <ol>
          <li>در لایه سر ارزیاب نام پروژه ارزیابی را بنویسید و ثبت کنید.</li>
          <li>از کتابخانه، مفاهیم و معیارها را بخوانید.</li>
          <li>در اظهارنامه برای هر زیرمعیار سطح شواهد را بزنید و توضیح بنویسید.</li>
          <li>امتیاز کل را در لایه سر ارزیاب ببینید و از خروجی کپی کنید.</li>
        </ol>
      </Card>
      <UpdateCard />
      <Card className="content-card" title="🧩 قالب"><Paragraph>الگوی فعال: الگوی تعالی سازمانی ویرایش ۱۴۰۴ با ۷ معیار و ۱۰۰۰ امتیاز.</Paragraph></Card>
      <Card className="content-card" title="🛡️ سیاست حفظ حریم خصوصی"><Paragraph>همه داده‌ها فقط روی همین دستگاه و در حافظه مرورگر ذخیره می‌شوند و به هیچ سرور یا شخص دیگری ارسال نمی‌شوند.</Paragraph></Card>
      <Card className="content-card" title="ℹ️ درباره برنامه">
        <Paragraph style={{ textAlign: "justify", lineHeight: 2 }}>
          این برنامه توسط دکتر نبی اله رازانی (معاون سابق برنامه‌ریزی و توسعه - شرکت فولاد اکسین خوزستان)، در آذر ماه ۱۴۰۵ طراحی و اجرا گردید. هدف از ارائه این برنامه، افزایش دقت و تسریع فرآیند تدوین اظهارنامه تعالی سازمانی توسط کارشناسان سازمان و عملیات ارزیابی اظهارنامه است. در ساختار این برنامه بستری برای تحلیل رفتار سازمان‌ها مطابق موازین جایزه تعالی سازمانی ایجاد شده است. در این برنامه سعی شده است بخشی از رویکردهای تحلیلی مدل تعالی سازمانی 2025 پیاده‌سازی گردد. قابلیت‌های طراحی‌شده در این برنامه قادر است کارایی ارزیابان را افزایش دهد و فرآیند پایش فضای سازمان متقاضی جایزه تعالی سازمانی را تسهیل کند.
        </Paragraph>
        <Paragraph type="secondary">نسخه {toFa(APP_VERSION)}</Paragraph>
      </Card>
    </Space>
  );
}
