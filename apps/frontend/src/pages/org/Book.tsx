import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { Button, Card, Collapse, Empty, List, Modal, Popconfirm, Space, Typography, message } from "antd";
import { DeleteOutlined, EyeOutlined, FileImageOutlined, FileOutlined } from "@ant-design/icons";
import PageHeading from "../../components/PageHeading";
import { USER_GUIDE_HTML } from "../../lib/legacyGuideText";
import { CRITERIA, FUNDAMENTAL_CONCEPTS, RESULT_SECTIONS } from "../../lib/legacyModel";
import { BOOKLET_PAGES, BOOKLET_PDF, CRITERION_SUMMARY } from "../../lib/legacyBookText";
import { addLibraryFile, listLibrary, readLibraryFile, removeLibraryFile, type LibFile } from "../../lib/legacyLibrary";
import { toFa } from "../../modules/declarations";

const fa = (n: number) => toFa(Math.round(n));

function MyLibrary() {
  const [, setT] = useState(0), re = () => setT((x) => x + 1);
  const [msg, holder] = message.useMessage();
  const [view, setView] = useState<{ file: LibFile; url: string; type: string } | null>(null);
  const input = useRef<HTMLInputElement>(null), photo = useRef<HTMLInputElement>(null), camera = useRef<HTMLInputElement>(null);
  const files = listLibrary();
  useEffect(() => () => { if (view) URL.revokeObjectURL(view.url); }, [view]);
  const upload = async (list: FileList | null) => {
    for (const f of Array.from(list ?? [])) { try { await addLibraryFile(f); } catch { msg.error("ذخیرهٔ فایل در این مرورگر ممکن نشد."); } }
    re();
  };
  const open = async (f: LibFile) => {
    let blob: Blob | undefined;
    try { blob = await readLibraryFile(f.id); } catch { /* handled below */ }
    if (!blob) { msg.error("فایل پیدا نشد."); return; }
    setView({ file: f, url: URL.createObjectURL(blob), type: blob.type });
  };
  return (
    <Card className="content-card" title="🗃️ کتابخانهٔ من" extra={<Typography.Text type="secondary">فایل‌ها و تصاویر مرتبط با ارزیابی</Typography.Text>}>
      {holder}
      <Space wrap style={{ marginBottom: 12 }}>
        <Button icon={<FileOutlined />} onClick={() => input.current?.click()}>فایل</Button>
        <Button icon={<FileImageOutlined />} onClick={() => photo.current?.click()}>گالری</Button>
        <Button onClick={() => camera.current?.click()}>📷 دوربین</Button>
      </Space>
      <input ref={input} type="file" multiple hidden onChange={(e) => { void upload(e.target.files); e.target.value = ""; }} />
      <input ref={photo} type="file" accept="image/*" multiple hidden onChange={(e) => { void upload(e.target.files); e.target.value = ""; }} />
      <input ref={camera} type="file" accept="image/*" capture="environment" hidden onChange={(e) => { void upload(e.target.files); e.target.value = ""; }} />
      {!files.length ? <Empty description="هنوز فایلی آپلود نشده است." /> : (
        <List dataSource={files} renderItem={(x) => (
          <List.Item actions={[
            <Button key="o" size="small" icon={<EyeOutlined />} aria-label="باز کردن" onClick={() => void open(x)} />,
            <Popconfirm key="d" title="این فایل از کتابخانه حذف شود؟" okText="حذف" cancelText="انصراف" onConfirm={() => { void removeLibraryFile(x.id).then(re); }}><Button size="small" danger icon={<DeleteOutlined />} aria-label="حذف" /></Popconfirm>,
          ]}>
            <List.Item.Meta title={`${x.type.startsWith("image") ? "🖼️" : x.type === "application/pdf" ? "📕" : "📄"} ${x.name}`} description={`${fa(x.size / 1024)} کیلوبایت · ${x.t}`} />
          </List.Item>
        )} />
      )}
      <Modal open={!!view} title={view?.file.name} footer={null} width={800} onCancel={() => setView(null)} destroyOnClose>
        {view && (view.type.startsWith("image") ? <img src={view.url} alt={view.file.name} style={{ maxWidth: "100%", maxHeight: "70vh" }} />
          : view.type === "application/pdf" ? <iframe src={view.url} title={view.file.name} style={{ width: "100%", height: "70vh", border: 0 }} />
          : <a href={view.url} download={view.file.name}><Button>دریافت فایل</Button></a>)}
      </Modal>
    </Card>
  );
}

