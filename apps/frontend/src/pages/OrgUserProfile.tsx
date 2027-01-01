import { useMemo, useState } from "react";
import { Alert, Button, Card, Descriptions, Empty, Tabs, Tag } from "antd";
import { ArrowRightOutlined } from "@ant-design/icons";
import { useNavigate, useParams } from "react-router";
import PageHeading from "../components/PageHeading";
import { usePortalUser } from "../portal/PortalUser";
import { useOrg } from "../portal/OrgContext";
import * as store from "../lib/legacyPeople";
import LoginCalendar, { type CalendarEdit } from "../components/common/LoginCalendar";
import { clubHistoryOf } from "../lib/clubHistory";
import { ClubPersonActions, ROLE_COLOR } from "../components/club/ClubPersonAdmin";

/** Profile of one Club user: every parameter plus edit / password / delete (heads only). */
export default function OrgUserProfile() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { me, level, version } = usePortalUser();
  const { orgs } = useOrg();
  const [tick, setTick] = useState(0);
  const person = useMemo(() => { store.ensureCodes(); return store.getPerson(id ?? ""); }, [id, version, tick]);
  const head = level >= 3;
  const history = useMemo(() => (person ? clubHistoryOf(person.id) : { events: [], edits: [] }), [person, tick]);
  const calEdits: CalendarEdit[] = history.edits.map((e) => ({ at: e.at, title: e.section, href: e.href, chip: { label: e.section, href: e.href } }));
  if (!person || (!head && me?.id !== person.id)) {
    return <div className="page-stack"><Alert type="error" showIcon message="پروفایل یافت نشد یا دسترسی ندارید." />{head && <div><Button icon={<ArrowRightOutlined />} onClick={() => navigate("/portal/users")}>بازگشت به کاربران</Button></div>}</div>;
  }
  const org = orgs?.find((o) => o.id === person.org);
  return (
    <div className="page-stack">
      <PageHeading title={person.n} subtitle={`${store.ROLE_LABEL[person.r]} · ${person.code ?? ""}`} />
      {head && <div><Button icon={<ArrowRightOutlined />} onClick={() => navigate("/portal/users")}>بازگشت به کاربران</Button></div>}
      <Card className="content-card">
        <Tabs defaultActiveKey="info" items={[
          { key: "info", label: "اطلاعات", children: (<>
        <Descriptions bordered column={{ xs: 1, sm: 1, md: 1, lg: 2 }}>
          <Descriptions.Item label="کد کاربر"><span dir="ltr">{person.code ?? "—"}</span></Descriptions.Item>
          <Descriptions.Item label="نام و نام خانوادگی">{person.n}</Descriptions.Item>
          <Descriptions.Item label="وظیفه (جایگاه)"><Tag color={ROLE_COLOR[person.r]}>{store.ROLE_LABEL[person.r]}</Tag></Descriptions.Item>
          <Descriptions.Item label="سازمان">{org ? (org.displayName ?? org.legalName) : "—"}</Descriptions.Item>
          <Descriptions.Item label="ایمیل"><span dir="ltr">{person.em || "—"}</span></Descriptions.Item>
          <Descriptions.Item label="رمز ورود">{store.hasPassword(person) ? <Tag color="green">تعیین شده</Tag> : <Tag>بدون رمز</Tag>}</Descriptions.Item>
          <Descriptions.Item label="تجربه اظهارنامه">{person.de}</Descriptions.Item>
          <Descriptions.Item label="تجربه ارزیابی">{person.ee}</Descriptions.Item>
          <Descriptions.Item label="رتبه تعالی">{store.rank(person)}</Descriptions.Item>
          <Descriptions.Item label="وظایف محول‌شده">{store.taskCount(person.id)}</Descriptions.Item>
          {head && <Descriptions.Item label="کد ملی">{person.nid ? <span dir="ltr">{person.nid}</span> : "ثبت نشده"}</Descriptions.Item>}
        </Descriptions>
        {head && <ClubPersonActions person={person} onChanged={() => setTick((t) => t + 1)} onDeleted={() => navigate("/portal/users")} />}
          </>) },
          { key: "history", label: "تاریخچه", children: history.events.length || history.edits.length
            ? <LoginCalendar events={history.events} edits={calEdits} />
            : <Empty description="هنوز ورود یا ویرایشی برای این کاربر ثبت نشده است." /> },
        ]} />
      </Card>
    </div>
  );
}
