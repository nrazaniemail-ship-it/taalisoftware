import { useState } from "react";
import { Card, Select, Space, Table, Typography } from "antd";
import { toFa } from "../../modules/declarations";
import { CRITERIA } from "../../lib/legacyModel";
import { getEvaluation } from "../../modules/evaluations";
import * as D from "../../lib/legacyDiag";
import { COLORS } from "../../design-system/tokens";

const fa = (n: number | string) => toFa(Math.round(Number(n) || 0));
const f1 = (n: number) => toFa((Math.round(n * 10) / 10).toString().replace(".", "٫"));
const arrow = (d: number) => (d > 0 ? "▲" : d < 0 ? "▼" : "=");
const col = (d: number) => (d > 0 ? COLORS.success : d < 0 ? COLORS.danger : undefined);

/** Comparison of score sets, inconsistency warnings and trend against another project (old `cmpV`). */
export function ProjectComparison({ id }: { id: string }) {
  const [other, setOther] = useState<string>("");
  const rows = D.scoreSetRows(id), sp = D.spreads(id), inc = D.inconsistentSubs(id), gap = D.enablerResultGap(id), oth = D.otherProjects(id), tr = other ? D.trend(id, other) : null, ind = getEvaluation(id) ? D.indicatorTrends(getEvaluation(id)!) : [];
  const o2 = other ? getEvaluation(other) : null;
  return (
    <Space direction="vertical" style={{ width: "100%" }}>
      <Typography.Title level={4} style={{ margin: "12px 0 0" }}>مقایسه و کنترل ناسازگاری</Typography.Title>
      <Card className="content-card" size="small" title="امتیاز مجموعه‌ها">
        {rows.length < 2 ? <Typography.Text type="secondary">برای مقایسهٔ ارزیاب‌ها در لایهٔ ارزیابی (گام ۵ ← بالای صفحهٔ امتیازدهی) مجموعه‌های «خودارزیابی» یا «ارزیاب ۱…» را بسازید و امتیازدهی کنید.</Typography.Text> : (
          <>
            <Table size="small" pagination={false} scroll={{ x: true }} rowKey="key" dataSource={rows} columns={[
              { title: "مجموعه", dataIndex: "name" }, { title: "کل", render: (_, r) => <b>{f1(r.total)}</b> },
              ...CRITERIA.map((x, c) => ({ title: <span title={x.n}>{fa(c + 1)}</span>, render: (_: unknown, r: D.SetRow) => `${fa(r.criteria[c]!)}٪` })),
            ]} />
            <Typography.Text type="secondary">ستون‌ها: درصد تحقق هر معیار (۱ تا ۷).</Typography.Text>
          </>
        )}
      </Card>
      {rows.length >= 2 && (
        <Card className="content-card" size="small" title="زیرمعیارهای پراکندگی نظر">
          {sp.length ? <><Typography.Paragraph type="secondary">اختلاف ارزیاب‌ها در این موارد ۲۵ واحد درصد یا بیشتر است؛ در جلسهٔ اجماع بحث شود:</Typography.Paragraph>
            {sp.slice(0, 15).map((s) => <p key={`${s.c}.${s.i}`} style={{ margin: "6px 0" }}>{D.subTitle(s.c, s.i)} — اختلاف {fa(s.range)}٪ ({s.values.map(fa).join("، ")})</p>)}</> : <Typography.Text type="secondary">پراکندگی قابل‌توجهی دیده نشد.</Typography.Text>}
        </Card>
      )}
      <Card className="content-card" size="small" title="هشدار ناسازگاری (امتیاز اجماعی)">
        {inc.length ? <><Typography.Paragraph type="secondary">زیرمعیارهایی که اختلاف سطح رویکرد/جاری‌سازی/ارزیابی در آن‌ها ≥ ۵۰٪ است:</Typography.Paragraph>{inc.slice(0, 15).map((t) => <p key={t} style={{ margin: "6px 0" }}>⚠️ {t}</p>)}</> : <Typography.Text type="secondary">ناسازگاری درون‌زیرمعیاری دیده نشد.</Typography.Text>}
        {gap.warn && <Typography.Paragraph style={{ margin: "8px 0 0", color: COLORS.warning }}>⚠️ فاصلهٔ «توانمندسازها» ({fa(gap.en)}٪) با «نتایج» ({fa(gap.rs)}٪) بیش از ۳۰ واحد است.</Typography.Paragraph>}
      </Card>
      <Card className="content-card" size="small" title="روند نسبت به دوره/پروژهٔ دیگر">
        {oth.length ? <Select style={{ width: "100%", maxWidth: 480 }} value={other || undefined} placeholder="— انتخاب پروژه یا دورهٔ قبل —" allowClear aria-label="پروژه مقایسه" onChange={(v) => setOther(v ?? "")} options={oth.map((x) => ({ value: x.id, label: `${x.name} · ${x.code}` }))} /> : <Typography.Text type="secondary">پروژهٔ دیگری برای مقایسه ثبت نشده است.</Typography.Text>}
        {tr && o2 && (
          <Table style={{ marginTop: 8 }} size="small" pagination={false} scroll={{ x: true }} rowKey="name" dataSource={[...tr.rows, { name: "امتیاز کل", before: tr.totalBefore, after: tr.totalAfter, delta: Math.round((tr.totalAfter - tr.totalBefore) * 10) / 10, total: true }] as (D.TrendRow & { total?: boolean })[]} columns={[
            { title: "معیار", dataIndex: "name", render: (v, r) => (r.total ? <b>{v}</b> : v) },
            { title: o2.name, render: (_, r) => (r.total ? f1(r.before) : `${fa(r.before)}٪`) },
            { title: getEvaluation(id)?.name, render: (_, r) => (r.total ? f1(r.after) : `${fa(r.after)}٪`) },
            { title: "تغییر", render: (_, r) => <span style={{ color: col(r.delta) }}>{arrow(r.delta)} {r.total ? f1(Math.abs(r.delta)) : fa(Math.abs(r.delta))}</span> },
          ]} />
        )}
      </Card>
      {ind.length > 0 && (
        <Card className="content-card" size="small" title="نتایج اظهارنامه: روند و تحقق هدف">
          <Typography.Paragraph type="secondary">از داده‌های نتایج اظهارنامهٔ پیوندشده؛ جهت مطلوب هر شاخص را خودتان در نظر بگیرید. {ind.filter((r) => r.weak).length ? `${fa(ind.filter((r) => r.weak).length)} شاخص کمتر از ۳ دوره داده یا بدون هدف دارند (⚠️).` : ""}</Typography.Paragraph>
          <Table size="small" pagination={false} scroll={{ x: true }} rowKey={(r) => r.name + r.periods} dataSource={ind} columns={[
            { title: "شاخص", render: (_, r) => `${r.weak ? "⚠️ " : ""}${r.name}${r.unit ? ` (${r.unit})` : ""}` }, { title: "دوره‌ها", render: (_, r) => fa(r.periods) },
            { title: "تغییر از اولین دوره", render: (_, r) => (r.change === null ? "—" : `${r.change > 0 ? "▲ " : r.change < 0 ? "▼ " : "= "}${fa(Math.abs(r.change))}٪`) },
            { title: "تحقق هدف (آخرین)", render: (_, r) => (r.attain === null ? "بدون هدف" : `${fa(r.attain)}٪`) },
          ]} />
        </Card>
      )}
    </Space>
  );
}

