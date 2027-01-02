import { useEffect, useState } from "react";
import { Alert, Card, Col, Empty, Row, Spin, Statistic, Typography } from "antd";
import { TrophyOutlined } from "@ant-design/icons";
import { useNavigate } from "react-router";
import { useAuth } from "../auth/AuthProvider";
import { rankingsService } from "../modules/directory";

const { Text, Title } = Typography;
interface CycleCard { id: string; name: string; year: number; people: number; ranked: number }

/** «رتبه‌بندی ارزیابان»: one «رتبه‌بندی کاربران» card per assessment cycle. */
export default function RankingCycles() {
  const { accessToken } = useAuth();
  const navigate = useNavigate();
  const [rows, setRows] = useState<CycleCard[] | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let live = true;
    rankingsService.cycles<CycleCard>(accessToken).then((r) => { if (live) setRows(r); }).catch((e: unknown) => { if (live) setError(e instanceof Error ? e.message : "بارگذاری انجام نشد."); });
    return () => { live = false; };
  }, [accessToken]);
  if (error) return <Alert type="error" showIcon message={error} />;
  if (!rows) return <div className="data-state"><Spin size="large" /></div>;
  if (!rows.length) return <Empty description="هنوز دورهٔ ارزیابی تعریف نشده است." />;
  return (
    <>
      <Text type="secondary" style={{ display: "block", marginBottom: 12 }}>ارزیابان و سرارزیابان هر دوره ابتدا بر پایهٔ سطح جایزهٔ پروژه (زرین، سیمین، بلورین، …) و سپس بر پایهٔ امتیاز ارزشیابی رتبه می‌گیرند.</Text>
      <Row gutter={[16, 16]}>
        {rows.map((c) => (
          <Col xs={24} md={12} xl={8} key={c.id}>
            <Card className="project-card tone-yellow" hoverable onClick={() => navigate(`/directory/ranking/${c.id}`)} role="link" tabIndex={0} aria-label={`رتبه‌بندی کاربران ${c.name}`}
              onKeyDown={(e) => { if (e.key === "Enter") navigate(`/directory/ranking/${c.id}`); }}>
              <div className="card-band"><div className="card-band-title"><Title level={5} style={{ marginTop: 0 }}><TrophyOutlined /> رتبه‌بندی کاربران</Title><Text type="secondary">{c.name}</Text></div></div>
              <Row gutter={12} className="card-main">
                <Col span={12}><Statistic title="افراد دارای نقش" value={c.people.toLocaleString("fa-IR")} /></Col>
                <Col span={12}><Statistic title="رتبه‌دار" value={c.ranked.toLocaleString("fa-IR")} /></Col>
              </Row>
            </Card>
          </Col>
        ))}
      </Row>
    </>
  );
}
