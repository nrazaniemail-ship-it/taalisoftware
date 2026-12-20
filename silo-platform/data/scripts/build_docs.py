#!/usr/bin/env python3
"""Generate docs/data-collection-guide.md and docs/data-fix-checklist.md from the built workbooks."""
import json
from pathlib import Path
from openpyxl import load_workbook

ROOT = Path(__file__).resolve().parents[2]
T = ROOT / "data" / "templates"
sch = json.load(open(T / "schema" / "tables.json", encoding="utf-8"))
L = ["# راهنمای جمع‌آوری داده (تولیدشده خودکار از قالب‌ها)", "",
     "دو دسته فایل: یک فایل استانی (`silo_data_national.xlsx`) و ۲۷ فایل شهرستانی (`county/<نام>.xlsx`، هر کدام ۱۰ جدول).",
     "اولویت: P0 قبل از شروع مدل‌سازی لازم است؛ P1 برای بهینه‌سازی و زنجیره تأمین؛ P2 اختیاری.", "",
     "## جدول‌های استانی", "", "| کد | عنوان | اولویت | تعداد ستون | مصرف‌کننده |", "|---|---|---|---|---|"]
for t in sch["national"]:
    L.append(f"| {t['code']} | {t['title']} | {t['priority']} | {len(t['columns'])} | {t['modules']} |")
L += ["", "## جدول‌های هر شهرستان (۲۷ فایل)", "", "| کد | عنوان | اولویت | تعداد ستون | مصرف‌کننده |", "|---|---|---|---|---|"]
for t in sch["county_template"]:
    L.append(f"| {t['code']} | {t['title'].split(' — ')[0]} | {t['priority']} | {len(t['columns'])} | {t['modules']} |")
L += ["", "## ترتیب پیشنهادی جمع‌آوری",
      "1. P0 استانی: N04 (پاسخ به مسائل داده)، N09، N10، N11، N14، N15، N16، N12، N21.",
      "2. P0 شهرستانی (همه ۲۷ فایل): C01، C02، C03، C06، C08.",
      "3. P1: N05–N08، N13، N17–N19، و C04، C05، C07، C09.", "4. P2: N20، N22، C10.", "",
      "قاعده: داده نامعلوم را خالی بگذارید، نه صفر. هر ردیف چهار ستون ردپای منبع دارد (برچسب م/ف/مش، سند، تاریخ، ارائه‌دهنده)."]
(ROOT / "docs" / "data-collection-guide.md").write_text("\n".join(L) + "\n", encoding="utf-8")

wb = load_workbook(T / "silo_data_national.xlsx")
ws = next(wb[n] for n in wb.sheetnames if n.startswith("N04"))
keys = [c.value for c in ws[6]]
M = ["# چک‌لیست اصلاح داده فایل اولیه (اسلاید ۹ و ۱۰)", "",
     "نتیجه اعتبارسنجی خودکار. اسلاید ۹ در همه ردیف‌ها و جمع‌ها سازگار است. یافته مهم: ستون «جمع سیلوها در افق» در هر ۲۷ ردیف با ستون «جمع بهبود وضع موجود» سازگار است؛ پس احتمالاً خطا در ستون‌های «در دست احداث» و «تبدیل» است، نه در جمع‌ها (باید مالک داده تأیید کند).", "",
     "| شناسه | منبع | شهرستان | شدت | شرح | اعلام‌شده | محاسبه‌شده | پرسش |", "|---|---|---|---|---|---|---|---|"]
n = 0
for row in ws.iter_rows(min_row=7, values_only=True):
    d = dict(zip(keys, row))
    if d.get("issue_id"):
        n += 1
        M.append("| " + " | ".join(str(d[k]).replace("|", "/") for k in ["issue_id", "sheet", "county", "severity", "description", "stated", "computed", "question"]) + " |")
(ROOT / "docs" / "data-fix-checklist.md").write_text("\n".join(M) + "\n", encoding="utf-8")
print("issues:", n)
