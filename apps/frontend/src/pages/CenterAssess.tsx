import { useEffect, useState } from "react";
import { Alert, Button, Card, Empty, Progress, Space, Spin, Tag, Typography } from "antd";
import { FormOutlined } from "@ant-design/icons";
import { useNavigate } from "react-router";
import PageHeading from "../components/PageHeading";
import { useCenter } from "../components/layout/CenterContext";
import { useAuth } from "../auth/AuthProvider";
import { STATUS_FA } from "../components/evaluation/AssessorEvaluation";
import { linkedEvaluation } from "../lib/centerEvalLink";
import { evaluationCompletion, getEvaluation } from "../modules/evaluations";
import { toFa } from "../modules/declarations";
import { directoryService } from "../modules/directory";

interface Line { project: { id: string; title: string; code: string; organizationName: string; status: string }; role: string }

/** «ارزیابی»: the projects in which the signed-in person is named as assessor or lead assessor. */
export default function CenterAssess() {
  const { user } = useCenter();
  const { accessToken } = useAuth();
  const navigate = useNavigate();
  const [lines, setLines] = useState<Line[] | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!user) return;
    let live = true;
    directoryService.profile<{ tasks: Line[]; history: Line[] }>(accessToken, user.id)
      .then((p) => { if (live) setLines([...p.tasks, ...p.history].filter((x) => x.project.status !== "cancelled")); })
      .catch((e: unknown) => { if (live) { setLines([]); setError(e instanceof Error ? e.message : "بارگذاری انجام نشد."); } });
    return () => { live = false; };
  }, [user, accessToken]);

  return (
    <div className="page-stack">
      <PageHeading title="ارزیابی" subtitle="ارزیابی اظهارنامهٔ پروژه‌هایی که در آن‌ها به‌عنوان ارزیاب یا سرارزیاب وظیفه دارید" />
      {error && <Alert type="error" showIcon message={error} />}
      {!lines && <div className="data-state"><Spin size="large" /></div>}
      {lines && lines.length === 0 && !error && <Empty description="در حال حاضر پروژه‌ای به شما محول نشده است." />}
      <div className="eval-cards">
        {lines?.map((l) => {
          const id = user ? linkedEvaluation(l.project.id, user.id) : null;
          const ev = id ? getEvaluation(id) : null;
          const pct = ev ? Math.round(evaluationCompletion(ev)) : 0;
          return (
            <Card key={l.project.id} size="small" className="eval-card" title={l.project.title} extra={<Tag color={l.role === "سرارزیاب" ? "purple" : "blue"}>{l.role}</Tag>}>
              <Space direction="vertical" size={4} style={{ width: "100%" }}>
                <Typography.Text type="secondary">{l.project.organizationName} · {l.project.code} · {STATUS_FA[l.project.status] ?? l.project.status}</Typography.Text>
                <Progress size="small" percent={pct} format={() => (ev ? `${toFa(pct)}٪ تکمیل` : "شروع نشده")} />
                <Button type="primary" icon={<FormOutlined />} onClick={() => navigate(`/assess/${l.project.id}`)}>{ev ? "ادامهٔ ارزیابی" : "ورود به ارزیابی"}</Button>
              </Space>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