function Booklet() {
  const navigate = useNavigate();
  const link = (page: number, label?: string) => <Button size="small" href={`${BOOKLET_PDF}#page=${page}`} target="_blank" rel="noopener noreferrer">{label ?? `📄 صفحه ${fa(page)} کتابچه`}</Button>;
  return (
    <Card className="content-card" title="📘 کتابچهٔ الگوی تعالی سازمانی" extra={<Typography.Text type="secondary">ویرایش ۱۴۰۴ · مرکز تعالی سازمانی، سازمان مدیریت صنعتی</Typography.Text>}>
      <Space direction="vertical" style={{ width: "100%" }}>
        <Button type="primary" href={BOOKLET_PDF} target="_blank" rel="noopener noreferrer">باز کردن متن کامل (PDF)</Button>
        <Collapse items={[
          { key: "co", label: "مفاهیم بنیادین (۱۰)", children: <ol style={{ margin: 0 }}>{FUNDAMENTAL_CONCEPTS.map((x) => <li key={x}>{x}</li>)}</ol> },
          { key: "cr", label: "📚 معیارها (رهبری تا نتایج)", children: (
            <Collapse items={CRITERIA.map((x, c) => ({
              key: c, label: <span>{x.n} <Typography.Text type="secondary">· {fa(x.w)} امتیاز</Typography.Text></span>,
              children: (
                <Space direction="vertical" style={{ width: "100%" }}>
                  <Typography.Text type="secondary">{CRITERION_SUMMARY[c]}</Typography.Text>
                  {(c < 6 ? x.s.map((s) => s[0]) : RESULT_SECTIONS.map((r) => r[0])).map((n, i) => {
                    const [sm, pg] = BOOKLET_PAGES[c]![i]!;
                    const off = RESULT_SECTIONS.slice(0, i).reduce((t, r) => t + r[1].length, 0);
                    const w = c < 6 ? x.s[i]![1] : x.s.slice(off, off + RESULT_SECTIONS[i]![1].length).reduce((t, s) => t + s[1], 0);
                    return (
                      <Card key={i} size="small" title={<span>{fa(c + 1)}-{fa(i + 1)} {n} <Typography.Text type="secondary">({fa(w)} امتیاز)</Typography.Text></span>}>
                        <Typography.Paragraph type="secondary" style={{ marginBottom: 6 }}>{sm}</Typography.Paragraph>
                        {c === 6 && <Typography.Paragraph type="secondary" style={{ marginBottom: 6 }}>بخش‌ها: {RESULT_SECTIONS[i]![1].map((pn, q) => `${toFa(`7-${i + 1}-${q + 1}`)} ${pn}`).join(" · ")}</Typography.Paragraph>}
                        {link(pg)}
                      </Card>
                    );
                  })}
                  <Button onClick={() => navigate("/portal/legacy/eval")}>امتیازدهی به {x.n}</Button>
                </Space>
              ),
            }))} />
          ) },
          { key: "wt", label: "⚖️ ضرایب وزن", children: <Space direction="vertical"><Typography.Text type="secondary">توانمندسازها ۵۵۰ امتیاز و نتایج ۴۵۰ امتیاز دارند.</Typography.Text>{link(46, "📄 نمایش جدول ضرایب وزن (صفحه ۴۶)")}</Space> },
          { key: "lg", label: "🧭 منطق ارزیابی", children: <Space direction="vertical"><Typography.Text type="secondary">توانمندسازها بر سه عنصر رویکرد، جاری‌سازی و ارزیابی و اصلاح سنجیده می‌شوند. نتایج بر دو عنصر مربوط بودن و قابلیت استفاده، و عملکرد (روند حداقل ۳ ساله، اهداف، مقایسه‌ها و تمرکز بر آینده).</Typography.Text><Space wrap>{link(47, "📄 نمودار منطق ارزیابی (ص ۴۷)")}{link(48, "📄 جدول منطق توانمندسازها (ص ۴۸)")}{link(49, "📄 جدول منطق نتایج (ص ۴۹)")}</Space></Space> },
          { key: "mx", label: "🧮 ماتریس‌های امتیازدهی", children: <Space direction="vertical">{link(50, "ماتریس امتیازدهی توانمندسازها (ص ۵۰)")}{link(51, "ماتریس امتیازدهی نتایج (ص ۵۱)")}</Space> },
        ]} />
      </Space>
    </Card>
  );
}

const GUIDE_CSS = `
.ug{line-height:1.9}.ug-mute{color:#6b7280;margin:6px 0}
.ug-sec{border:1px solid #d9d9d9;border-radius:10px;margin:8px 0;background:#fff}
.ug-sec>summary{cursor:pointer;padding:10px 14px;font-weight:700}
.ug-in{padding:2px 16px 12px}.ug-in h3{font-size:1em;margin:14px 0 4px}
.ug-box{border:1px solid #d9d9d9;border-radius:8px;padding:6px 12px;margin:8px 0;background:#fafafa}
.ug-box h3{margin:4px 0}.ug table{border-collapse:collapse}.ug th{background:#f3f4f6}`;
function UserGuide() {
  return (
    <div className="ug">
      <style>{GUIDE_CSS}</style>
      <div dangerouslySetInnerHTML={{ __html: USER_GUIDE_HTML }} />
    </div>
  );
}

export default function Book() {
  const [guide, setGuide] = useState(false);
  return (
    <div className="page-stack">
      <PageHeading title="کتابخانه" subtitle="فایل‌های من، راهنمای کاربر و کتابچهٔ الگوی تعالی سازمانی" />
      <MyLibrary />
      <Card className="content-card" title="❓ راهنمای کاربر" extra={<Typography.Text type="secondary">راهنمای لایه‌به‌لایه برنامه، قواعد و فرمول‌ها</Typography.Text>}>
        {guide ? <UserGuide /> : <Button onClick={() => setGuide(true)}>نمایش راهنمای کاربر</Button>}
      </Card>
      <Booklet />
    </div>
  );
}
