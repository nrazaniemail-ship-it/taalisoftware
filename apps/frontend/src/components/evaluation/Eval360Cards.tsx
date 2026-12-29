import { useCallback, useEffect, useState } from "react";
import { Alert, Button, Card, Empty, Progress, Space, Spin, Tag, Typography, message } from "antd";
import { FormOutlined } from "@ant-design/icons";
import { useNavigate } from "react-router";
import { useAuth } from "../../auth/AuthProvider";
import { toFa } from "../../modules/declarations";
import { loadProjectBundle, projectsService } from "../../modules/projects";
import { CardIconActions, ExportIcons } from "../common/CardKit";
import { runReport } from "../../lib/report/run";
import { centerProjectFullReport } from "../../lib/report/reports/centerProjectFull";
import { clickableRow } from "../../design-system/clickableRow";
import { STATUS_FA } from "./AssessorEvaluation";
import type { Eval360Card, PartState } from "./eval360Types";

const { Text } = Typography;
const PART: Record<string, { c: string; t: string }> = { none: { c: "default", t: "شروع‌نشده" }, draft: { c: "gold", t: "پیش‌نویس" }, done: { c: "green", t: "ثبت نهایی" } };
const ROLE: Record<Eval360Card["myRole"], string> = { head: "رئیس مرکز", lead_assessor: "سرارزیاب", assessor: "ارزیاب" };

const PartTag = ({ label, state }: { label: string; state: PartState | null }) => (state ? <Tag color={PART[state]!.c}>{label}: {PART[state]!.t}</Tag> : null);

/** «ارزشیابی» cards: one per evaluation project the person takes part in (the head sees every project). A click opens the project's evaluation workspace. */
export default function Eval360Cards({ personId, head }: { personId: string; head: boolean }) {
  const { accessToken } = useAuth();
  const navigate = useNavigate();
  const [cards, setCards] = useState<Eval360Card[] | null>(null);
  const [error, setError] = useState("");
  const [api, holder] = message.useMessage();
  const load = useCallback(() => {
    projectsService.eval360Cards<Eval360Card>(accessToken, personId).then(setCards).catch((r: unknown) => { setCards([]); setError(r instanceof Error ? r.message : "بارگذاری انجام نشد."); });
  }, [personId, accessToken]);
  useEffect(() => { load(); }, [load]);
  const clear = async (c: Eval360Card) => {
    try { await projectsService.clearEval360(accessToken, c.projectId, personId); api.success("فرم‌های ارزشیابی حذف شد."); load(); }
    catch (e) { api.error(e instanceof Error ? e.message : "حذف انجام نشد."); }
  };
  const exp = (c: Eval360Card) => () => loadProjectBundle(accessToken, c.projectId, personId, STATUS_FA[c.status] ?? c.status).then((b) => centerProjectFullReport(b, "evaluation"));
  if (error) return <Alert type="error" showIcon message={error} />;
  if (!cards) return <div className="data-state"><Spin /></div>;
  return (
    <>
      {holder}
      <Text type="secondary">{head ? "کارت ارزشیابی همهٔ پروژه‌های ارزیابی؛ با ورود به هر کارت نتایج کلی و سوابق آن را می‌بینید." : "برای هر پروژه‌ای که در تیم آن هستید یک کارت دارید؛ با کلیک روی کارت، فضای ارزشیابی همان پروژه باز می‌شود."}</Text>
      {cards.length === 0 ? <Empty style={{ marginTop: 24 }} description="پروژه‌ای برای ارزشیابی ندارید." /> : (
        <div className="eval-cards">
          {cards.map((c) => {
            const open = () => navigate(`/evaluation/${c.projectId}`);
            return (
              <Card key={c.projectId} size="small" className="eval-card" hoverable title={c.title} extra={<Space size={4}><Tag color="blue">{ROLE[c.myRole]}</Tag><span onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()} role="presentation"><CardIconActions editLabel="ویرایش ارزشیابی" onEdit={open} onDelete={() => void clear(c)} deleteLabel="حذف فرم‌ها" deleteTitle={c.myRole === "head" ? "همهٔ فرم‌های ارزشیابی این پروژه حذف شود؟" : "فرم‌های ارزشیابی شما در این پروژه حذف شود؟"} deleteDescription="فرم‌های ثبت‌شده پاک می‌شوند و در سوابق نشان داده می‌شود." okText="حذف" /></span></Space>} {...clickableRow(`ارزشیابی پروژه ${c.title}`, open)}>
                <Space direction="vertical" size={6} style={{ width: "100%" }}>
                  <Text type="secondary">{c.organizationName} · {c.code} · {STATUS_FA[c.status] ?? c.status}</Text>
                  <Text>سرارزیاب: <b>{c.leadName}</b></Text>
                  {c.myRole === "head" ? (
                    <>
                      <Progress size="small" percent={c.members ? Math.round((c.peerDone / c.members) * 100) : 0} format={() => `فرم ۱: ${toFa(c.peerDone)} از ${toFa(c.members)}`} />
                      <Progress size="small" percent={c.members ? Math.round((c.surveyDone / c.members) * 100) : 0} format={() => `فرم ۲: ${toFa(c.surveyDone)} از ${toFa(c.members)}`} />
                    </>
                  ) : (
                    <Space size={[4, 4]} wrap>
                      <PartTag label="ارزشیابی ارزیابان" state={c.parts.lead} />
                      <PartTag label="ارزشیابی همکاران" state={c.parts.peer} />
                      <PartTag label="نظرسنجی" state={c.parts.survey} />
                    </Space>
                  )}
                  {!c.open && <Text type="secondary">ارزشیابی پس از شروع ارزیابی میدانی باز می‌شود.</Text>}
                  <span onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()} role="presentation"><ExportIcons onExcel={() => void runReport(exp(c), "xlsx")} onPdf={() => void runReport(exp(c), "pdf")} onWord={() => void runReport(exp(c), "docx")} /></span>
                  <Button type="primary" icon={<FormOutlined />} onClick={(e) => { e.stopPropagation(); open(); }}>{c.myRole === "head" ? "مشاهده" : "ورود به ارزشیابی"}</Button>
                </Space>
              </Card>
            );
          })}
        </div>
      )}
    </>
  );
}
