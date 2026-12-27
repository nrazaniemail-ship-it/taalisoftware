import { CameraOutlined, FileImageOutlined, PictureOutlined } from "@ant-design/icons";
import { Alert, Button, Modal, Progress, Space, Typography } from "antd";
import { useEffect, useRef, useState } from "react";
import { readNationalCard, type CardResult } from "../lib/nationalCard";
import { COLORS } from "../design-system/tokens";

/** Three ways to give the card: file, camera, gallery. The image is processed in the browser only. */
export function NationalCardScan({ onResult }: { onResult: (r: CardResult) => void }) {
  const fileRef = useRef<HTMLInputElement>(null);
  const galRef = useRef<HTMLInputElement>(null);
  const capRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [cam, setCam] = useState(false);
  const [busy, setBusy] = useState<{ msg: string; pct: number } | null>(null);
  const [note, setNote] = useState<{ type: "success" | "warning" | "error"; text: string } | null>(null);

  const stop = () => { streamRef.current?.getTracks().forEach((t) => t.stop()); streamRef.current = null; };
  useEffect(() => stop, []);

  const process = async (blob: Blob) => {
    setNote(null); setBusy({ msg: "در حال شروع…", pct: 2 });
    try {
      const r = await readNationalCard(blob, (msg, pct) => setBusy({ msg, pct: pct ?? 0 }));
      onResult(r);
      const got = [r.firstName && "نام", r.lastName && "نام خانوادگی", r.nationalId && "کد ملی"].filter(Boolean) as string[];
      if (!got.length) setNote({ type: "warning", text: "چیزی تشخیص داده نشد. عکس را واضح‌تر و بدون بازتاب نور بگیرید یا مقادیر را دستی وارد کنید." });
      else if (got.length < 3 || (r.nationalId && !r.idVerified)) setNote({ type: "warning", text: `تشخیص: ${got.join("، ")}. ${r.nationalId && !r.idVerified ? "کد ملی معتبر نبود (رقم کنترل)، لطفاً بررسی کنید. " : ""}موارد را بازبینی و در صورت نیاز اصلاح کنید.` });
      else setNote({ type: "success", text: "نام، نام خانوادگی و کد ملی وارد شد. پیش از ذخیره بازبینی کنید." });
    } catch (e) { setNote({ type: "error", text: e instanceof Error ? e.message : "خواندن کارت انجام نشد." }); }
    finally { setBusy(null); }
  };

  const pick = (e: React.ChangeEvent<HTMLInputElement>) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void process(f); };

  const openCamera = async () => {
    if (!navigator.mediaDevices?.getUserMedia) { capRef.current?.click(); return; }
    try {
      const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" }, width: { ideal: 1920 } }, audio: false });
      streamRef.current = s; setCam(true);
      setTimeout(() => { if (videoRef.current) { videoRef.current.srcObject = s; void videoRef.current.play(); } }, 50);
    } catch { capRef.current?.click(); }
  };
  const snap = () => {
    const v = videoRef.current; if (!v || !v.videoWidth) return;
    const c = document.createElement("canvas"); c.width = v.videoWidth; c.height = v.videoHeight;
    c.getContext("2d")?.drawImage(v, 0, 0);
    c.toBlob((b) => { stop(); setCam(false); if (b) void process(b); }, "image/jpeg", 0.92);
  };

  return (
    <div style={{ border: "1px dashed #b7c4d6", borderRadius: 10, padding: 12, marginBottom: 16, background: "#fafcff" }}>
      <Typography.Text strong>آپلود کارت ملی (تکمیل خودکار)</Typography.Text>
      <div style={{ color: COLORS.muted, fontSize: 12, margin: "4px 0 10px" }}>تصویر فقط در همین مرورگر پردازش می‌شود؛ ارسال یا ذخیره نمی‌شود.</div>
      <Space wrap>
        <Button icon={<FileImageOutlined />} disabled={!!busy} onClick={() => fileRef.current?.click()}>فایل</Button>
        <Button icon={<CameraOutlined />} disabled={!!busy} onClick={() => void openCamera()}>دوربین</Button>
        <Button icon={<PictureOutlined />} disabled={!!busy} onClick={() => galRef.current?.click()}>گالری</Button>
      </Space>
      <input ref={fileRef} type="file" accept="image/*,.heic" hidden onChange={pick} />
      <input ref={galRef} type="file" accept="image/*" hidden onChange={pick} />
      <input ref={capRef} type="file" accept="image/*" capture="environment" hidden onChange={pick} />
      {busy && <div style={{ marginTop: 10 }}><Progress percent={busy.pct} size="small" status="active" /><div style={{ fontSize: 12, color: COLORS.muted }}>{busy.msg}</div></div>}
      {note && <Alert style={{ marginTop: 10 }} showIcon type={note.type} message={note.text} />}
      <Modal open={cam} title="عکس‌برداری از کارت ملی" okText="گرفتن عکس" cancelText="انصراف" onOk={snap} onCancel={() => { stop(); setCam(false); }} destroyOnClose>
        <video ref={videoRef} playsInline muted style={{ width: "100%", borderRadius: 8, background: "#000" }} />
        <div style={{ fontSize: 12, color: COLORS.muted, marginTop: 6 }}>کارت را کامل و صاف در کادر بگیرید، بدون بازتاب نور.</div>
      </Modal>
    </div>
  );
}
