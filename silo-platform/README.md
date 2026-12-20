# سامانه جامع سیلو (پایلوت خوزستان)

- `data/templates/` — قالب‌های جمع‌آوری داده (۱ فایل استانی با ۲۲ جدول، ۲۷ فایل شهرستانی با ۱۰ جدول) و `schema/tables.json`
- `data/scripts/` — `build_templates.py` (ساخت قالب‌ها و اعتبارسنجی اسلاید ۹ و ۱۰)، `build_docs.py` (تولید راهنما و چک‌لیست)
- `services/solver/` — هسته پایتون مدل کیفیت و انرژی، با تست (`python3 -m pytest`)
- `apps/web/` — اسکلت Vite + React + TypeScript + Refine (**نصب و ساخته نشده؛ بررسی peerDependencies اولین کار فاز ۰**)
- `docs/` — مشخصات مدل کیفیت، راهنمای جمع‌آوری داده، چک‌لیست اصلاح داده

بازسازی: `python3 data/scripts/build_templates.py && python3 data/scripts/build_docs.py`

## اجرای نسخهٔ آزمایشی با داده فرضی (v0.2)
    cd services/solver && python3 -m pytest -q            # 19 تست
    PYTHONPATH=. python3 -m silo_app.run ../../results/results.json   # ~40 s
    python3 ../../apps/dashboard/build.py ../../results/results.json ../../results/silo_dashboard.html
همهٔ ورودی‌ها جز ظرفیت‌های اسلاید ۹ و ۱۰ فرضی‌اند (silo_app/synth.py).

## برنامهٔ تک‌فایل «زنجیره سیلو» (v0.3، الگوبرداری از زنجیره سپید)
    cd services/solver && PYTHONPATH=. python3 -m silo_app.export_app_data ../../apps/chain/app_data.json
    cd ../../apps/chain && python3 build.py ../../results/zanjire_silo.html     # engine.js + ui1-3.js + head.html
هستهٔ JS (apps/chain/engine.js) با Python روی ۶ آزمون تا ۱۰⁻۱۵ نسبی یکسان است.
