import { useCallback, useEffect, useState } from "react";
import { Alert, Button, Input, Space, Table, Tabs, Typography } from "antd";
import { PlusOutlined } from "@ant-design/icons";
import { useNavigate, useSearchParams } from "react-router";
import { useAuth } from "../auth/AuthProvider";
import { directoryService } from "../modules/directory";
import { PersonFormModal, type DirectoryPerson } from "../components/directory/PersonAdmin";
import PersonName from "../components/common/PersonName";
import RankingCycles from "./RankingCycles";

const { Title, Text } = Typography;

/** «کاربران ← پروفایل»: only code and name; everything else (all fields, edit, delete, password, roles) is on the profile page. */
export default function Directory() {
  const { accessToken } = useAuth();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [rows, setRows] = useState<DirectoryPerson[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [creating, setCreating] = useState(false);

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try { setRows(await directoryService.list<DirectoryPerson>(accessToken, { q: query.trim() })); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "بارگذاری دایرکتوری انجام نشد."); }
    finally { setLoading(false); }
  }, [accessToken, query]);
  useEffect(() => { void load(); }, [load]);

  const profiles = (
    <>
      <Space style={{ width: "100%", justifyContent: "space-between", marginBottom: 16 }} wrap>
        <Text type="secondary">برای دیدن همهٔ مشخصات و ویرایش یا حذف، روی نام کاربر بزنید. پیشوند کد نقش کاربر را نشان می‌دهد: HD رئیس مرکز، LA سرارزیاب، AS ارزیاب، EO مسئول تعالی سازمان، ST کارشناس مرکز. عدد بالانویس کنار نام، آخرین رتبهٔ ارزیاب یا سرارزیاب است.</Text>
        <Space wrap>
          <Input.Search placeholder="جستجوی نام، ایمیل یا کد" allowClear onSearch={setQuery} style={{ width: 260 }} />
          <Button type="primary" icon={<PlusOutlined />} onClick={() => setCreating(true)}>پروفایل جدید</Button>
        </Space>
      </Space>
      {error && <Alert type="error" showIcon message={error} style={{ marginBottom: 16 }} />}
      <Table<DirectoryPerson>
        rowKey="id" loading={loading} dataSource={rows} pagination={{ pageSize: 20, hideOnSinglePage: true }}
        locale={{ emptyText: "کاربری یافت نشد." }}
        columns={[
          { title: "کد", dataIndex: "directoryCode", width: 120, render: (v: string) => <span dir="ltr">{v}</span> },
          { title: "نام", dataIndex: "fullName", render: (v: string, r) => <Button type="link" style={{ padding: 0, height: "auto", whiteSpace: "normal", textAlign: "start" }} aria-label={`پروفایل ${v}`} onClick={() => navigate(`/directory/${r.userId}`)}><PersonName userId={r.userId} name={v} rankable={r.roles.includes("assessor") || r.roles.includes("lead_assessor")} /></Button> },
        ]}
      />
      <PersonFormModal target={creating ? "new" : null} onClose={() => setCreating(false)} onSaved={() => void load()} />
    </>
  );

  return (
    <div>
      <Title level={3} style={{ marginTop: 0 }}>کاربران</Title>
      <Tabs activeKey={params.get("tab") === "ranking" ? "ranking" : "profiles"} onChange={(k) => setParams(k === "ranking" ? { tab: "ranking" } : {})} destroyInactiveTabPane items={[
        { key: "profiles", label: "پروفایل", children: profiles },
        { key: "ranking", label: "رتبه‌بندی ارزیابان", children: <RankingCycles /> },
      ]} />
    </div>
  );
}
