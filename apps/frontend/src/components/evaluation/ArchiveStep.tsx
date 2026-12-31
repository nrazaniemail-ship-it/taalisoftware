import { useState } from "react";
import { Alert, Button, Card, Descriptions, Space, Steps, Tag, Typography, message } from "antd";
import { CheckCircleFilled } from "@ant-design/icons";
import { useAuth } from "../../auth/AuthProvider";
import { ARCHIVE_PARTS } from "../../lib/projectSteps";
import { exportReport, renderReport, saveBlob, type ReportDoc } from "../../lib/report";
import { runReport } from "../../lib/report/run";
import { centerProjectFullReport } from "../../lib/report/reports/centerProjectFull";
import { payloadReport } from "../../lib/report/reports/centerReports";
import { toFa } from "../../modules/declarations";
import { loadProjectBundle, projectsService } from "../../modules/projects";
import { STATUS_FA } from "./AssessorEvaluation";

const { Text, Paragraph } = Typography;
export interface ArchiveInfo { generatedAt?: string; approvedAt?: string; approvedBy?: string; savedAt?: string; savedTo?: string; checksum?: string }
interface Built { doc: ReportDoc; json: string }
interface DirHandle { getFileHandle(name: string, o: { create: boolean }): Promise<{ createWritable(): Promise<{ write(d: BlobPart): Promise<void>; close(): Promise<void> }> }> }
const when = (iso?: string) => (iso ? new Date(iso).toLocaleString("fa-IR") : "—");
const DOCX = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

