import { useEffect, useState } from "react";
import { Alert, Button, Card, Spin, Table, Tag, Typography } from "antd";
import { ArrowRightOutlined } from "@ant-design/icons";
import { Navigate, useNavigate, useParams } from "react-router";
import { useAuth } from "../auth/AuthProvider";
import { useCenter } from "../components/layout/CenterContext";
import { rankingsService } from "../modules/directory";

const { Title, Text } = Typography;
interface Row { userId: string; fullName: string; code: string; role: "lead_assessor" | "assessor"; rank: number | null; awardTitle: string; score: number; projectTitle: string; organizationName: string }
interface Data { cycle: { id: string; name: string; year: number }; rows: Row[] }

const rankCell = (r: Row, role: Row["role"]) => {
  if (r.role !== role) return "—";
  return r.rank === null ? <Tag>در انتظار نتیجه</Tag> : <Tag color={r.rank <= 3 ? "gold" : "blue"}>{r.rank.toLocaleString("fa-IR")}</Tag>;
};

/** One cycle's ranking: assessors and lead assessors who had a role in it; separate rank columns, a dash in the other one. */
export default function RankingCycle() {
  const { cycleId = "" } = useParams();
  const { accessToken } = useAuth();
  const { isHead } = useCenter();
  const navigate = useNavigate();
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let live = true;
    setData(null); setError("");
    rankingsService.cycle<Data>(accessToken, cycleId).then((r) => { if (live) setData(r); }).catch((e: unknown) => { if (live) setError(e instanceof Error ? e.message : "بارگذاری انجام نشد."); });
    return () => { live = false; };
  }, [accessToken, cycleId]);
  if (!isHead) return <Navigate to="/" replace />;
  const back = <div><Button icon={<ArrowRightOutlined />} onClick={() => navigate("/directory?tab=ranking")}>بازگشت به رتبه‌بندی ارزیابان</Button></div>;
  if (error) return <div className="page-stack"><Alert type="error" showIcon message={error} />{back}</div>;
  if (!data) return <div className="data-state"><Spin size="large" /></div>;
  return (
    <div className="page-stack">
      {back}
      <div className="page-heading"><div><Title level={2}>رتبه‌بندی کاربران</Title><Text type="secondary">{data.cycle.name}</Text></div></div>
      <Card className="content-card">
        <Table<Row>
          rowKey={(r) => `${r.userId}-${r.role}`} dataSource={data.rows} pagination={{ pageSize: 25, hideOnSinglePage: true }} scroll={{ x: 760 }}
          locale={{ emptyText: "در این دوره هنوز ارزیاب یا سرارزیابی نقش ندارد." }}
          columns={[
            { title: "کد", dataIndex: "code", width: 90, render: (v: string) => <span dir="ltr">{v}</span> },
            { title: "نام", dataIndex: "fullName", render: (v: string, r) => <Button type="link" style={{ padding: 0, height: "auto" }} onClick={() => navigate(`/directory/${r.userId}`)}>{v}</Button> },
            { title: "نقش", dataIndex: "role", render: (v: Row["role"]) => <Tag color={v === "lead_assessor" ? "purple" : "blue"}>{v === "lead_assessor" ? "سرارزیاب" : "ارزیاب"}</Tag> },
            { title: "پروژه", dataIndex: "projectTitle" },
            { title: "سطح جایزه", dataIndex: "awardTitle" },
            { title: "امتیاز ارزشیابی", dataIndex: "score", render: (v: number) => v.toLocaleString("fa-IR") },
            { title: "رتبه ارزیاب", key: "ra", align: "center", render: (_: unknown, r) => rankCell(r, "assessor") },
            { title: "رتبه سرارزیاب", key: "rl", align: "center", render: (_: unknown, r) => rankCell(r, "lead_assessor") },
          ]}
        />
      </Card>
    </div>
  );
}
