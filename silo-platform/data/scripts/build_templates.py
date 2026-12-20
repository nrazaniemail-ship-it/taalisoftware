#!/usr/bin/env python3
"""Build the data-collection workbooks for the Khuzestan silo platform.

Outputs (default: ../templates):
  silo_data_national.xlsx            province/national level tables (N01..N21)
  county/<slug>.xlsx                 one template per county (C01..C10), 27 files
  schema/tables.json                 machine readable description of every table

All tables are *input templates*. Cells shaded grey were pre-filled from the
initial feasibility file (slides 9 and 10 of "silo.pptx"); yellow cells are for
the data collectors. Nothing here contains invented cost, price or model
parameter values.

Run:  python3 build_templates.py [output_dir]
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

from openpyxl import Workbook
from openpyxl.formatting.rule import CellIsRule
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter
from openpyxl.worksheet.datavalidation import DataValidation

OUT = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(__file__).resolve().parents[1] / "templates"

# --------------------------------------------------------------------------
# Reference data transcribed from the initial pptx (slides 9 and 10)
# order slide 9 : conc_n conc_t metal_n metal_t semi_n semi_t tot_n tot_t
# order slide 10: uc_n uc_t cv_n cv_t imp_n imp_t new_n new_t ho_n ho_t
# --------------------------------------------------------------------------
S9_RAW = """آبادان|0 0 0 0 0 0 0 0
آغاجاری|0 0 0 0 0 0 0 0
امیدیه|0 0 0 0 2 3000 2 3000
اندیکا|0 0 0 0 0 0 0 0
اندیمشک|1 16000 2 53500 4 8500 7 78000
اهواز|2 132000 5 131000 8 72500 15 335500
ایذه|0 0 1 30000 3 37500 4 67500
باوی|0 0 0 0 1 5000 1 5000
باغملک|0 0 0 0 4 2000 4 2000
بهبهان|2 56000 0 0 5 19500 7 75500
حمیدیه|0 0 0 0 2 1500 2 1500
خرمشهر|0 0 0 0 2 31000 2 31000
دزفول|3 69000 2 70000 7 24000 12 163000
دشت آزادگان|0 0 0 0 2 6000 2 6000
رامشیر|0 0 0 0 2 5000 2 5000
رامهرمز|1 50000 1 30000 4 6000 6 86000
شادگان|0 0 0 0 3 4000 3 4000
شوش|1 50000 0 0 9 184000 10 234000
شوشتر|3 48000 1 8000 5 28000 9 84000
کارون|0 0 0 0 1 5000 1 5000
گتوند|0 0 0 0 3 9500 3 9500
لالی|0 0 0 0 1 1000 1 1000
ماهشهر|0 0 0 0 2 15500 2 15500
مسجدسلیمان|0 0 0 0 2 16000 2 16000
هفتگل|0 0 0 0 2 1000 2 1000
هندیجان|0 0 0 0 2 2000 2 2000
هویزه|0 0 0 0 2 10000 2 10000"""

S10_RAW = """آبادان|0 0 0 0 0 0 0 0 0 0
آغاجاری|0 0 0 0 0 0 0 0 0 0
امیدیه|0 0 0 0 0 0 0 0 0 0
اندیکا|0 0 0 0 0 0 1 20000 1 20000
اندیمشک|2 30000 0 0 2 30000 0 0 5 99500
اهواز|0 0 3 60000 3 60000 0 0 10 323000
ایذه|0 0 1 10000 1 10000 1 30000 3 70000
باوی|0 0 0 0 0 0 1 30000 1 30000
باغملک|1 20000 0 0 1 20000 1 20000 2 40000
بهبهان|0 0 2 20000 2 20000 2 60000 6 136000
حمیدیه|2 60000 0 0 2 60000 2 60000 4 120000
خرمشهر|0 0 0 0 0 0 1 30000 1 30000
دزفول|0 0 3 30000 3 30000 0 0 8 169000
دشت آزادگان|1 40000 1 10000 1 30000 2 60000 3 90000
رامشیر|0 0 0 0 0 0 1 30000 1 30000
رامهرمز|0 0 1 10000 1 10000 0 0 3 90000
شادگان|2 60000 0 0 2 60000 0 0 2 60000
شوش|2 50000 5 100000 7 150000 1 30000 9 230000
شوشتر|4 112000 2 20000 5 102000 0 0 9 158000
کارون|0 0 0 0 0 0 1 30000 1 30000
گتوند|0 0 0 0 0 0 2 60000 2 60000
لالی|0 0 0 0 0 0 1 10000 1 10000
ماهشهر|0 0 2 20000 2 20000 0 0 2 20000
مسجدسلیمان|1 20000 1 10000 2 30000 0 0 2 30000
هفتگل|0 0 0 0 0 0 1 10000 1 10000
هندیجان|1 20000 0 0 0 0 1 30000 1 30000
هویزه|0 0 0 0 0 0 1 30000 1 30000"""

S9_TOTAL = [13, 421000, 12, 322500, 78, 497500, 103, 1241000]
S10_TOTAL = [16, 412000, 21, 290000, 34, 632000, 20, 540000, 79, 1915500]

SLUG = {
    "آبادان": "abadan", "آغاجاری": "aghajari", "امیدیه": "omidiyeh", "اندیکا": "andika",
    "اندیمشک": "andimeshk", "اهواز": "ahvaz", "ایذه": "izeh", "باوی": "bavi",
    "باغملک": "baghmalek", "بهبهان": "behbahan", "حمیدیه": "hamidiyeh", "خرمشهر": "khorramshahr",
    "دزفول": "dezful", "دشت آزادگان": "dasht-azadegan", "رامشیر": "ramshir", "رامهرمز": "ramhormoz",
    "شادگان": "shadegan", "شوش": "shush", "شوشتر": "shushtar", "کارون": "karun",
    "گتوند": "gotvand", "لالی": "lali", "ماهشهر": "mahshahr", "مسجدسلیمان": "masjed-soleyman",
    "هفتگل": "haftkel", "هندیجان": "hendijan", "هویزه": "hoveyzeh",
}


def parse(raw):
    out = {}
    for line in raw.splitlines():
        name, rest = line.split("|")
        out[name] = list(map(int, rest.split()))
    return out


S9 = parse(S9_RAW)
S10 = parse(S10_RAW)
COUNTIES = list(S9.keys())
assert len(COUNTIES) == 27 and set(S9) == set(S10) == set(SLUG)

# --------------------------------------------------------------------------
# Styling helpers
# --------------------------------------------------------------------------
F_TITLE = Font(name="Calibri", size=14, bold=True, color="FFFFFF")
F_HEAD = Font(bold=True, color="FFFFFF")
F_SMALL = Font(size=9, italic=True, color="666666")
FILL_TITLE = PatternFill("solid", fgColor="0F5F55")
FILL_HEAD = PatternFill("solid", fgColor="1D7A6E")
FILL_PRE = PatternFill("solid", fgColor="E3E3E3")
FILL_IN = PatternFill("solid", fgColor="FFF6CC")
FILL_CALC = PatternFill("solid", fgColor="DCEBFA")
THIN = Side(style="thin", color="BBBBBB")
BORDER = Border(left=THIN, right=THIN, top=THIN, bottom=THIN)
WRAP = Alignment(wrap_text=True, vertical="center", horizontal="center")
LEFT = Alignment(wrap_text=True, vertical="top", horizontal="right")

PROV = [
    ("source_tag", "برچسب منبع", "م/ف/مش", ("l", ["م", "ف", "مش"])),
    ("source_doc", "منبع / سند", "", "t"),
    ("data_date", "سال / تاریخ داده", "", "t"),
    ("provider", "سازمان / فرد ارائه‌دهنده", "", "t"),
]
FIRST_ROW = 7
CATALOG: list[dict] = []


def _col_width(label: str) -> float:
    return max(13.0, min(38.0, len(label) * 1.25 + 4))


def _validation(kind, rng):
    if isinstance(kind, tuple) and kind[0] == "l":
        f = '"' + ",".join(kind[1]) + '"'
        assert len(f) < 255, f
        dv = DataValidation(type="list", formula1=f, allow_blank=True)
    elif kind == "p":
        dv = DataValidation(type="decimal", operator="between", formula1="0", formula2="100", allow_blank=True)
    elif kind == "n":
        dv = DataValidation(type="decimal", operator="greaterThanOrEqual", formula1="0", allow_blank=True)
    elif kind == "i":
        dv = DataValidation(type="whole", operator="greaterThanOrEqual", formula1="0", allow_blank=True)
    else:
        return None
    dv.error = "مقدار نامعتبر است"
    dv.errorTitle = "خطای ورودی"
    dv.add(rng)
    return dv


def start_sheet(wb, code, short, title, purpose, cols, priority, modules, prov=True):
    name = f"{code}_{short}"
    assert len(name) <= 31 and not any(ch in name for ch in ':\\/?*[]'), name
    ws = wb.create_sheet(name)
    ws.sheet_view.rightToLeft = True
    allcols = list(cols) + (PROV if prov else [])
    n = len(allcols)
    ws.merge_cells(start_row=1, start_column=1, end_row=1, end_column=max(n, 6))
    ws["A1"] = f"{code} — {title}"
    ws["A1"].font = F_TITLE
    ws["A1"].fill = FILL_TITLE
    ws["A1"].alignment = Alignment(horizontal="right", vertical="center")
    ws.row_dimensions[1].height = 26
    ws.merge_cells(start_row=2, start_column=1, end_row=3, end_column=max(n, 6))
    ws["A2"] = purpose + "  |  اولویت: " + priority + "  |  مصرف‌کننده: " + modules
    ws["A2"].alignment = LEFT
    for i, (key, label, unit, kind) in enumerate(allcols, start=1):
        c = ws.cell(row=4, column=i, value=label)
        c.font, c.fill, c.alignment, c.border = F_HEAD, FILL_HEAD, WRAP, BORDER
        u = ws.cell(row=5, column=i, value=unit)
        u.font, u.alignment = F_SMALL, WRAP
        k = ws.cell(row=6, column=i, value=key)
        k.font, k.alignment = Font(size=8, color="999999"), WRAP
        ws.column_dimensions[get_column_letter(i)].width = _col_width(label)
    ws.row_dimensions[4].height = 34
    ws.freeze_panes = ws.cell(row=FIRST_ROW, column=2)
    CATALOG.append({
        "code": code, "sheet": name, "title": title, "purpose": purpose, "priority": priority,
        "modules": modules,
        "columns": [{"key": k, "label": l, "unit": u, "kind": ("list:" + "|".join(kd[1])) if isinstance(kd, tuple) else kd}
                    for k, l, u, kd in allcols],
    })
    return ws, allcols


def fill_rows(ws, allcols, prefilled, blank):
    """prefilled: list of dict(key->value) (grey); blank: number of yellow rows."""
    n = len(allcols)
    r = FIRST_ROW
    for row in prefilled:
        for i, (key, _l, _u, _k) in enumerate(allcols, start=1):
            c = ws.cell(row=r, column=i, value=row.get(key))
            c.border = BORDER
            c.fill = FILL_PRE if key in row else FILL_IN
            c.alignment = Alignment(horizontal="right", vertical="center", wrap_text=True)
        r += 1
    for _ in range(blank):
        for i in range(1, n + 1):
            c = ws.cell(row=r, column=i)
            c.border = BORDER
            c.fill = FILL_IN
        r += 1
    last = r - 1
    if last >= FIRST_ROW:
        for i, (_key, _l, _u, kind) in enumerate(allcols, start=1):
            col = get_column_letter(i)
            dv = _validation(kind, f"{col}{FIRST_ROW}:{col}{last}")
            if dv:
                ws.add_data_validation(dv)
    return FIRST_ROW, last


def table(wb, code, short, title, purpose, cols, priority, modules, prefilled=None, blank=30, prov=True):
    ws, allcols = start_sheet(wb, code, short, title, purpose, cols, priority, modules, prov)
    fill_rows(ws, allcols, prefilled or [], blank)
    return ws


# --------------------------------------------------------------------------
# Column shorthands
# --------------------------------------------------------------------------
T, N, I, P = "t", "n", "i", "p"
YESNO = ("l", ["بله", "خیر", "نامشخص"])
FAC_TYPES = ("l", ["سیلوی بتنی", "سیلوی فلزی", "انبار نیمه‌مکانیزه", "انبار ساده/روباز", "سردخانه/انبار آرد"])
STATUS = ("l", ["فعال", "نیمه‌فعال", "متوقف", "در دست احداث", "منقضی/لغو"])
YEARS = [1400, 1401, 1402, 1403, 1404]
MONTHS = ["فروردین", "اردیبهشت", "خرداد", "تیر", "مرداد", "شهریور", "مهر", "آبان", "آذر", "دی", "بهمن", "اسفند"]
FAC_NAMES = ["سیلوی بتنی", "سیلوی فلزی", "انبار نیمه‌مکانیزه", "تبدیل نیمه‌مکانیزه به سیلو"]


# ==========================================================================
# NATIONAL / PROVINCIAL WORKBOOK
# ==========================================================================
def stated_vs_calc_issues():
    issues = []

    def add(sheet, county, sev, desc, stated, computed, question):
        issues.append({"sheet": sheet, "county": county, "severity": sev, "description": desc,
                       "stated": stated, "computed": computed, "question": question})

    for c in COUNTIES:
        uc_n, uc_t, cv_n, cv_t, im_n, im_t, nw_n, nw_t, ho_n, ho_t = S10[c]
        if uc_n + cv_n != im_n or uc_t + cv_t != im_t:
            add("S10", c, "بالا", "جمع «در دست احداث + تبدیل» با ستون «جمع پیش‌بینی احداث برای بهبود وضع موجود» برابر نیست.",
                f"{im_n} واحد / {im_t:,} تن", f"{uc_n + cv_n} واحد / {uc_t + cv_t:,} تن",
                "کدام درست است: اجزا یا جمع؟ جمع افق همین ردیف با کدام عدد محاسبه شده؟")
    add("S10", "کل استان", "بالا", "جمع ستون‌های «در دست احداث» و «تبدیل» با جمع اعلام‌شده‌ی بهبود وضع موجود برابر نیست.",
        f"{S10_TOTAL[4]} واحد / {S10_TOTAL[5]:,} تن",
        f"{S10_TOTAL[0] + S10_TOTAL[2]} واحد / {S10_TOTAL[1] + S10_TOTAL[3]:,} تن",
        "اختلاف دقیقاً برابر مجموع خطاهای سه شهرستان بالاست (دشت آزادگان، شوشتر، هندیجان).")
    ex_n = sum(S9[c][0] + S9[c][2] for c in COUNTIES)
    ex_t = sum(S9[c][1] + S9[c][3] for c in COUNTIES)
    ho_n_calc = ex_n + S10_TOTAL[0] + S10_TOTAL[2] + S10_TOTAL[6]
    ho_t_calc = ex_t + S10_TOTAL[1] + S10_TOTAL[3] + S10_TOTAL[7]
    add("S10", "کل استان", "بالا", "اگر اجزا (در دست احداث و تبدیل) درست باشند، جمع سیلوها در افق بیش از عدد اسلاید می‌شود.",
        f"{S10_TOTAL[8]} واحد / {S10_TOTAL[9]:,} تن", f"{ho_n_calc} واحد / {ho_t_calc:,} تن",
        "عدد افق باید بر مبنای کدام نسخه محاسبه شود؟")
    add("S10", "کل استان", "پرسش", "جمع کل «سیلوها در افق» ظرفیت انبارهای نیمه‌مکانیزه موجود را شامل نمی‌شود (۴۹۷٬۵۰۰ تن در اسلاید ۹).",
        "—", f"{S9_TOTAL[5]:,} تن خارج از جمع",
        "آیا نیمه‌مکانیزه‌ها در افق حذف می‌شوند، باقی می‌مانند یا فقط برخی تبدیل می‌شوند؟")
    over = [c for c in COUNTIES if S10[c][3] > S9[c][5]]
    if over:
        add("S10", "، ".join(over), "پرسش", "ظرفیت پیشنهادی برای «تبدیل» از ظرفیت انبارهای نیمه‌مکانیزه موجود همان شهرستان بیشتر است.",
            "—", "؛ ".join(f"{c}: تبدیل {S10[c][3]:,} در برابر موجود {S9[c][5]:,}" for c in over),
            "آیا تبدیل با افزایش ظرفیت همراه است، یا ظرفیت‌ها اشتباه‌اند؟")
    small = [c for c in COUNTIES if S9[c][4] > 0 and S9[c][5] / S9[c][4] < 1000]
    big = [c for c in COUNTIES if S9[c][4] > 0 and S9[c][5] / S9[c][4] > 15000]
    add("S9", "، ".join(small + big), "پرسش", "میانگین ظرفیت هر انبار نیمه‌مکانیزه در این شهرستان‌ها بسیار کوچک یا بسیار بزرگ است.",
        "—", "؛ ".join(f"{c}: {S9[c][5] / S9[c][4]:,.0f} تن" for c in small + big),
        "احتمال خطای واحد/تایپی یا تفاوت تعریف «انبار»؛ مرور فهرست تک‌تک انبارها لازم است.")
    zero = [c for c in COUNTIES if sum(S9[c]) == 0 and sum(S10[c]) == 0]
    add("S9/S10", "، ".join(zero), "پرسش", "هیچ ظرفیت موجود یا پیش‌بینی‌شده‌ای ثبت نشده است.",
        "—", "—", "آیا عمداً صفر است (تولید/خرید ندارد) یا داده ثبت نشده؟")
    add("S10", "رامشیر، شادگان، شوشتر", "پرسش", "در اسلاید ۱۰ سه خانه کاملاً خالی است (ظرفیت تبدیل رامشیر و شادگان، تعداد احداث جدید شوشتر)؛ در قالب صفر گذاشته شده است.",
        "خالی", "۰", "آیا واقعاً صفر است یا داده ثبت نشده؟")
    add("S10", "کل استان", "پرسش", "ستون «احداث جدید برای افق» در سرتیتر فقط «سیلوی بتنی» است، اما ستون‌های «در دست احداث» و «تبدیل» «بتنی و فلزی» هستند.",
        "—", "—", "آیا احداث جدید فقط بتنی است (مطابق پیشنهاد ۱ اسلاید ۲۰)؟ مدل این را به‌صورت قید در نظر می‌گیرد.")
    add("S9/S10", "کل استان", "متوسط", "تاریخ مبنای داده و تعریف «ظرفیت» (اسمی یا مؤثر؛ فقط گندم یا همه غلات) در فایل ذکر نشده است.",
        "—", "—", "تاریخ اخذ آمار، سازمان منبع و تعریف ظرفیت را مشخص کنید.")
    add("S14", "کل استان", "پرسش", "عبارت «توان تولید تا بیش از ۲ میلیون تن در صورت اجرای کامل طرح ۵۵۰ هزار هکتاری» محصول و سال مشخص ندارد.",
        "> ۲٬۰۰۰٬۰۰۰ تن", "—", "گندم؟ همه غلات؟ تولید کل یا خرید دولتی؟ در کدام سال؟ جدول C01 باید این را به تفکیک شهرستان روشن کند.")
    return issues


def build_national() -> Workbook:
    wb = Workbook()
    wb.remove(wb.active)

    # ---- N01 counties
    table(wb, "N01", "شهرستان‌ها", "فهرست و مشخصات پایه شهرستان‌ها",
          "فهرست ۲۷ شهرستان با مختصات مرکز و سطح اراضی؛ کلید اتصال همه جدول‌ها.",
          [("county_code", "کد شهرستان", "", T), ("county_name", "نام شهرستان", "", T), ("slug", "شناسه لاتین", "", T),
           ("lat", "عرض جغرافیایی *", "درجه", N), ("lon", "طول جغرافیایی *", "درجه", N),
           ("area_irrigated_ha", "سطح اراضی آبی", "هکتار", N), ("area_rainfed_ha", "سطح اراضی دیم", "هکتار", N),
           ("elevation_m", "ارتفاع", "متر", N), ("nearest_port", "نزدیک‌ترین بندر/مرز", "", T),
           ("dist_port_km", "فاصله تا آن", "km", N)],
          "P0", "همه ماژول‌ها",
          [{"county_code": i + 1, "county_name": c, "slug": SLUG[c]} for i, c in enumerate(COUNTIES)], blank=0)

    # ---- N02 / N03 (custom with formulas)
    ws2, cols2 = start_sheet(
        wb, "N02", "موجود_ص9", "وضع موجود سیلوها (اسلاید ۹) + کنترل جمع",
        "اعداد از فایل اولیه پیش‌پر شده‌اند. ستون‌های آبی کنترل جمع‌اند؛ مقدار غیرصفر یعنی ناسازگاری.",
        [("county_name", "شهرستان", "", T), ("conc_n", "سیلوی بتنی - تعداد", "واحد", I), ("conc_t", "سیلوی بتنی - ظرفیت", "تن", N),
         ("metal_n", "سیلوی فلزی - تعداد", "واحد", I), ("metal_t", "سیلوی فلزی - ظرفیت", "تن", N),
         ("semi_n", "نیمه‌مکانیزه - تعداد", "واحد", I), ("semi_t", "نیمه‌مکانیزه - ظرفیت", "تن", N),
         ("tot_n", "جمع اعلام‌شده - تعداد", "واحد", I), ("tot_t", "جمع اعلام‌شده - ظرفیت", "تن", N),
         ("chk_n", "کنترل تعداد (باید ۰ باشد)", "", N), ("chk_t", "کنترل ظرفیت (باید ۰ باشد)", "", N)],
        "P0", "ضرورت‌سنجی، اعتبارسنجی داده", prov=False)
    r = FIRST_ROW
    for c in COUNTIES:
        for j, v in enumerate([c] + S9[c], start=1):
            cell = ws2.cell(row=r, column=j, value=v)
            cell.fill, cell.border = FILL_PRE, BORDER
        ws2.cell(row=r, column=10, value=f"=B{r}+D{r}+F{r}-H{r}").fill = FILL_CALC
        ws2.cell(row=r, column=11, value=f"=C{r}+E{r}+G{r}-I{r}").fill = FILL_CALC
        r += 1
    last2 = r - 1
    lab = ["جمع محاسبه‌شده", "جمع اعلام‌شده در اسلاید", "اختلاف"]
    for k in range(3):
        ws2.cell(row=r + k, column=1, value=lab[k]).font = Font(bold=True)
    for j in range(2, 10):
        L = get_column_letter(j)
        ws2.cell(row=r, column=j, value=f"=SUM({L}{FIRST_ROW}:{L}{last2})").fill = FILL_CALC
        ws2.cell(row=r + 1, column=j, value=S9_TOTAL[j - 2]).fill = FILL_PRE
        ws2.cell(row=r + 2, column=j, value=f"={L}{r}-{L}{r + 1}").fill = FILL_CALC
    ws2.conditional_formatting.add(f"J{FIRST_ROW}:K{last2}", CellIsRule(operator="notEqual", formula=["0"], fill=PatternFill("solid", bgColor="F4B6B6")))
    N02 = ws2.title

    ws3, cols3 = start_sheet(
        wb, "N03", "افق_ص10", "پیش‌بینی احداث و افق (اسلاید ۱۰) + کنترل جمع",
        "اعداد از فایل اولیه پیش‌پر شده‌اند. ستون‌های آبی کنترل جمع‌اند. ظرفیت موجود (بتنی+فلزی) از N02 خوانده می‌شود.",
        [("county_name", "شهرستان", "", T),
         ("uc_n", "در دست احداث - تعداد", "واحد", I), ("uc_t", "در دست احداث - ظرفیت", "تن", N),
         ("cv_n", "تبدیل نیمه‌مکانیزه - تعداد", "واحد", I), ("cv_t", "تبدیل نیمه‌مکانیزه - ظرفیت", "تن", N),
         ("im_n", "جمع بهبود وضع موجود - تعداد", "واحد", I), ("im_t", "جمع بهبود وضع موجود - ظرفیت", "تن", N),
         ("nw_n", "احداث جدید برای افق - تعداد", "واحد", I), ("nw_t", "احداث جدید برای افق - ظرفیت", "تن", N),
         ("ho_n", "جمع سیلوها در افق - تعداد", "واحد", I), ("ho_t", "جمع سیلوها در افق - ظرفیت", "تن", N),
         ("ex_n", "موجود بتنی+فلزی - تعداد (از N02)", "واحد", I), ("ex_t", "موجود بتنی+فلزی - ظرفیت (از N02)", "تن", N),
         ("chk_imp_n", "کنترل جمع بهبود - تعداد", "", N), ("chk_imp_t", "کنترل جمع بهبود - ظرفیت", "", N),
         ("chk_ho_n", "کنترل افق - تعداد", "", N), ("chk_ho_t", "کنترل افق - ظرفیت", "", N),
         ("cv_gt_semi", "تبدیل بیش از ظرفیت نیمه‌مکانیزه؟", "", T)],
        "P0", "ضرورت‌سنجی، اعتبارسنجی داده", prov=False)
    r = FIRST_ROW
    rng2 = f"'{N02}'!$A${FIRST_ROW}:$K${last2}"
    for c in COUNTIES:
        for j, v in enumerate([c] + S10[c], start=1):
            cell = ws3.cell(row=r, column=j, value=v)
            cell.fill, cell.border = FILL_PRE, BORDER
        ws3.cell(row=r, column=12, value=f"=VLOOKUP($A{r},{rng2},2,FALSE)+VLOOKUP($A{r},{rng2},4,FALSE)")
        ws3.cell(row=r, column=13, value=f"=VLOOKUP($A{r},{rng2},3,FALSE)+VLOOKUP($A{r},{rng2},5,FALSE)")
        ws3.cell(row=r, column=14, value=f"=B{r}+D{r}-F{r}")
        ws3.cell(row=r, column=15, value=f"=C{r}+E{r}-G{r}")
        ws3.cell(row=r, column=16, value=f"=L{r}+F{r}+H{r}-J{r}")
        ws3.cell(row=r, column=17, value=f"=M{r}+G{r}+I{r}-K{r}")
        ws3.cell(row=r, column=18, value=f'=IF(E{r}>VLOOKUP($A{r},{rng2},7,FALSE),"بررسی","")')
        for j in range(12, 19):
            ws3.cell(row=r, column=j).fill = FILL_CALC
        r += 1
    last3 = r - 1
    for k, text in enumerate(["جمع محاسبه‌شده", "جمع اعلام‌شده در اسلاید", "اختلاف"]):
        ws3.cell(row=r + k, column=1, value=text).font = Font(bold=True)
    for j in range(2, 12):
        L = get_column_letter(j)
        ws3.cell(row=r, column=j, value=f"=SUM({L}{FIRST_ROW}:{L}{last3})").fill = FILL_CALC
        ws3.cell(row=r + 1, column=j, value=S10_TOTAL[j - 2]).fill = FILL_PRE
        ws3.cell(row=r + 2, column=j, value=f"={L}{r}-{L}{r + 1}").fill = FILL_CALC
    ws3.conditional_formatting.add(f"N{FIRST_ROW}:Q{last3}", CellIsRule(operator="notEqual", formula=["0"], fill=PatternFill("solid", bgColor="F4B6B6")))

    # ---- N04 issues
    issues = stated_vs_calc_issues()
    rows = [{"issue_id": f"DI-{i + 1:03d}", "sheet": it["sheet"], "county": it["county"], "severity": it["severity"],
             "description": it["description"], "stated": it["stated"], "computed": it["computed"],
             "question": it["question"], "status": "باز"} for i, it in enumerate(issues)]
    table(wb, "N04", "مسائل_داده", "فهرست مسائل و ابهام‌های داده فایل اولیه",
          "نتیجه اعتبارسنجی خودکار اسلاید ۹ و ۱۰ (اسلاید ۹ کاملاً سازگار است). برای هر مورد پاسخ و منبع را ثبت کنید.",
          [("issue_id", "شناسه", "", T), ("sheet", "منبع", "", T), ("county", "شهرستان", "", T),
           ("severity", "شدت", "", ("l", ["بالا", "متوسط", "پرسش"])), ("description", "شرح", "", T),
           ("stated", "عدد اعلام‌شده", "", T), ("computed", "عدد محاسبه‌شده", "", T), ("question", "پرسش از مالک داده", "", T),
           ("status", "وضعیت", "", ("l", ["باز", "در حال بررسی", "حل شد"])), ("resolution", "پاسخ/اصلاح نهایی", "", T),
           ("resolved_by", "تأییدکننده", "", T)],
          "P0", "اعتبارسنجی داده", rows, blank=15, prov=False)

    # ---- N05 distance / time matrices
    for code, short, title, unit in [("N05", "ماتریس_فاصله", "ماتریس فاصله جاده‌ای بین مراکز شهرستان‌ها", "km"),
                                     ("N06", "ماتریس_زمان", "ماتریس زمان سفر کامیون بین مراکز شهرستان‌ها", "دقیقه")]:
        ws, _ = start_sheet(wb, code, short, title,
                            f"مقدار هر خانه ({unit}) از مرکز ردیف به مرکز ستون. اگر خالی بماند، بعداً از شبکه جاده OpenStreetMap محاسبه می‌شود.",
                            [("from_county", "از \\ به", "", T)] + [(SLUG[c], c, unit, N) for c in COUNTIES],
                            "P1", "مکان‌یابی، زنجیره تأمین", prov=False)
        for i, c in enumerate(COUNTIES):
            r = FIRST_ROW + i
            ws.cell(row=r, column=1, value=c).fill = FILL_PRE
            for j in range(len(COUNTIES)):
                cell = ws.cell(row=r, column=2 + j, value=0 if i == j else None)
                cell.fill = FILL_PRE if i == j else FILL_IN
                cell.border = BORDER

    # ---- N07 ports / borders
    table(wb, "N07", "بنادر_و_مرزها", "بنادر، مرزها و ایستگاه‌های ریلی مرتبط با غلات",
          "نقاط ورود/خروج غلات استان (مثلاً شلمچه، چزابه، بنادر خلیج فارس).",
          [("node_id", "شناسه", "", T), ("name", "نام", "", T),
           ("node_type", "نوع", "", ("l", ["بندر", "مرز زمینی", "ایستگاه راه‌آهن", "اسکله غلات"])),
           ("county", "شهرستان", "", T), ("lat", "عرض جغرافیایی", "درجه", N), ("lon", "طول جغرافیایی", "درجه", N),
           ("annual_grain_throughput_t", "عبور سالانه غلات", "تن", N), ("unloading_rate_tph", "نرخ تخلیه", "تن/ساعت", N),
           ("storage_capacity_t", "ظرفیت ذخیره در محل", "تن", N), ("imports_t_year", "واردات سالانه گندم", "تن", N),
           ("exports_t_year", "صادرات سالانه", "تن", N)], "P1", "زنجیره تأمین، مکان‌یابی", blank=15)

    # ---- N08 neighbours
    nb = ["ایلام", "کرمانشاه", "لرستان", "چهارمحال و بختیاری", "کهگیلویه و بویراحمد", "بوشهر", "اصفهان"]
    table(wb, "N08", "استان‌های_همجوار", "تقاضا و عرضه استان‌های همجوار که از خوزستان تأمین می‌شوند (اسلاید ۱۷)",
          "فهرست استان‌ها از فایل اولیه آمده؛ اعداد را تکمیل کنید.",
          [("province", "استان", "", T), ("wheat_demand_t", "نیاز سالانه گندم", "تن", N),
           ("local_production_t", "تولید/خرید داخلی استان", "تن", N), ("supply_from_khuz_t", "تأمین از خوزستان", "تن", N),
           ("entry_hub", "نقطه تحویل پیشنهادی در خوزستان", "", T), ("route_km", "فاصله حمل", "km", N),
           ("storage_need_t", "نیاز به ذخیره‌سازی در خوزستان", "تن", N)],
          "P1", "ضرورت‌سنجی، زنجیره تأمین", [{"province": p} for p in nb], blank=3)

    # ---- N09 CAPEX
    capex_rows = [{"facility_type": t, "capacity_class_t": cc} for t in FAC_NAMES for cc in (5000, 10000, 20000, 30000, 50000)]
    table(wb, "N09", "هزینه_احداث", "هزینه احداث بر حسب نوع و رده ظرفیت (CAPEX)",
          "همه مبالغ را به ریال و با یک سال مبنای قیمت ثبت کنید. بدون عدد فرضی؛ هر عدد برچسب منبع بگیرد.",
          [("facility_type", "نوع", "", T), ("capacity_class_t", "رده ظرفیت", "تن", I),
           ("land_prep", "آماده‌سازی و زمین", "ریال", N), ("civil", "سازه و عمران", "ریال", N),
           ("equipment", "تجهیزات مکانیکی (نقاله، الواتور، تمیزکن)", "ریال", N), ("aeration", "سامانه هوادهی/خنک‌سازی", "ریال", N),
           ("monitoring", "کابل حرارتی و حسگرها", "ریال", N), ("electrical", "برق، پست و کابل‌کشی", "ریال", N),
           ("fire_safety", "ایمنی و آتش‌نشانی", "ریال", N), ("weighing_lab", "باسکول و آزمایشگاه", "ریال", N),
           ("design_permits", "طراحی، نظارت و مجوز", "ریال", N), ("contingency_pct", "پیش‌بینی نشده", "درصد", P),
           ("total_capex", "جمع هزینه احداث", "ریال", N), ("build_months", "مدت ساخت", "ماه", N),
           ("life_years", "عمر مفید", "سال", N), ("residual_pct", "ارزش اسقاط", "درصد", P),
           ("price_base_date", "سال مبنای قیمت", "", T)], "P0", "امکان‌سنجی مالی، مکان‌یابی", capex_rows, blank=5)

    # ---- N10 OPEX
    table(wb, "N10", "هزینه_بهره‌برداری", "هزینه بهره‌برداری سالانه (OPEX)",
          "برای هر نوع تأسیسات بر مبنای ظرفیت نمونه.",
          [("facility_type", "نوع", "", T), ("ref_capacity_t", "ظرفیت نمونه", "تن", I),
           ("staff_count", "تعداد کارکنان", "نفر", I), ("labor_cost_year", "هزینه نیروی انسانی", "ریال/سال", N),
           ("maintenance_pct", "نگهداری و تعمیر", "درصد CAPEX", P), ("insurance_pct", "بیمه", "درصد CAPEX", P),
           ("fumigation_per_t", "ضدعفونی و سم‌پاشی", "ریال/تن/سال", N), ("lab_cost_year", "آزمایشگاه و بازرسی", "ریال/سال", N),
           ("admin_other_year", "اداری و سایر", "ریال/سال", N), ("turnover_per_year", "دفعات گردش ظرفیت در سال", "بار", N),
           ("price_base_date", "سال مبنای قیمت", "", T)], "P0", "امکان‌سنجی مالی",
          [{"facility_type": t} for t in FAC_NAMES[:3]], blank=3)

    # ---- N11 energy
    items = ["برق صنعتی - اوج", "برق صنعتی - میان‌باری", "برق صنعتی - کم‌باری", "برق کشاورزی", "هزینه تقاضا (دیماند)",
             "هزینه انشعاب برق", "گازوئیل", "گاز طبیعی", "پتانسیل تابش خورشیدی منطقه"]
    table(wb, "N11", "انرژی_و_تعرفه", "قیمت و تعرفه انرژی", "تعرفه‌های معتبر در سال مبنا.",
          [("item", "قلم", "", T), ("unit", "واحد", "", T), ("value", "مقدار", "", N), ("valid_from", "معتبر از", "", T), ("notes", "توضیح", "", T)],
          "P0", "انرژی، امکان‌سنجی مالی", [{"item": it} for it in items], blank=5)

    # ---- N12 grain varieties
    table(wb, "N12", "ارقام_و_کیفیت_برداشت", "ارقام محصول و کیفیت اولیه در زمان برداشت",
          "برای هر رقم گندم (و در صورت نیاز جو/ذرت) میانگین/دامنه سال‌های اخیر.",
          [("crop", "محصول", "", ("l", ["گندم", "جو", "ذرت", "برنج"])), ("variety", "رقم", "", T),
           ("area_share_pct", "سهم سطح کشت", "درصد", P), ("harvest_start", "شروع برداشت", "", T), ("harvest_end", "پایان برداشت", "", T),
           ("moisture_mean", "رطوبت دانه (میانگین)", "درصد", P), ("moisture_min", "رطوبت (حداقل)", "درصد", P), ("moisture_max", "رطوبت (حداکثر)", "درصد", P),
           ("test_weight", "وزن مخصوص", "kg/hL", N), ("tkw", "وزن هزار دانه", "g", N), ("protein", "پروتئین", "درصد", P),
           ("wet_gluten", "گلوتن مرطوب", "درصد", P), ("zeleny", "عدد زلنی", "mL", N), ("falling_number", "عدد سقوط", "ثانیه", N),
           ("hardness", "سختی دانه", "", N), ("damaged_pct", "دانه آسیب‌دیده/شکسته", "درصد", P), ("sprouted_pct", "جوانه‌زده", "درصد", P),
           ("foreign_pct", "مواد خارجی", "درصد", P), ("germination_pct", "قوه نامیه", "درصد", P), ("dormancy_days", "دوره خواب پس از برداشت", "روز", N)],
          "P0", "مدل کیفیت", blank=20)

    # ---- N13 flour products
    table(wb, "N13", "محصولات_آرد", "انواع آرد و مشخصات کیفی",
          "برای هر نوع آرد تولیدی کارخانه‌های استان.",
          [("flour_type", "نوع آرد", "", T), ("extraction_pct", "درصد استحصال", "درصد", P), ("moisture_pct", "رطوبت", "درصد", P),
           ("ash_pct", "خاکستر", "درصد", P), ("protein", "پروتئین", "درصد", P), ("wet_gluten", "گلوتن مرطوب", "درصد", P),
           ("falling_number", "عدد سقوط", "ثانیه", N), ("fat_acidity", "اسیدیته چربی", "mg KOH/100g", N),
           ("packaging", "بسته‌بندی", "", T), ("storage_T_typ", "دمای معمول نگهداری", "°C", N), ("storage_rh_typ", "رطوبت نسبی معمول", "درصد", P),
           ("shelf_life_months", "ماندگاری مجاز", "ماه", N)], "P1", "مدل کیفیت آرد", blank=10)

    # ---- N14 quality standards
    params = [("رطوبت حداکثر", "گندم"), ("وزن مخصوص حداقل", "گندم"), ("مواد خارجی حداکثر", "گندم"), ("دانه آسیب‌دیده/شکسته حداکثر", "گندم"),
              ("دانه جوانه‌زده حداکثر", "گندم"), ("حشره زنده", "گندم"), ("پروتئین حداقل", "گندم"), ("گلوتن مرطوب حداقل", "گندم"),
              ("عدد سقوط حداقل", "گندم"), ("دئوکسی‌نیوالنول (DON) حداکثر", "گندم"), ("آفلاتوکسین B1 حداکثر", "گندم"),
              ("اکراتوکسین A حداکثر", "گندم"), ("زیرالنون حداکثر", "گندم"), ("رطوبت حداکثر", "آرد"), ("خاکستر", "آرد"),
              ("اسیدیته چربی حداکثر", "آرد"), ("عدد سقوط حداقل", "آرد"), ("حشره/آلودگی", "آرد")]
    table(wb, "N14", "استانداردهای_کیفی", "حدود و استانداردهای کیفی گندم و آرد",
          "حدود قابل اعمال در خرید تضمینی و تحویل؛ شماره استاندارد ملی/بین‌المللی و روش آزمون را ثبت کنید. عددی از طرف ما درج نشده است.",
          [("parameter", "شاخص", "", T), ("applies_to", "مربوط به", "", ("l", ["گندم", "آرد"])), ("grade", "درجه/طبقه", "", T),
           ("limit_type", "نوع حد", "", ("l", ["حداقل", "حداکثر"])), ("limit_value", "مقدار حد", "", N), ("unit", "واحد", "", T),
           ("standard_ref", "شماره استاندارد", "", T), ("test_method", "روش آزمون", "", T), ("penalty_rule", "کسر قیمت/جریمه در صورت تخطی", "", T),
           ("valid_from", "معتبر از", "", T)],
          "P0", "مدل کیفیت، امکان‌سنجی", [{"parameter": a, "applies_to": b} for a, b in params], blank=10)

    # ---- N15 prices
    price_items = ["قیمت خرید تضمینی گندم", "قیمت خرید توافقی گندم", "قیمت جو", "قیمت ذرت", "تعرفه انبارداری", "تعرفه پاک‌سازی",
                   "تعرفه خشک‌کردن", "قیمت آرد (نرخ مصوب)", "قیمت گندم وارداتی (تحویل بندر)", "کسر قیمت به ازای هر درصد رطوبت اضافه"]
    table(wb, "N15", "قیمت_و_تعرفه", "قیمت‌ها و تعرفه‌ها به تفکیک سال",
          "مقادیر هر سال را در ستون همان سال بنویسید (ریال بر واحد).",
          [("item", "قلم", "", T), ("unit", "واحد", "", T)] + [(f"y{y}", f"سال {y}", "", N) for y in range(1400, 1406)],
          "P0", "امکان‌سنجی مالی", [{"item": it} for it in price_items], blank=5)

    # ---- N16 finance
    table(wb, "N16", "تسهیلات_و_مالی", "منابع تأمین مالی و تسهیلات (اسلاید ۲۰)",
          "شرایط هر منبع تأمین مالی.",
          [("source", "منبع", "", T), ("rate_pct", "نرخ سود", "درصد", P), ("subsidized_rate_pct", "نرخ سود پس از یارانه", "درصد", P),
           ("term_years", "مدت بازپرداخت", "سال", N), ("grace_years", "دوره تنفس", "سال", N), ("max_capex_share_pct", "سقف سهم از CAPEX", "درصد", P),
           ("collateral", "وثیقه", "", T), ("conditions", "شرایط/اولویت", "", T)],
          "P0", "امکان‌سنجی مالی",
          [{"source": s} for s in ["بانک کشاورزی", "بانک توسعه تعاون", "بودجه عمرانی استانداری", "کمک فنی و اعتباری سازمان برنامه و بودجه (بخشی از سود و کارمزد)"]],
          blank=4)

    # ---- N17 fleet
    table(wb, "N17", "ناوگان_و_حمل", "ناوگان و نرخ حمل", "نرخ‌ها برای هر شیوه حمل.",
          [("mode", "شیوه", "", ("l", ["کامیون سنگین", "کامیون سبک", "ریلی", "آبی"])), ("payload_t", "ظرفیت بار", "تن", N),
           ("cost_per_tkm", "هزینه حمل", "ریال/تن-km", N), ("fixed_per_trip", "هزینه ثابت هر سفر", "ریال", N),
           ("speed_kmh", "سرعت متوسط", "km/h", N), ("load_cost_t", "هزینه بارگیری", "ریال/تن", N), ("unload_cost_t", "هزینه تخلیه", "ریال/تن", N),
           ("fuel_l_100km", "مصرف سوخت", "L/100km", N), ("co2e_kg_per_l", "ضریب انتشار", "kgCO2e/L", N),
           ("season_peak_factor", "ضریب اوج فصل برداشت", "", N), ("availability", "ناوگان در دسترس در فصل برداشت", "دستگاه", I)],
          "P1", "زنجیره تأمین، انتشار", blank=8)

    # ---- N18 licenses / policy
    table(wb, "N18", "مجوزها_و_سیاست", "مجوزهای صادرشده برای سیلو/انبار و اولویت‌ها (اسلاید ۱۹)",
          "اولویت‌ها در فایل اولیه: تعاونی روستایی، سپس کارخانه آرد، سپس بخش خصوصی توانمند.",
          [("license_no", "شماره مجوز", "", T), ("holder", "دارنده", "", T),
           ("holder_type", "نوع دارنده", "", ("l", ["تعاونی روستایی", "کارخانه آرد", "بخش خصوصی", "دولتی/شرکت غله", "سایر"])),
           ("county", "شهرستان", "", T), ("facility_type", "نوع", "", FAC_TYPES), ("capacity_t", "ظرفیت مجاز", "تن", N),
           ("issuer", "مرجع صدور", "", T), ("issue_date", "تاریخ صدور", "", T), ("expiry_date", "تاریخ انقضا", "", T),
           ("status", "وضعیت", "", STATUS), ("progress_pct", "پیشرفت اجرا", "درصد", P)], "P1", "مکان‌یابی، سیاست‌گذاری", blank=40)

    # ---- N19 scenarios
    scen = ["پایه", "خشکسالی شدید", "اجرای کامل طرح ۵۵۰ هزار هکتاری", "کاهش واردات (تحریم)", "افزایش نرخ ارز",
            "تسهیلات کم‌بهره", "افزایش قیمت انرژی", "بارش ناگهانی در برداشت"]
    table(wb, "N19", "سناریوها", "تعریف سناریوهای تصمیم و عدم‌قطعیت",
          "فهرست پیشنهادی (قابل ویرایش). ضرایب نسبت به سناریوی پایه (۱ = بدون تغییر).",
          [("scenario_id", "شناسه", "", T), ("name", "نام", "", T), ("production_factor", "ضریب تولید", "", N),
           ("import_share_pct", "سهم واردات", "درصد", P), ("fx_factor", "ضریب نرخ ارز", "", N), ("inflation_pct", "تورم", "درصد", P),
           ("interest_pct", "نرخ سود", "درصد", P), ("energy_price_factor", "ضریب قیمت انرژی", "", N),
           ("capex_escalation_pct", "رشد هزینه ساخت", "درصد", P), ("harvest_rain_risk", "ریسک بارش در برداشت", "", ("l", ["کم", "متوسط", "زیاد"])),
           ("humidity_factor", "ضریب رطوبت پس از برداشت", "", N), ("probability", "احتمال", "", N), ("description", "توضیح", "", T)],
          "P1", "سناریو و پایداری", [{"scenario_id": f"S{i + 1:02d}", "name": s} for i, s in enumerate(scen)], blank=10)

    # ---- N20 imports/exports
    table(wb, "N20", "واردات_صادرات", "واردات و صادرات ماهانه غلات", "یک ردیف برای هر ماه/بندر/محصول.",
          [("year", "سال", "", I), ("month", "ماه", "", ("l", MONTHS)), ("flow", "جهت", "", ("l", ["واردات", "صادرات"])),
           ("port", "بندر/مرز", "", T), ("commodity", "محصول", "", T), ("qty_t", "مقدار", "تن", N)], "P2", "زنجیره تأمین", blank=60)

    # ---- N21 quality-model parameter registry
    reg = [
        ("sorption", "A_cp", "ضریب A مدل Chung-Pfost اصلاح‌شده (گندم)", ""), ("sorption", "B_cp", "ضریب B", ""), ("sorption", "C_cp", "ضریب C", ""),
        ("sorption", "A_hd", "ضریب A مدل Henderson اصلاح‌شده (گندم)", ""), ("sorption", "B_hd", "ضریب B", ""), ("sorption", "C_hd", "ضریب C", ""),
        ("sorption", "M0_gab", "رطوبت تک‌لایه GAB (گندم)", "kg/kg d.b."), ("sorption", "C_gab", "ثابت C مدل GAB", ""), ("sorption", "K_gab", "ثابت K مدل GAB", ""),
        ("sorption_flour", "M0_gab_f", "رطوبت تک‌لایه GAB (آرد)", "kg/kg d.b."), ("sorption_flour", "C_gab_f", "ثابت C (آرد)", ""), ("sorption_flour", "K_gab_f", "ثابت K (آرد)", ""),
        ("bulk_physics", "rho_bulk", "چگالی توده دانه", "kg/m3"), ("bulk_physics", "porosity", "تخلخل توده", "-"), ("bulk_physics", "cp_grain", "گرمای ویژه", "J/kg.K"),
        ("bulk_physics", "k_grain", "هدایت حرارتی توده", "W/m.K"), ("bulk_physics", "D_moist", "ضریب نفوذ رطوبت", "m2/s"),
        ("aeration", "shedd_a", "ضریب a افت فشار (Shedd)", ""), ("aeration", "shedd_b", "ضریب b افت فشار (Shedd)", ""),
        ("respiration", "resp_k1", "ضریب اول نرخ تنفس", ""), ("respiration", "resp_k2", "ضریب دوم نرخ تنفس", ""), ("respiration", "resp_k3", "ضریب سوم نرخ تنفس", ""),
        ("respiration", "dml_per_co2", "ماده خشک از دست‌رفته به ازای هر kg CO2", "kg/kg"),
        ("safe_storage", "germ_crit", "آستانه ایمنی قوه نامیه", "%"), ("safe_storage", "dml_crit", "آستانه افت ماده خشک برای کپک مرئی", "%"),
        ("insects", "ins_Tmin", "حداقل دمای رشد (هر گونه)", "°C"), ("insects", "ins_Topt", "دمای بهینه", "°C"), ("insects", "ins_Tmax", "حداکثر دما", "°C"),
        ("insects", "ins_aw_min", "حداقل رطوبت دانه برای تولیدمثل", "%"), ("insects", "ins_r_max", "نرخ ذاتی رشد جمعیت", "1/day"),
        ("insects", "ins_K", "ظرفیت حمل", "حشره/kg"), ("insects", "ins_mort_T", "مرگ‌ومیر وابسته به دما", ""), ("insects", "ins_immig", "نرخ مهاجرت", "حشره/kg/day"),
        ("fungi", "fg_Tmin", "دمای حداقل رشد (هر جنس قارچ)", "°C"), ("fungi", "fg_Topt", "دمای بهینه", "°C"), ("fungi", "fg_Tmax", "دمای حداکثر", "°C"),
        ("fungi", "fg_aw_min", "حداقل فعالیت آبی", ""), ("fungi", "fg_aw_opt", "فعالیت آبی بهینه", ""), ("fungi", "fg_aw_max", "فعالیت آبی حداکثر", ""),
        ("fungi", "fg_mu_opt", "نرخ رشد ویژه در شرایط بهینه", "1/day"), ("mycotoxin", "tox_yield", "ضریب تولید سم نسبت به رشد", ""),
        ("wheat_quality", "fn_k", "ثابت سرعت تغییر عدد سقوط", "1/day"), ("wheat_quality", "germ_k", "ثابت سرعت افت قوه نامیه", "1/day"),
        ("flour_quality", "ffa_k_ref", "ثابت سرعت افزایش اسیدیته چربی در دمای مرجع", "1/day"), ("flour_quality", "ffa_Ea", "انرژی فعال‌سازی", "kJ/mol"),
        ("flour_quality", "gluten_k", "ثابت سرعت تغییر گلوتن", "1/day"),
    ]
    table(wb, "N21", "پارامترهای_مدل_کیفیت", "ثبت پارامترهای مدل کیفیت (با منبع و دامنه)",
          "هر پارامتر باید یا از آزمایش خودتان یا از مرجع علمی/استاندارد بیاید؛ دامنه (حداقل/حداکثر) برای تحلیل حساسیت لازم است.",
          [("model", "مدل", "", T), ("param", "نام پارامتر", "", T), ("label", "شرح", "", T), ("unit", "واحد", "", T),
           ("value", "مقدار", "", N), ("lower", "حداقل", "", N), ("upper", "حداکثر", "", N),
           ("applies_to", "ماده", "", ("l", ["گندم", "آرد", "جو", "ذرت"])), ("species_or_genus", "گونه حشره/جنس قارچ", "", T),
           ("origin", "نوع منبع", "", ("l", ["آزمایش", "مقاله", "استاندارد", "برآورد کارشناسی"])),
           ("calib_status", "وضعیت کالیبراسیون", "", ("l", ["کالیبره‌شده", "فقط مرجع", "نیازمند آزمایش"]))],
          "P0", "مدل کیفیت", [{"model": m, "param": p, "label": lab, "unit": u} for m, p, lab, u in reg], blank=30)

    # ---- N22 sensor schema
    table(wb, "N22", "ساختار_داده_سنسور", "قالب سری زمانی حسگرهای سیلو (در صورت وجود)",
          "هر ردیف یک قرائت. برای هر تأسیسات فایل CSV جدا با همین ستون‌ها نیز پذیرفته می‌شود.",
          [("facility_id", "شناسه تأسیسات", "", T), ("cell_id", "شناسه کندو", "", T), ("cable_id", "شناسه کابل", "", T),
           ("sensor_depth_m", "عمق حسگر", "m", N), ("x_m", "موقعیت x", "m", N), ("y_m", "موقعیت y", "m", N),
           ("timestamp", "زمان", "", T), ("T_c", "دما", "°C", N), ("rh_pct", "رطوبت نسبی", "درصد", P),
           ("co2_ppm", "CO2", "ppm", N), ("moisture_pct", "رطوبت دانه", "درصد", P)], "P2", "مدل کیفیت (کالیبراسیون و دوقلوی دیجیتال)", blank=20, prov=False)

    # ---- index + readme
    add_index(wb, "silo_data_national", "ملی/استانی")
    return wb


# --------------------------------------------------------------------------
def add_index(wb, fname, scope, entries=None):
    ws = wb.create_sheet("فهرست", 0)
    ws.sheet_view.rightToLeft = True
    ws.merge_cells("A1:H1")
    ws["A1"] = f"فهرست جدول‌های جمع‌آوری داده ({scope})"
    ws["A1"].font, ws["A1"].fill = F_TITLE, FILL_TITLE
    heads = ["کد", "برگه", "عنوان", "اولویت", "مصرف‌کننده", "تعداد ستون", "وضعیت", "تاریخ ارسال"]
    for i, h in enumerate(heads, start=1):
        c = ws.cell(row=3, column=i, value=h)
        c.font, c.fill, c.alignment, c.border = F_HEAD, FILL_HEAD, WRAP, BORDER
    mine = entries if entries is not None else [c for c in CATALOG if c["code"][0] == fname_prefix(fname)]
    for r, cat in enumerate(mine, start=4):
        vals = [cat["code"], cat["sheet"], cat["title"], cat["priority"], cat["modules"], len(cat["columns"]), "شروع نشده", ""]
        for i, v in enumerate(vals, start=1):
            c = ws.cell(row=r, column=i, value=v)
            c.border = BORDER
            c.alignment = Alignment(wrap_text=True, vertical="center", horizontal="right")
        ws.cell(row=r, column=2).hyperlink = f"#'{cat['sheet']}'!A1"
        ws.cell(row=r, column=2).font = Font(color="0563C1", underline="single")
        ws.cell(row=r, column=7).fill = FILL_IN
        ws.cell(row=r, column=8).fill = FILL_IN
    dv = DataValidation(type="list", formula1='"شروع نشده,در حال جمع‌آوری,ارسال شد,تأییدشده"', allow_blank=True)
    ws.add_data_validation(dv)
    dv.add(f"G4:G{3 + len(mine)}")
    for col, w in zip("ABCDEFGH", [8, 26, 52, 8, 30, 10, 16, 14]):
        ws.column_dimensions[col].width = w
    ws.freeze_panes = "A4"

    rd = wb.create_sheet("راهنما", 1)
    rd.sheet_view.rightToLeft = True
    rd.column_dimensions["A"].width = 120
    lines = [
        "راهنمای تکمیل جدول‌ها",
        "• خانه‌های زرد: ورودی شما. خانه‌های خاکستری: از فایل اولیه (pptx) پیش‌پر شده‌اند؛ اگر نادرست‌اند اصلاح کنید و در جدول مسائل ثبت کنید. خانه‌های آبی: فرمول.",
        "• عدد را لاتین بنویسید و جداکننده هزارگان نگذارید. داده نامعلوم را خالی بگذارید، نه صفر.",
        "• تاریخ‌ها را شمسی و به‌صورت متن بنویسید (مثلاً 1404/03/20).",
        "• هر برگه چهار ستون پایانی دارد: برچسب منبع [م = برگرفته از منبع، ف = فرض/برآورد کارشناسی، مش = مشتق از محاسبه]، نام سند، تاریخ داده، سازمان ارائه‌دهنده.",
        "• واحد پول: ریال. برای قیمت‌ها سال مبنا را ثبت کنید. واحد وزن: تن (مگر اینکه ستون چیز دیگری بگوید).",
        "• ستون‌هایی که با * علامت خورده‌اند برای اجرای مدل ضروری‌اند.",
        "• اولویت P0 = قبل از شروع مدل‌سازی لازم؛ P1 = برای بهینه‌سازی و زنجیره تأمین؛ P2 = اختیاری/تکمیلی.",
        "• ردیف‌های ۴ تا ۶ هر برگه (عنوان، واحد، نام فنی ستون) را تغییر ندهید؛ ماشین از آن‌ها برای وارد کردن خودکار داده استفاده می‌کند.",
        "• ردیف جدید لازم شد؟ زیر آخرین ردیف بنویسید؛ ردیف خالی نگذارید.",
        "• این قالب را سازمان‌های مختلف می‌توانند جداگانه پر کنند؛ پس از تکمیل، فایل را با همان نام برگردانید.",
    ]
    for i, l in enumerate(lines, start=1):
        c = rd.cell(row=i, column=1, value=l)
        c.alignment = Alignment(wrap_text=True, vertical="top", horizontal="right")
        if i == 1:
            c.font = Font(bold=True, size=14)


def fname_prefix(fname):
    return "N" if "national" in fname else "C"


# ==========================================================================
# COUNTY WORKBOOK
# ==========================================================================
def build_county(name: str) -> Workbook:
    wb = Workbook()
    wb.remove(wb.active)
    ex = S9[name]
    pl = S10[name]
    t = lambda code, short, title, purpose, cols, prio, mods, pre=None, blank=20, prov=True: table(
        wb, code, short, title + f" — {name}", purpose, cols, prio, mods, pre, blank, prov)

    # C01 production / purchase
    crops = ["گندم آبی", "گندم دیم", "جو", "ذرت"]
    cols = [("crop", "محصول", "", T)]
    for y in YEARS:
        cols += [(f"area_{y}", f"سطح کشت {y}", "هکتار", N), (f"prod_{y}", f"تولید {y}", "تن", N), (f"purch_{y}", f"خرید دولتی/تضمینی {y}", "تن", N)]
    t("C01", "تولید_و_خرید", "تولید و خرید غلات", "اطلاعات جهاد کشاورزی و شرکت بازرگانی دولتی؛ سطح، تولید و خرید هر سال زراعی.",
      cols, "P0", "ضرورت‌سنجی، مکان‌یابی", [{"crop": c} for c in crops], blank=3)

    # C02 facilities
    t("C02", "تأسیسات_موجود", "ثبت تک‌تک سیلوها و انبارهای موجود",
      f"فهرست باید با اعداد اسلاید ۹ جور باشد: بتنی {ex[0]} واحد/{ex[1]:,} تن، فلزی {ex[2]} واحد/{ex[3]:,} تن، نیمه‌مکانیزه {ex[4]} واحد/{ex[5]:,} تن.",
      [("facility_id", "شناسه *", "", T), ("name", "نام", "", T), ("owner_type", "نوع مالک", "", ("l", ["دولتی/شرکت غله", "تعاونی روستایی", "کارخانه آرد", "بخش خصوصی", "سایر"])),
       ("owner_name", "مالک", "", T), ("ftype", "نوع *", "", FAC_TYPES), ("capacity_t", "ظرفیت اسمی *", "تن", N), ("working_capacity_t", "ظرفیت مؤثر", "تن", N),
       ("year_built", "سال ساخت", "", I), ("cells", "تعداد کندو", "", I), ("cell_capacity_t", "ظرفیت هر کندو", "تن", N), ("height_m", "ارتفاع", "m", N),
       ("diameter_m", "قطر/عرض", "m", N), ("wall_material", "جنس بدنه", "", T), ("roof_insulation", "عایق سقف", "", YESNO),
       ("mechanization", "سطح مکانیزاسیون", "", ("l", ["مکانیزه کامل", "نیمه‌مکانیزه", "دستی"])), ("load_tph", "ظرفیت بارگیری", "تن/ساعت", N), ("unload_tph", "ظرفیت تخلیه", "تن/ساعت", N),
       ("aeration", "هوادهی", "", YESNO), ("aeration_airflow", "دبی هوادهی", "m3/h به ازای تن", N), ("temp_cables", "کابل حرارتی", "", YESNO),
       ("cleaner", "تمیزکن/غربال", "", YESNO), ("dryer", "خشک‌کن", "", YESNO), ("dryer_tph", "ظرفیت خشک‌کن", "تن/ساعت", N), ("fumigation_ready", "امکان فومیگاسیون آب‌بندی", "", YESNO),
       ("kva", "برق در دسترس", "kVA", N), ("rail_siding", "انشعاب ریلی", "", YESNO), ("lat", "عرض جغرافیایی", "درجه", N), ("lon", "طول جغرافیایی", "درجه", N),
       ("annual_throughput_t", "گردش سالانه", "تن", N), ("avg_utilization_pct", "درصد اشغال متوسط", "درصد", P), ("avg_storage_days", "مدت ماندگاری متوسط", "روز", N),
       ("annual_loss_pct", "افت سالانه (در صورت ثبت)", "درصد", P), ("status", "وضعیت", "", STATUS), ("license_no", "شماره مجوز", "", T)],
      "P0", "ضرورت‌سنجی، مدل کیفیت، زنجیره تأمین", blank=40)

    # C03 under construction
    t("C03", "در_دست_احداث", "پروژه‌های در دست احداث",
      f"اسلاید ۱۰: در دست احداث {pl[0]} واحد/{pl[1]:,} تن؛ تبدیل نیمه‌مکانیزه {pl[2]} واحد/{pl[3]:,} تن.",
      [("project_id", "شناسه", "", T), ("owner", "مالک", "", T), ("ptype", "نوع", "", ("l", ["سیلوی بتنی", "سیلوی فلزی", "تبدیل نیمه‌مکانیزه به سیلو", "سایر"])),
       ("capacity_t", "ظرفیت", "تن", N), ("progress_pct", "پیشرفت فیزیکی", "درصد", P), ("start_date", "شروع", "", T), ("expected_end", "پایان مورد انتظار", "", T),
       ("budget_total", "اعتبار کل", "ریال", N), ("spent", "هزینه‌شده تا کنون", "ریال", N), ("funding", "منبع تأمین مالی", "", T), ("license_no", "شماره مجوز", "", T)],
      "P0", "ضرورت‌سنجی، امکان‌سنجی", blank=10)

    # C04 candidate sites
    t("C04", "سایت_کاندید", "زمین‌ها و سایت‌های کاندید احداث",
      "هر سایت پیشنهادی یک ردیف. معیارها از اسلاید ۸ (مکان‌یابی): دسترسی، آب زیرزمینی، رطوبت، فاصله از کارخانه و بنادر.",
      [("site_id", "شناسه *", "", T), ("description", "توضیح/نشانی", "", T), ("lat", "عرض جغرافیایی *", "درجه", N), ("lon", "طول جغرافیایی *", "درجه", N),
       ("land_ha", "مساحت", "هکتار", N), ("ownership", "مالکیت", "", ("l", ["دولتی", "خصوصی", "تعاونی", "نامشخص"])), ("land_price", "قیمت زمین", "ریال/m2", N),
       ("gw_depth_m", "عمق آب زیرزمینی", "m", N), ("flood_risk", "ریسک سیلاب", "", ("l", ["کم", "متوسط", "زیاد"])), ("soil_bearing", "ظرفیت باربری خاک", "kPa", N),
       ("d_road_km", "فاصله تا جاده اصلی", "km", N), ("d_rail_km", "فاصله تا راه‌آهن", "km", N), ("d_substation_km", "فاصله تا پست برق", "km", N),
       ("power_kva", "برق قابل تأمین", "kVA", N), ("d_mill_km", "فاصله تا نزدیک‌ترین کارخانه آرد", "km", N), ("d_silo_km", "فاصله تا نزدیک‌ترین سیلو", "km", N),
       ("zoning_ok", "کاربری مجاز", "", YESNO), ("notes", "توضیح", "", T)],
      "P1", "مکان‌یابی", blank=15)

    # C05 mills
    t("C05", "کارخانه_آرد", "کارخانه‌های آرد در شهرستان", "ظرفیت و نیاز گندم هر کارخانه.",
      [("mill_id", "شناسه", "", T), ("name", "نام", "", T), ("owner", "مالک", "", T), ("capacity_t_day", "ظرفیت آسیاب", "تن گندم/روز", N),
       ("annual_wheat_t", "نیاز سالانه گندم", "تن", N), ("operating_days", "روز کاری سال", "", N), ("onsite_storage_t", "ذخیره در محل", "تن", N),
       ("onsite_silo", "سیلوی اختصاصی", "", YESNO), ("flour_types", "انواع آرد", "", T), ("utilization_pct", "درصد بهره‌برداری", "درصد", P),
       ("lat", "عرض جغرافیایی", "درجه", N), ("lon", "طول جغرافیایی", "درجه", N), ("supply_sources", "منشأ گندم", "", T)],
      "P1", "زنجیره تأمین، مکان‌یابی", blank=8)

    # C06 climate
    t("C06", "اقلیم_ماهانه", "اقلیم ماهانه",
      "میانگین بلندمدت (حداقل ۱۰ سال) از نزدیک‌ترین ایستگاه. سری ساعتی را جداگانه (CSV) بدهید؛ شناسه ایستگاه را اینجا بنویسید.",
      [("month", "ماه", "", T), ("tmean", "دمای میانگین", "°C", N), ("tmax", "میانگین حداکثر", "°C", N), ("tmin", "میانگین حداقل", "°C", N),
       ("rh_mean", "رطوبت نسبی میانگین", "درصد", P), ("rh_max", "رطوبت نسبی حداکثر", "درصد", P), ("rain_mm", "بارش", "mm", N), ("wind_ms", "باد", "m/s", N),
       ("solar", "تابش", "kWh/m2/روز", N), ("station", "ایستگاه", "", T), ("years", "بازه سال‌ها", "", T)],
      "P0", "مدل کیفیت، انرژی", [{"month": m} for m in MONTHS], blank=0)

    # C07 population / demand
    t("C07", "جمعیت_و_مصرف", "جمعیت و مصرف آرد", "نیاز آرد شهرستان برای ارزیابی تقاضا.",
      [("year", "سال", "", I), ("population", "جمعیت", "نفر", I), ("percap_flour", "مصرف سرانه آرد/نان", "kg/نفر/سال", N), ("flour_t", "مصرف آرد", "تن/سال", N),
       ("bakeries", "تعداد نانوایی", "", I), ("bakery_alloc_t", "سهمیه آرد نانوایی‌ها", "تن/سال", N), ("other_use_t", "مصرف صنعتی و خوراک دام", "تن/سال", N)],
      "P1", "ضرورت‌سنجی", blank=5)

    # C08 lab quality
    t("C08", "آزمایش_کیفیت", "نتایج آزمایش کیفیت نگهداری",
      "هر نمونه یک ردیف؛ برای کالیبراسیون مدل کیفیت حیاتی است. حتی ۳۰ نمونه در ماه ارزشمند است.",
      [("sample_id", "شناسه نمونه *", "", T), ("date", "تاریخ نمونه‌برداری *", "", T), ("facility_id", "تأسیسات", "", T), ("cell_id", "کندو", "", T),
       ("position", "موقعیت (عمق/بالا/وسط/کف)", "", T), ("sample_type", "نوع", "", ("l", ["گندم", "آرد", "جو", "ذرت"])),
       ("t_grain", "دمای دانه", "°C", N), ("moisture", "رطوبت", "درصد", P), ("aw", "فعالیت آبی", "", N), ("test_weight", "وزن مخصوص", "kg/hL", N),
       ("protein", "پروتئین", "درصد", P), ("wet_gluten", "گلوتن مرطوب", "درصد", P), ("falling_number", "عدد سقوط", "ثانیه", N), ("zeleny", "زلنی", "mL", N),
       ("germination", "قوه نامیه", "درصد", P), ("fat_acidity", "اسیدیته چربی", "mg KOH/100g", N),
       ("ins_oryzae", "حشره زنده Sitophilus", "عدد/kg", N), ("ins_dominica", "Rhyzopertha dominica", "عدد/kg", N), ("ins_castaneum", "Tribolium castaneum", "عدد/kg", N),
       ("ins_cryptolestes", "Cryptolestes", "عدد/kg", N), ("ins_other", "سایر حشرات", "عدد/kg", N), ("mold_cfu", "شمارش کپک", "CFU/g", N),
       ("don_ppb", "DON", "ppb", N), ("afb1_ppb", "آفلاتوکسین B1", "ppb", N), ("ota_ppb", "اکراتوکسین A", "ppb", N), ("zen_ppb", "زیرالنون", "ppb", N),
       ("odor_visual", "بو/ظاهر", "", ("l", ["سالم", "بوی نا", "کپک‌زده", "حشره‌زده", "گرم‌شده"])), ("lab", "آزمایشگاه", "", T), ("method_std", "روش/استاندارد آزمون", "", T)],
      "P0", "مدل کیفیت", blank=60)

    # C09 pest events
    t("C09", "آفات_و_ضدعفونی", "رخدادهای مبارزه با آفات و عملیات نگهداری", "فومیگاسیون، سم‌پاشی، هوادهی، جابه‌جایی و پاک‌سازی.",
      [("event_id", "شناسه", "", T), ("date", "تاریخ", "", T), ("facility_id", "تأسیسات", "", T), ("cell_id", "کندو", "", T),
       ("action", "عملیات", "", ("l", ["فومیگاسیون", "سم‌پاشی سطحی", "هوادهی", "جابه‌جایی", "پاک‌سازی", "خشک‌کردن"])), ("product", "ماده/روش", "", T),
       ("dose", "دز", "", T), ("exposure_h", "مدت تماس", "ساعت", N), ("sealing_ok", "آب‌بندی مناسب", "", YESNO), ("result", "نتیجه", "", T),
       ("resistance", "نتیجه آزمون مقاومت حشرات", "", T), ("cost", "هزینه", "ریال", N), ("energy_kwh", "انرژی مصرفی", "kWh", N)],
      "P1", "مدل کیفیت", blank=30)

    # C10 sensors
    t("C10", "داده_سنسور", "سری زمانی حسگرهای سیلو (اختیاری)", "اگر کابل حرارتی/حسگر وجود دارد.",
      [("facility_id", "شناسه تأسیسات", "", T), ("cell_id", "کندو", "", T), ("cable_id", "کابل", "", T), ("depth_m", "عمق", "m", N),
       ("timestamp", "زمان", "", T), ("T_c", "دما", "°C", N), ("rh_pct", "رطوبت نسبی", "درصد", P), ("co2_ppm", "CO2", "ppm", N)],
      "P2", "مدل کیفیت", blank=20, prov=False)

    # status sheet
    ws = wb.create_sheet("وضعیت_شهرستان", 0)
    ws.sheet_view.rightToLeft = True
    ws.column_dimensions["A"].width = 46
    ws.column_dimensions["B"].width = 18
    ws.column_dimensions["C"].width = 18
    ws["A1"] = f"قالب ورودی داده شهرستان {name}  ({SLUG[name]})"
    ws["A1"].font = Font(bold=True, size=14)
    rows = [("پایه از فایل اولیه (اسلاید ۹)", "تعداد", "ظرفیت (تن)"),
            ("سیلوی بتنی موجود", ex[0], ex[1]), ("سیلوی فلزی موجود", ex[2], ex[3]), ("انبار نیمه‌مکانیزه موجود", ex[4], ex[5]),
            ("جمع اعلام‌شده", ex[6], ex[7]), ("", "", ""),
            ("پایه از فایل اولیه (اسلاید ۱۰)", "تعداد", "ظرفیت (تن)"),
            ("در دست احداث", pl[0], pl[1]), ("پیشنهاد تبدیل نیمه‌مکانیزه", pl[2], pl[3]), ("جمع بهبود (اعلام‌شده)", pl[4], pl[5]),
            ("احداث جدید برای افق", pl[6], pl[7]), ("جمع سیلوها در افق (اعلام‌شده)", pl[8], pl[9])]
    for i, row in enumerate(rows, start=3):
        for j, v in enumerate(row, start=1):
            c = ws.cell(row=i, column=j, value=v)
            if j == 1 and i in (3, 9):
                c.font = Font(bold=True)
            if v != "" and j > 1 and i not in (3, 9):
                c.fill = FILL_PRE
    ws["A17"] = "اگر عددهای بالا با فهرست دقیق شما (برگه C02 و C03) نمی‌خواند، اختلاف را در پایین بنویسید:"
    ws["A18"].fill = FILL_IN
    ws.merge_cells("A18:C22")
    ws["A18"].alignment = LEFT
    ws["A24"] = "نام و سمت تکمیل‌کننده:"
    ws["B24"].fill = FILL_IN
    ws["A25"] = "تاریخ تکمیل:"
    ws["B25"].fill = FILL_IN
    return wb


# ==========================================================================
def main():
    (OUT / "county").mkdir(parents=True, exist_ok=True)
    (OUT / "schema").mkdir(parents=True, exist_ok=True)
    nat = build_national()
    nat.save(OUT / "silo_data_national.xlsx")
    n_cat = len(CATALOG)
    for c in COUNTIES:
        before = len(CATALOG)
        wb = build_county(c)
        add_index(wb, "county", f"شهرستان {c}", entries=CATALOG[before:])
        wb.save(OUT / "county" / f"{SLUG[c]}.xlsx")
        if c != COUNTIES[0]:
            del CATALOG[before:]  # keep one copy of the county schema
    # one schema file
    nat_codes = [c for c in CATALOG if c["code"].startswith("N")]
    cty_codes = [c for c in CATALOG if c["code"].startswith("C")]
    with open(OUT / "schema" / "tables.json", "w", encoding="utf-8") as f:
        json.dump({"national": nat_codes, "county_template": cty_codes}, f, ensure_ascii=False, indent=1)
    print("national sheets:", len(nat_codes), "| county sheets:", len(cty_codes), "| counties:", len(COUNTIES))


if __name__ == "__main__":
    main()
