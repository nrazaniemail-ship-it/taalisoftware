import { useMemo, useState } from "react";
import { Alert, Card, InputNumber, Space, Steps, Table, Tabs, Tag, Typography } from "antd";
import { CRITERIA, DECL_LEVELS } from "../lib/legacyModel";
import { AWARD_LEVELS, BALANCE_RULES, ENABLER_MATRIX, EXCELLENCE_PATH, MATRIX_BANDS, RESULT_MATRIX, THRESHOLDS, awardOf, balanceOf } from "../lib/excellenceRules";

const { Title, Text, Paragraph } = Typography;
const fa = (n: number | string) => String(n).replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[Number(d)]!);

/** Formatting rules of the declaration file (from the Secretariat's declaration notice). */
const FORMAT_RULES: [string, string][] = [
  ["نرم‌افزار", "Microsoft Word"], ["فونت", "B Nazanin یا B Roya"],
  ["اندازهٔ فونت عناوین اصلی", "۱۴"], ["اندازهٔ فونت عناوین فرعی", "۱۳"], ["اندازهٔ فونت متن", "۱۱"], ["اندازهٔ فونت جدول‌ها", "۱۰"],
  ["فاصلهٔ خطوط متن و جدول‌ها", "۰٫۹"],
  ["حاشیهٔ سمت راست", "۳٫۵"], ["حاشیهٔ سمت چپ", "۲٫۵"], ["حاشیهٔ پایین", "۱٫۲"], ["حاشیهٔ بالا", "۲٫۵"],
];

function PathTab() {
  return (
    <Space direction="vertical" size={16} style={{ width: "100%" }}>
      <Paragraph type="secondary" style={{ margin: 0 }}>مسیر تعالی همان چرخهٔ گام‌به‌گام ارزیابی سازمان‌هاست: از دریافت اظهارنامه تا تعیین نتیجهٔ نهایی ارزیابی.</Paragraph>
      <Steps direction="vertical" current={-1} items={EXCELLENCE_PATH.map((title, i) => ({ title: <Text strong>{title}</Text>, description: `گام ${fa(i + 1)} از ${fa(EXCELLENCE_PATH.length)}`, status: "wait" as const }))} />
    </Space>
  );
}

function DeclarationTab() {
  return (
    <Space direction="vertical" size={16} style={{ width: "100%" }}>
      <Paragraph type="secondary" style={{ margin: 0 }}>قواعد تنظیم اظهارنامه به تفکیک سطح (روش +۹۴). مجموع صفحات هر سطح نباید از سقف تعیین‌شده بیشتر شود؛ سازمان می‌تواند صفحهٔ هر بخش را متناسب با حجم اطلاعات تنظیم کند.</Paragraph>
      {Object.entries(DECL_LEVELS).map(([key, lv]) => (
        <Card key={key} className="content-card" size="small" title={lv.n} extra={<Space size={4} wrap><Tag color="blue">حداکثر {fa(lv.tot)} صفحه</Tag><Tag>مهلت ارسال: {lv.dl}</Tag></Space>}>
          <Text type="secondary">{lv.rule}</Text>
          <Table size="small" pagination={false} rowKey="k" style={{ marginTop: 8 }} dataSource={lv.parts} columns={[
            { title: "بخش", dataIndex: "l", width: 60 }, { title: "عنوان", dataIndex: "n", width: 220 },
            { title: "حداکثر صفحه", dataIndex: "mx", width: 110, render: (v: number) => fa(v) }, { title: "توضیح", dataIndex: "d", responsive: ["md"] },
          ]} />
        </Card>
      ))}
      <Card className="content-card" size="small" title="مشخصات ظاهری اظهارنامه">
        <Table size="small" pagination={false} rowKey={(r) => r[0]} dataSource={FORMAT_RULES} columns={[{ title: "مورد", render: (_, r) => r[0] }, { title: "مقدار", render: (_, r) => r[1] }]} />
        <Text type="secondary" className="table-subtext">حاشیه‌ها به سانتی‌متر. به‌جز صفحات تعیین‌شده، هیچ اطلاعات دیگری بررسی و ارزیابی نمی‌شود و دبیرخانه حق رد اظهارنامه‌های مغایر با این ضوابط را دارد.</Text>
      </Card>
    </Space>
  );
}