/** Ranking of all evaluated projects (old `cmpAll`). */
export function AllProjectsComparison() {
  const [cc, setCc] = useState(0);
  const L = D.compareData().sort((a, b) => b.t - a.t);
  if (!L.length) return <Card className="content-card" title="مقایسهٔ پروژه‌های ارزیابی‌شده"><Typography.Text type="secondary">برای مقایسه، دست‌کم یک پروژهٔ «جایزهٔ ملی (۱۰۰۰ امتیاز)» با امتیاز زیرمعیارها لازم است؛ رتبه‌بندی با ثبت پروژه‌های بیشتر معنادارتر می‌شود.</Typography.Text></Card>;
  const T = L.map((x) => x.t), one = L.length < 2;
  const rk = (a: number[], v: number, hi: boolean, txt: string) => { const r = D.rankOf(a, v, hi), best = r === 1 && a.length > 1; return <span style={best ? { fontWeight: 700, color: COLORS.success } : undefined}>{txt} <small style={{ fontWeight: 400, opacity: 0.7 }}>({fa(r)})</small></span>; };
  const nm = (x: D.CompareItem) => (x.p.name.length > 16 ? x.p.name.slice(0, 16) + "…" : x.p.name);
  const base = { size: "small" as const, pagination: false as const, scroll: { x: "max-content" as const }, rowKey: (x: D.CompareItem) => x.p.id, dataSource: L };
  const first = { title: "پروژه", render: (_: unknown, x: D.CompareItem) => nm(x), fixed: "left" as const };
  return (
    <Card className="content-card" title="مقایسهٔ پروژه‌های ارزیابی‌شده">
      <Space direction="vertical" style={{ width: "100%" }}>
        <Typography.Text type="secondary">{fa(L.length)} پروژهٔ ارزیابی‌شده مقایسه می‌شود. عدد داخل پرانتز رتبهٔ پروژه در همان ستون است و بهترین رتبه با رنگ سبز مشخص می‌شود.{one ? " (فعلاً فقط یک پروژه دارای امتیاز است.)" : ""}</Typography.Text>
        <b>۱. جایگاه کلی و سطح تعالی</b>
        <Table {...base} columns={[{ title: "رتبه", render: (_, x) => <b>{fa(D.rankOf(T, x.t))}</b> }, first, { title: "امتیاز", render: (_, x) => f1(x.t) }, { title: "ستارهٔ تعالی", render: (_, x) => (D.starOf(x.t) ? `${"⭐".repeat(Math.min(D.starOf(x.t), 5))}${D.starOf(x.t) > 5 ? "+" : ""} ${fa(D.starOf(x.t))}` : "زیر ۳★") }, { title: "باند امتیازی", render: (_, x) => D.baldOf(x.t / 10) }, { title: "تا سطح بعد", render: (_, x) => D.nextStar(x.t) }, { title: "سطح ملی", render: (_, x) => x.award }]} />
        <b>۲. رتبه‌بندی در هر معیار</b>
        <Table {...base} columns={[first, ...CRITERIA.map((x, c) => ({ title: <span title={x.n}>{fa(c + 1)}</span>, render: (_: unknown, y: D.CompareItem) => rk(L.map((z) => z.cr[c]!), y.cr[c]!, true, `${fa(y.cr[c]!)}٪`) }))]} />
        <Typography.Text type="secondary">ستون‌ها: {CRITERIA.map((x, c) => `${fa(c + 1)} ${x.n}`).join(" · ")}</Typography.Text>
        <b>۳. رتبه‌بندی در زیرمعیارها</b>
        <Select style={{ maxWidth: 360 }} value={cc} aria-label="انتخاب معیار" onChange={setCc} options={CRITERIA.map((x, c) => ({ value: c, label: `${fa(c + 1)}. ${x.n}` }))} />
        <Table size="small" pagination={false} scroll={{ x: true }} rowKey="i" dataSource={CRITERIA[cc]!.s.map((_, i) => ({ i }))} columns={[
          { title: "زیرمعیار", render: (_, r) => D.subTitle(cc, r.i) },
          ...L.map((x) => ({ title: nm(x), render: (_: unknown, r: { i: number }) => rk(L.map((z) => z.sb[cc]![r.i]!), x.sb[cc]![r.i]!, true, `${fa(x.sb[cc]![r.i]!)}٪`) })),
          { title: "برترین", render: (_, r) => { const a = L.map((x) => x.sb[cc]![r.i]!), mx = Math.max(...a); return mx > 0 && !one ? L.filter((x) => Math.round(x.sb[cc]![r.i]! * 10) === Math.round(mx * 10)).map(nm).join("، ") : "—"; } },
        ]} />
        <b>۴. شاخص‌های تعالی (مبتنی بر منطق تعالی سازمانی)</b>
        <Table {...base} columns={[first, { title: "توانمندساز", render: (_, x) => rk(L.map((z) => z.en), x.en, true, `${fa(x.en)}٪`) }, { title: "نتایج", render: (_, x) => rk(L.map((z) => z.rs), x.rs, true, `${fa(x.rs)}٪`) }, { title: "فاصلهٔ نتایج − توانمندساز", render: (_, x) => { const g = Math.round(x.rs - x.en); return <span style={{ color: Math.abs(x.rs - x.en) >= 15 ? COLORS.warning : undefined }}>{g > 0 ? "+" : ""}{fa(g)}</span>; } }, { title: "توازن (پراکندگی)", render: (_, x) => rk(L.map((z) => z.sd), x.sd, false, fa(x.sd)) }, { title: "قوت ≥۷۵٪", render: (_, x) => rk(L.map((z) => z.st), x.st, true, fa(x.st)) }, { title: "ضعف <۵۰٪", render: (_, x) => rk(L.map((z) => z.wk), x.wk, false, fa(x.wk)) }]} />
        <Typography.Text type="secondary">توازن: انحراف معیار درصد تحقق هفت معیار؛ کمتر یعنی پروفایل متوازن‌تر. فاصلهٔ بیش از ±۱۵ واحد (نارنجی) یعنی توانمندسازها و نتایج همخوان نیستند (تفسیر پیشنهادی برنامه).</Typography.Text>
        <b>۵. پروفایل رادار (RADAR)</b>
        <Table {...base} columns={[first, ...["رویکرد", "جاری‌سازی", "ارزیابی و اصلاح", "مربوط‌بودن (نتایج)", "عملکرد (نتایج)"].map((t, k) => ({ title: t, render: (_: unknown, x: D.CompareItem) => rk(L.map((z) => [...z.el, ...z.rl][k]!), [...x.el, ...x.rl][k]!, true, `${fa([...x.el, ...x.rl][k]!)}٪`) }))]} />
        <b>۶. مراجع و روش مقایسه</b>
        <ul style={{ margin: 0, paddingInlineStart: 20, lineHeight: 1.9 }}>
          <li><b>ستاره‌های تعالی سازمانی:</b> ۳★ از ۳۰۰، ۴★ از ۴۰۰، ۵★ از ۵۰۰، ۶★ از ۶۰۰ و ۷★ از ۷۰۰ امتیاز از ۱۰۰۰. منابع: <a href="https://efqm.org/assess/" target="_blank" rel="noopener noreferrer">efqm.org/assess</a> · <a href="https://shop.efqm.org/recognition-database-page3/" target="_blank" rel="noopener noreferrer">پایگاه سازمان‌های دارای نشان</a></li>
          <li><b>باند امتیازی:</b> نسبت امتیاز کل به ۱۰۰۰ بر اساس باندهای مقیاس‌گذاری Baldrige/NIST؛ برچسب‌ها تقریبی و ترجمهٔ برنامه است.</li>
          <li><b>رتبه‌بندی:</b> رتبهٔ رقابتی (امتیاز برابر، رتبهٔ برابر) بر اساس یک رقم اعشار.</li>
          <li><b>محدودیت:</b> میانگین امتیاز صنایع یا کشورها به‌صورت عمومی منتشر نشده است؛ مقایسه با «آستانه‌های مرجع» و «سایر پروژه‌های خودتان» انجام می‌شود.</li>
        </ul>
      </Space>
    </Card>
  );
}
