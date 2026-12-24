/** Gregorian ⇄ Jalali (Solar Hijri) conversion, dependency-free (algorithm by Borkowski, as used by jalaali-js). */
export type YMD = [number, number, number];

export function toJalali(gy: number, gm: number, gd: number): YMD {
  const cum = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334];
  const gy2 = gm > 2 ? gy + 1 : gy;
  let days = 355666 + 365 * gy + Math.floor((gy2 + 3) / 4) - Math.floor((gy2 + 99) / 100) + Math.floor((gy2 + 399) / 400) + gd + cum[gm - 1]!;
  let jy = -1595 + 33 * Math.floor(days / 12053);
  days %= 12053;
  jy += 4 * Math.floor(days / 1461);
  days %= 1461;
  if (days > 365) { jy += Math.floor((days - 1) / 365); days = (days - 1) % 365; }
  const jm = days < 186 ? 1 + Math.floor(days / 31) : 7 + Math.floor((days - 186) / 30);
  const jd = 1 + (days < 186 ? days % 31 : (days - 186) % 30);
  return [jy, jm, jd];
}

export function toGregorian(jy: number, jm: number, jd: number): YMD {
  const y = jy + 1595;
  let days = -355668 + 365 * y + Math.floor(y / 33) * 8 + Math.floor(((y % 33) + 3) / 4) + jd + (jm < 7 ? (jm - 1) * 31 : (jm - 7) * 30 + 186);
  let gy = 400 * Math.floor(days / 146097);
  days %= 146097;
  if (days > 36524) { days -= 1; gy += 100 * Math.floor(days / 36524); days %= 36524; if (days >= 365) days += 1; }
  gy += 4 * Math.floor(days / 1461);
  days %= 1461;
  if (days > 365) { gy += Math.floor((days - 1) / 365); days = (days - 1) % 365; }
  let gd = days + 1;
  const months = [0, 31, (gy % 4 === 0 && gy % 100 !== 0) || gy % 400 === 0 ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  let gm = 0;
  while (gm < 13 && gd > months[gm]!) { gd -= months[gm]!; gm += 1; }
  return [gy, gm, gd];
}

export const JALALI_MONTHS = ["فروردین", "اردیبهشت", "خرداد", "تیر", "مرداد", "شهریور", "مهر", "آبان", "آذر", "دی", "بهمن", "اسفند"] as const;
/** Saturday-first week header. */
export const JALALI_WEEKDAYS = ["ش", "ی", "د", "س", "چ", "پ", "ج"] as const;

const utcDay = ([y, m, d]: YMD) => Date.UTC(y, m - 1, d) / 86_400_000;

/** Number of days in a Jalali month (Esfand has 29 or 30). */
export function jalaliMonthLength(jy: number, jm: number): number {
  if (jm <= 6) return 31;
  if (jm <= 11) return 30;
  return utcDay(toGregorian(jy + 1, 1, 1)) - utcDay(toGregorian(jy, 12, 1));
}

/** Column of the first day of a month in a Saturday-first grid (0 = Saturday … 6 = Friday). */
export function jalaliMonthStartColumn(jy: number, jm: number): number {
  const [gy, gm, gd] = toGregorian(jy, jm, 1);
  return (new Date(gy, gm - 1, gd).getDay() + 1) % 7;
}

export const jalaliOf = (date: Date): YMD => toJalali(date.getFullYear(), date.getMonth() + 1, date.getDate());
