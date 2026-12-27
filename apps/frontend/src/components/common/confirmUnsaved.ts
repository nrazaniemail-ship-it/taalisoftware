import { Modal } from "antd";
import type { FormInstance } from "antd";

/** Closes a form dialog at once when nothing was typed; otherwise asks before discarding the user's input. */
export function closeOrConfirm(form: Pick<FormInstance, "isFieldsTouched">, close: () => void): void {
  if (!form.isFieldsTouched()) { close(); return; }
  Modal.confirm({
    title: "تغییرات ذخیره‌نشده",
    content: "اطلاعاتی که وارد کرده‌اید ذخیره نشده است. از فرم خارج می‌شوید؟",
    okText: "خروج بدون ذخیره",
    cancelText: "ماندن در فرم",
    okButtonProps: { danger: true },
    direction: "rtl",
    onOk: close,
  });
}