function MatrixTable({ title, rows, results }: { title: string; rows: { element: string; traits: string[] }[]; results?: boolean }) {
  return (
    <Card className="content-card" size="small" title={title}>
      <div className="table-scroll-region" role="region" aria-label={title} tabIndex={0}>
        <table className="rules-matrix">
          <thead>
            <tr><th>عنصر</th><th>ویژگی‌ها</th>{MATRIX_BANDS.map((b) => <th key={b.share}>{fa(b.share)}٪<br /><span>{results ? b.resultsLabel : b.label}</span></th>)}</tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.element}>
                <th scope="row">{r.element}</th>
                <td>{r.traits.join("، ")}</td>
                {MATRIX_BANDS.map((b) => <td key={b.share} className="rules-score">{fa(b.from)} تا {fa(b.to)}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Text type="secondary" className="table-subtext">هر عنصر امتیازی بین ۰ تا ۱۰۰ (با گام ۵) می‌گیرد. امتیاز زیرمعیار = میانگین امتیاز عناصر ÷ ۱۰۰ × وزن زیرمعیار. تبصره: امتیاز زیرمعیار نباید از امتیاز {results ? "ویژگی «محدوده و مربوط بودن» در عنصر مربوط و قابلیت استفاده" : "ویژگی «مناسب» در عنصر رویکرد"} بیشتر باشد.</Text>
    </Card>
  );
}

function EvaluationTab() {
  const enablers = CRITERIA.slice(0, 6), results = CRITERIA[6]!;
  return (
    <Space direction="vertical" size={16} style={{ width: "100%" }}>
      <Card className="content-card" size="small" title="ضرایب وزن معیارها و زیرمعیارها (از ۱۰۰۰ امتیاز)">
        <Table size="small" pagination={false} rowKey="n" dataSource={CRITERIA.map((c, i) => ({ ...c, i }))}
          expandable={{ expandRowByClick: true, expandedRowRender: (c) => <Table size="small" pagination={false} showHeader={false} rowKey={(s) => s[0]} dataSource={c.s} columns={[{ render: (_, s) => s[0] }, { width: 80, render: (_, s) => fa(s[1]) }]} /> }}
          columns={[{ title: "معیار", render: (_, c) => `${fa(c.i + 1)}. ${c.n}` }, { title: "گروه", width: 110, render: (_, c) => (c.i < 6 ? "توانمندساز" : "نتایج") }, { title: "وزن", width: 80, render: (_, c) => fa(c.w) }, { title: "زیرمعیار", width: 90, render: (_, c) => fa(c.s.length) }]}
          summary={() => (<Table.Summary><Table.Summary.Row><Table.Summary.Cell index={0} colSpan={2}><b>جمع</b></Table.Summary.Cell><Table.Summary.Cell index={2} colSpan={2}><b>{fa(enablers.reduce((t, c) => t + c.w, 0))} توانمندساز + {fa(results.w)} نتایج = {fa(CRITERIA.reduce((t, c) => t + c.w, 0))}</b></Table.Summary.Cell></Table.Summary.Row></Table.Summary>)} />
      </Card>
      <MatrixTable title="ماتریس امتیازدهی برای توانمندسازها" rows={ENABLER_MATRIX} />
      <MatrixTable title="ماتریس امتیازدهی برای نتایج" rows={RESULT_MATRIX} results />
    </Space>
  );
}

function LevelsTab() {
  return (
    <Space direction="vertical" size={12} style={{ width: "100%" }}>
      <Table size="small" pagination={false} rowKey="key" dataSource={AWARD_LEVELS} columns={[
        { title: "سطح", dataIndex: "title", width: 190, render: (v: string) => <Text strong>{v}</Text> },
        { title: "امتیاز", dataIndex: "range", width: 160 },
        { title: "شرط تکمیلی", dataIndex: "rule", responsive: ["md"] },
      ]} />
      <Text type="secondary" className="table-subtext">تندیس‌ها (بلورین، سیمین، زرین) افزون بر امتیاز، شرط‌های تعادل را هم می‌خواهند؛ اگر شرط‌ها برقرار نباشد، سازمان بر پایهٔ امتیاز «تقدیرنامه ستاره‌دار» می‌گیرد یا سطح تندیس یک پله پایین می‌آید.</Text>
    </Space>
  );
}

function BalanceTab() {
  const [e, setE] = useState<number | null>(340), [r, setR] = useState<number | null>(330), [kp, setKp] = useState<number | null>(52);
  const view = useMemo(() => {
    const E = e ?? 0, R = r ?? 0;
    return { bal: balanceOf(E, R), award: awardOf({ level: "m", score: E + R, enablers: E, results: R, kpPct: kp ?? 0 }) };
  }, [e, r, kp]);
  return (
    <Space direction="vertical" size={16} style={{ width: "100%" }}>
      <Card className="content-card" size="small" title="شاخص‌های تعادل تعالی">
        <ul className="rules-list">
          <li>باید بین امتیاز توانمندسازها و امتیاز نتایج تعادل وجود داشته باشد؛ یعنی اختلاف این دو امتیاز از <b>{fa(BALANCE_RULES.maxGapShare * 100)}٪ امتیاز کل</b> بیشتر نباشد.</li>
          <li>برای <b>تندیس بلورین و سیمین</b>، امتیاز فرایندها و نتایج مشتریان و نتایج کلیدی عملکرد باید بین <b>{fa(BALANCE_RULES.kpCrystalSilverMin)} تا {fa(BALANCE_RULES.kpGoldMin - 1)} درصد</b> امتیاز کل باشد.</li>
          <li>برای <b>تندیس زرین</b>، همین امتیاز باید <b>{fa(BALANCE_RULES.kpGoldMin)} تا ۶۰ درصد یا بیشتر</b> امتیاز کل باشد.</li>
        </ul>
      </Card>
      <Card className="content-card" size="small" title="محاسبهٔ نمونه">
        <Space wrap align="end">
          <label>امتیاز توانمندسازها (تا {fa(THRESHOLDS.enablersMax)})<br /><InputNumber min={0} max={THRESHOLDS.enablersMax} value={e} onChange={setE} aria-label="امتیاز توانمندسازها" /></label>
          <label>امتیاز نتایج (تا {fa(THRESHOLDS.resultsMax)})<br /><InputNumber min={0} max={THRESHOLDS.resultsMax} value={r} onChange={setR} aria-label="امتیاز نتایج" /></label>
          <label>فرایندها و نتایج مشتریان و کلیدی (٪)<br /><InputNumber min={0} max={100} value={kp} onChange={setKp} aria-label="درصد فرایندها و نتایج مشتریان و کلیدی" /></label>
        </Space>
        <Alert style={{ marginTop: 12 }} type={view.bal.ok ? "success" : "warning"} showIcon
          message={`امتیاز کل ${fa(view.bal.total)} — اختلاف ${fa(Math.round(view.bal.gap))} از حد مجاز ${fa(Math.round(view.bal.limit))}: ${view.bal.ok ? "متعادل" : "نامتعادل"}`}
          description={<span>سطح پیشنهادی: <b>{view.award.label}</b>{view.award.note ? ` (${view.award.note})` : ""}</span>} />
      </Card>
    </Space>
  );
}

/** «ضوابط ارزیابی»: the rules the Center sets for assessing organizations. */
export default function CenterRules() {
  return (
    <div className="page-stack">
      <div className="page-heading"><div><Title level={2}>ضوابط ارزیابی</Title><Text type="secondary">قواعد و ضوابط ارزیابی سازمان‌ها بر پایهٔ الگوی تعالی سازمانی ویرایش ۱۴۰۴</Text></div></div>
      <Tabs className="rules-tabs" items={[
        { key: "path", label: "مسیر تعالی", children: <PathTab /> },
        { key: "decl", label: "اظهارنامه", children: <DeclarationTab /> },
        { key: "eval", label: "ارزیابی", children: <EvaluationTab /> },
        { key: "levels", label: "سطوح تعالی", children: <LevelsTab /> },
        { key: "balance", label: "شاخص‌های تعادل تعالی", children: <BalanceTab /> },
      ]} />
    </div>
  );
}
