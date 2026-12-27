import { Radio } from "antd";
import { faYear, jalaliYear } from "../../lib/years";

/** One button per Persian year (current year first); picking a year shows that period's records. */
/** `withAll` adds a first button (value 0) that shows every year. */
export default function YearButtons({ years, value, onChange, counts, withAll }: { years: number[]; value: number; onChange: (y: number) => void; counts?: Record<number, number>; withAll?: boolean }) {
  const current = jalaliYear();
  return (
    <Radio.Group className="year-buttons" optionType="button" buttonStyle="solid" aria-label="انتخاب سال" value={value} onChange={(e) => onChange(Number(e.target.value))}
      options={[...(withAll ? [{ value: 0, label: "همهٔ سال‌ها" }] : []), ...years.map((y) => ({ value: y, label: `${faYear(y)}${y === current ? " (سال جاری)" : ""}${counts ? ` · ${faYear(counts[y] ?? 0)}` : ""}` }))]} />
  );
}
