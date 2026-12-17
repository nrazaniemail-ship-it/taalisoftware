import { useMemo, useRef, useState } from "react";
import { Button, Card, Empty, Input, Table, Tag, Typography } from "antd";
import type { InputRef } from "antd/es/input";
import { SearchOutlined } from "@ant-design/icons";
import type { ColumnsType } from "antd/es/table";
import { useNavigate } from "react-router";
import { organizations, type Organization } from "../data/mock";
import DataState from "../components/common/DataState";
const { Title, Text } = Typography;
function normalizeSearchText(value: string) {
  return value.normalize("NFKC").replace(/[يى]/g, "ی").replace(/ك/g, "ک").replace(/\u200c/g, " ").replace(/\s+/g, " ").trim().toLocaleLowerCase("fa");
}
const columns: ColumnsType<Organization> = [
  { title: "شناسه", dataIndex: "id", key: "id", width: 110 },
  { title: "نام سازمان", dataIndex: "name", key: "name", width: 190, render: (value: string) => <Text strong>{value}</Text> },
  { title: "حوزه فعالیت", dataIndex: "industry", key: "industry", width: 140, responsive: ["md"] },
  { title: "اندازه سازمان", dataIndex: "size", key: "size", width: 110, responsive: ["lg"] },
  { title: "پروژه‌های فعال", dataIndex: "activeProjects", key: "activeProjects", width: 110, align: "center", responsive: ["lg"] },
  { title: "وضعیت", dataIndex: "status", key: "status", width: 100, responsive: ["lg"], render: (value: Organization["status"]) => <Tag color={value === "فعال" ? "success" : "default"}>{value}</Tag> },
];
export default function Organizations() {
  const [query, setQuery] = useState("");
  const searchInputRef = useRef<InputRef>(null);
  const navigate = useNavigate();
  const normalizedQuery = normalizeSearchText(query);
  const filtered = useMemo(() => organizations.filter(item =>
    [item.name, item.id, item.industry].some(value => normalizeSearchText(value).includes(normalizedQuery)),
  ), [normalizedQuery]);
  return <div className="page-stack">
    <div className="page-heading"><div><Title level={2}>سازمان‌ها</Title><Text type="secondary">فهرست سازمان‌های ثبت‌شده و وضعیت فعالیت آن‌ها</Text></div><Tag color="blue">داده‌های نمونه</Tag></div>
    <Card className="content-card">
      <div className="table-toolbar">
        <Text strong>فهرست سازمان‌ها <Text type="secondary"><span aria-live="polite" aria-atomic="true">({filtered.length} مورد)</span></Text></Text>
        <Input ref={searchInputRef} allowClear prefix={<SearchOutlined />} aria-label="جست‌وجو در سازمان‌ها" placeholder="جست‌وجو در نام، شناسه یا حوزه فعالیت" value={query} onChange={event => setQuery(event.target.value)} className="search-input" />
      </div>
      {filtered.length ? <DataState status="success">
        <div className="table-scroll-region" role="region" aria-label="جدول سازمان‌ها" tabIndex={0}>
          <Table rowKey="id" columns={columns} dataSource={filtered} onRow={record => ({
            tabIndex: 0,
            "aria-label": `مشاهده جزئیات ${record.name}`,
            style: { cursor: "pointer" },
            onClick: () => navigate(`/organizations/${record.id}`),
            onKeyDown: event => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); navigate(`/organizations/${record.id}`); } },
          })} pagination={{ pageSize: 5, showSizeChanger: false, showTotal: total => "مجموع " + total + " سازمان" }} />
        </div>
      </DataState> : <div className="data-state data-state-empty" role="status" aria-live="polite">
        <Empty description="سازمانی با این مشخصات پیدا نشد." />
        <Button type="link" onClick={() => { searchInputRef.current?.focus(); setQuery(""); }}>پاک کردن جست‌وجو</Button>
      </div>}
    </Card>
  </div>;
}