/** Tenth step of a project, «اسناد و آرشیو»: ۱) generate the project's document (PDF, Word, JSON; header from settings), ۲) view and approve it, ۳) save the files. Only the Center head can act; every part needs the one before it. */
export default function ArchiveStep({ project, actorId, canAct, open, onChanged }: {
  project: { id: string; code: string; title: string; status: string; organizationName: string; archive?: ArchiveInfo | null };
  actorId: string | undefined; canAct: boolean; open: boolean; onChanged: () => Promise<void> | void;
}) {
  const { accessToken } = useAuth();
  const [api, holder] = message.useMessage();
  const [built, setBuilt] = useState<Built | null>(null);
  const [busy, setBusy] = useState("");
  const a = project.archive ?? {};
  const current = a.savedAt ? 3 : a.approvedAt ? 2 : a.generatedAt ? 1 : 0;
  const can = canAct && open && !!actorId;
  const stem = `${project.code}-ارزیابی`;

  const build = async (): Promise<Built> => {
    const b = await loadProjectBundle(accessToken, project.id, actorId, STATUS_FA[project.status] ?? project.status);
    return { doc: centerProjectFullReport(b, "all"), json: JSON.stringify(b, null, 2) };
  };
  const ensure = async (): Promise<Built> => { if (built) return built; const x = await build(); setBuilt(x); return x; };
  const run = async (key: string, fn: () => Promise<void>) => {
    if (busy) return;
    setBusy(key);
    try { await fn(); } catch (e) { api.error(e instanceof Error ? e.message : "انجام نشد."); } finally { setBusy(""); }
  };
  const act = (action: "generate" | "approve" | "save", extra?: { snapshot?: string; savedTo?: string }) =>
    projectsService.archiveAction(accessToken, project.id, { actorId: actorId ?? "", action, ...extra });

  const generate = () => run("gen", async () => {
    const x = await build(); setBuilt(x);
    await act("generate", { snapshot: x.json });
    await onChanged(); api.success("سند تولید شد؛ برای مشاهده و تأیید به بخش بعد بروید.");
  });
  const download = (kind: "json" | "docx" | "pdf") => run("dl-" + kind, async () => {
    const x = await ensure();
    if (kind === "json") saveBlob(new Blob([x.json], { type: "application/json" }), `${stem}.json`);
    else await exportReport(x.doc, kind);
  });
  const view = () => run("view", async () => {
    const x = await ensure(); const r = await renderReport(x.doc, "pdf");
    const url = URL.createObjectURL(new Blob([r.html ?? ""], { type: "text/html;charset=utf-8" }));
    window.open(url, "_blank", "noopener"); setTimeout(() => URL.revokeObjectURL(url), 60000);
  });
  const approve = () => run("approve", async () => { await act("approve"); await onChanged(); api.success("سند تأیید شد؛ سند تأییدیه را دریافت کنید."); });
  const certificate = (kind: "docx" | "pdf") => run("cert-" + kind, () => runReport(() => payloadReport(`سند تاییدیه — ${project.title}`, {
    مشخصات: { پروژه: `${project.title} (${project.code})`, سازمان: project.organizationName, "تأییدکننده": a.approvedBy ?? "—", "زمان تأیید": when(a.approvedAt), "زمان تولید سند": when(a.generatedAt), "شناسهٔ یکپارچگی (چکیده)": a.checksum ?? "—" },
    متن: "سند ارزیابی این پروژه (گام‌های ۱ تا ۱۰) تولید، بازبینی و توسط مسئول مرکز تعالی تأیید شد.",
  }), kind));
  const save = () => run("save", async () => {
    const x = await ensure(); const r = await renderReport(x.doc, "docx");
    const picker = (window as unknown as { showDirectoryPicker?: () => Promise<DirHandle> }).showDirectoryPicker;
    let where = "دانلودهای دستگاه";
    if (picker) {
      let dir: DirHandle | null = null;
      try { dir = await picker.call(window); } catch { dir = null; }
      if (!dir) return; // the person closed the folder dialog: nothing is saved
      for (const f of [{ n: `${stem}.json`, d: x.json as BlobPart }, { n: r.name, d: new Blob([r.bytes as unknown as BlobPart], { type: DOCX }) }]) {
        const w = await (await dir.getFileHandle(f.n, { create: true })).createWritable(); await w.write(f.d); await w.close();
      }
      where = "پوشهٔ انتخاب‌شده";
    } else {
      saveBlob(new Blob([x.json], { type: "application/json" }), `${stem}.json`);
      saveBlob(new Blob([r.bytes as unknown as BlobPart], { type: DOCX }), r.name);
    }
    await act("save", { savedTo: where });
    await onChanged();
    api.success(`فایل‌های JSON و Word در «${where}» ذخیره شد و نسخهٔ JSON در سامانه ماند. برای PDF دکمهٔ «PDF» را بزنید و «ذخیره به‌صورت PDF» را انتخاب کنید.`);
  });

  return (
    <Space direction="vertical" size={12} style={{ width: "100%" }}>
      {holder}
      {!open && <Alert type="info" showIcon message="این گام پس از پذیرش اظهارنامه توسط مرکز فعال می‌شود." />}
      {open && !canAct && <Alert type="info" showIcon message="این گام را فقط مسئول مرکز تعالی انجام می‌دهد؛ وضعیت آن را اینجا می‌بینید." />}
      <Card size="small" className="content-card"><Steps current={current} size="small" responsive items={ARCHIVE_PARTS.map((t) => ({ title: t }))} /></Card>

      <Card size="small" className="content-card" title={<Space size={6}>{a.generatedAt && <CheckCircleFilled style={{ color: "#52c41a" }} aria-label="انجام شد" />}<Text strong>{`۱. ${ARCHIVE_PARTS[0]}`}</Text></Space>}>
        <Paragraph type="secondary">با «تولید سند»، پرونده‌ٔ کامل همهٔ گام‌های پروژه ساخته می‌شود. فایل‌ها با سربرگِ تنظیم‌شده در «تنظیمات ← طراحی سربرگ» تولید می‌شوند.</Paragraph>
        <Space wrap>
          <Button type="primary" disabled={!can} loading={busy === "gen"} onClick={() => void generate()}>{a.generatedAt ? "تولید دوبارهٔ سند" : "تولید سند"}</Button>
          {a.generatedAt && <>
            <Button loading={busy === "dl-pdf"} onClick={() => void download("pdf")}>PDF</Button>
            <Button loading={busy === "dl-docx"} onClick={() => void download("docx")}>Word</Button>
            <Button loading={busy === "dl-json"} onClick={() => void download("json")}>JSON</Button>
            <Text type="secondary">تولیدشده: {when(a.generatedAt)}</Text>
          </>}
        </Space>
        {a.generatedAt && a.approvedAt && <Text type="warning" style={{ display: "block", marginTop: 8 }}>تولید دوبارهٔ سند، تأیید و ذخیرهٔ قبلی را باطل می‌کند.</Text>}
      </Card>

      <Card size="small" className="content-card" title={<Space size={6}>{a.approvedAt && <CheckCircleFilled style={{ color: "#52c41a" }} aria-label="انجام شد" />}<Text strong>{`۲. ${ARCHIVE_PARTS[1]}`}</Text></Space>}>
        <Paragraph type="secondary">سند تولیدشده را ببینید و اگر درست بود «تأیید سند» را بزنید؛ سند تأییدیه پس از آن دریافت می‌شود.</Paragraph>
        <Space wrap>
          <Button disabled={!a.generatedAt} loading={busy === "view"} onClick={() => void view()}>مشاهدهٔ سند</Button>
          <Button type="primary" disabled={!can || !a.generatedAt || !!a.approvedAt} loading={busy === "approve"} onClick={() => void approve()}>تأیید سند</Button>
          {a.approvedAt && <>
            <Button loading={busy === "cert-docx"} onClick={() => void certificate("docx")}>سند تأییدیه (Word)</Button>
            <Button loading={busy === "cert-pdf"} onClick={() => void certificate("pdf")}>سند تأییدیه (PDF)</Button>
          </>}
        </Space>
        {a.approvedAt && <Descriptions size="small" column={1} style={{ marginTop: 8 }}><Descriptions.Item label="تأییدکننده">{a.approvedBy}</Descriptions.Item><Descriptions.Item label="زمان تأیید">{when(a.approvedAt)}</Descriptions.Item></Descriptions>}
      </Card>

      <Card size="small" className="content-card" title={<Space size={6}>{a.savedAt && <CheckCircleFilled style={{ color: "#52c41a" }} aria-label="انجام شد" />}<Text strong>{`۳. ${ARCHIVE_PARTS[2]}`}</Text></Space>}>
        <Paragraph type="secondary">با «ذخیرهٔ سند»، فایل‌های JSON و Word در پوشه‌ای که انتخاب می‌کنید (در مرورگرهای پشتیبان) یا در دانلودهای دستگاه ذخیره می‌شوند و نسخهٔ JSON در سامانه می‌ماند. مرورگر PDF را فقط از راه پنجرهٔ چاپ می‌سازد؛ برای آن دکمهٔ PDF را بزنید.</Paragraph>
        <Space wrap>
          <Button type="primary" disabled={!can || !a.approvedAt} loading={busy === "save"} onClick={() => void save()}>{a.savedAt ? "ذخیرهٔ دوباره" : "ذخیره سند"}</Button>
          <Button disabled={!a.approvedAt} loading={busy === "dl-pdf"} onClick={() => void download("pdf")}>PDF</Button>
          {a.savedAt && <Tag color="green">ذخیره شد: {a.savedTo} · {when(a.savedAt)}</Tag>}
        </Space>
        {a.checksum && <Text type="secondary" style={{ display: "block", marginTop: 8 }}>شناسهٔ یکپارچگی سند: {toFa(a.checksum.slice(0, 12))}</Text>}
      </Card>
    </Space>
  );
}
