/** Helpers for declaration files uploaded by an organization's excellence officer (stored as data URLs in the demo backend). */
export interface UploadedFile { name: string; type: string; size: number; dataUrl: string }

export const readAsDataUrl = (file: Blob): Promise<string> => new Promise((resolve, reject) => {
  const r = new FileReader();
  r.onload = () => resolve(String(r.result));
  r.onerror = () => reject(new Error("خواندن فایل انجام نشد."));
  r.readAsDataURL(file);
});

export function dataUrlToBlob(dataUrl: string, fallbackType = "application/octet-stream"): Blob {
  const comma = dataUrl.indexOf(",");
  const meta = dataUrl.slice(5, comma);
  const bin = atob(dataUrl.slice(comma + 1));
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type: meta.split(";")[0] || fallbackType });
}

/** Saves the uploaded file under its own name. */
export function saveUploadedFile(f: UploadedFile): void {
  const url = URL.createObjectURL(dataUrlToBlob(f.dataUrl, f.type));
  const a = document.createElement("a"); a.href = url; a.download = f.name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
