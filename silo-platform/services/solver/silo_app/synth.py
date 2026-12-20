"""Hypothetical (synthetic) scenario data. Seeded and fully reproducible.

REAL (from the user's slides 9 and 10): existing concrete/metal/semi-mechanised capacities,
under-construction and conversion proposals, by county.
HYPOTHETICAL (made up for the demo, NOT data): coordinates (approximate), wheat purchases,
destinations and their shares, climate, every cost, tariff and rate.
"""
from __future__ import annotations

import json
import math
from pathlib import Path

import numpy as np

SLIDES = json.loads((Path(__file__).with_name("slide_data.json")).read_text(encoding="utf-8"))
COUNTIES = list(SLIDES["s9"].keys())

# approximate county-centre coordinates (hypothetical, from memory; verify before real use) and a climate zone
GEO = {
    "آبادان": (30.34, 48.30, "south"), "آغاجاری": (30.70, 49.85, "plain"), "امیدیه": (30.75, 49.70, "plain"),
    "اندیکا": (32.10, 49.70, "mountain"), "اندیمشک": (32.46, 48.35, "plain"), "اهواز": (31.32, 48.67, "plain"),
    "ایذه": (31.83, 49.87, "mountain"), "باوی": (31.72, 48.88, "plain"), "باغملک": (31.52, 49.89, "mountain"),
    "بهبهان": (30.60, 50.24, "plain"), "حمیدیه": (31.48, 48.43, "plain"), "خرمشهر": (30.43, 48.17, "south"),
    "دزفول": (32.38, 48.40, "plain"), "دشت آزادگان": (31.56, 48.18, "plain"), "رامشیر": (30.89, 49.41, "plain"),
    "رامهرمز": (31.28, 49.60, "plain"), "شادگان": (30.65, 48.66, "south"), "شوش": (32.19, 48.24, "plain"),
    "شوشتر": (32.05, 48.85, "plain"), "کارون": (31.20, 48.62, "plain"), "گتوند": (32.25, 48.82, "plain"),
    "لالی": (32.33, 49.09, "mountain"), "ماهشهر": (30.56, 49.20, "south"), "مسجدسلیمان": (31.98, 49.30, "mountain"),
    "هفتگل": (31.45, 49.55, "plain"), "هندیجان": (30.24, 49.72, "south"), "هویزه": (31.46, 48.07, "plain"),
}
# relative purchase weights (hypothetical)
WEIGHT = {"شوش": 12, "دزفول": 9, "شوشتر": 8, "اهواز": 7, "دشت آزادگان": 9, "حمیدیه": 5, "بهبهان": 6, "رامهرمز": 5,
          "اندیمشک": 4, "باوی": 3, "کارون": 2.5, "شادگان": 3, "هویزه": 3, "گتوند": 3, "باغملک": 2.5, "هفتگل": 1.5,
          "آغاجاری": 1.5, "امیدیه": 1, "ماهشهر": 1.5, "خرمشهر": 1, "آبادان": 0.8, "هندیجان": 1, "رامشیر": 1.2,
          "ایذه": 1.2, "مسجدسلیمان": 1, "اندیکا": 0.6, "لالی": 0.8}
# demand destinations (hypothetical shares of total purchases): (name, anchor county, share)
DESTS = [("آسیاب اهواز", "اهواز", 0.16), ("آسیاب دزفول", "دزفول", 0.09), ("آسیاب شوش", "شوش", 0.05),
         ("آسیاب بهبهان", "بهبهان", 0.07), ("آسیاب رامهرمز", "رامهرمز", 0.05), ("آسیاب مسجدسلیمان", "مسجدسلیمان", 0.05),
         ("آسیاب اندیمشک", "اندیمشک", 0.05), ("آسیاب ماهشهر", "ماهشهر", 0.07),
         ("خروج شمال (لرستان/ایلام/کرمانشاه)", "اندیمشک", 0.15), ("خروج شرق (کهگیلویه/بوشهر)", "بهبهان", 0.08),
         ("خروج شمال‌شرق (چهارمحال/اصفهان)", "مسجدسلیمان", 0.07), ("بندر خرمشهر", "خرمشهر", 0.11)]
assert abs(sum(d[2] for d in DESTS) - 1.0) < 1e-9

# number of candidate new-build sites per county (hypothetical); only counties with real purchases
SITES_PER_COUNTY = {c: (2 if WEIGHT[c] >= 7 else 1) for c in COUNTIES if WEIGHT[c] >= 1.5}

# silo classes for new build: (type, capacity_t, capex size factor)
NEW_CLASSES = [("concrete", 10000, 1.06), ("concrete", 20000, 1.00), ("concrete", 30000, 0.94),
               ("metal", 10000, 1.08), ("metal", 20000, 1.00)]

BASE_PARAMS = {
    # [م] منبع: خرید تضمینی خوزستان ۱٫۷–۱٫۸ میلیون تن و قیمت تضمینی ۵۰٬۱۲۵ تومان/کیلوگرم (مهر، ۱۴۰۵؛ ثبت‌شده در report-9)
    "total_purchase_t": 1_750_000, "turnover": {"concrete": 1.0, "metal": 1.0, "semi": 0.9}, "loss_value_mult": 2.5,
    # [ف] واحد پول: میلیون تومان (م.ت.)؛ هزینه‌های احداث/بهره‌برداری فرضی‌اند
    "capex_per_t": {"concrete": 50.0, "metal": 31.0, "conv": 19.0},
    "opex_per_t": {"concrete": 1.1, "metal": 1.2, "semi": 1.5},
    "interest": 0.18, "life_years": 25, "capex_factor": 1.0,
    "transport_per_tkm": 0.0045, "road_factor": 1.3, "price_per_t": 50.1, "energy_tariff": 0.004,
    "unstored_penalty": 11.0, "open_loss_frac": 0.04, "supply_factor": 1.0, "pipeline_available": True,
    "max_link_km": 150.0, "ef_transport_kg_per_tkm": 0.062, "ef_grid_kg_per_kwh": 0.5,
    "residence_weights": [1.0, 0.85, 0.7, 0.5, 0.3, 0.15], "residence_start_month": 3,
}


def crf(rate: float, n: int) -> float:
    return rate / (1.0 - (1.0 + rate) ** (-n))


def haversine_km(lat1, lon1, lat2, lon2) -> float:
    r = 6371.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dphi, dl = p2 - p1, math.radians(lon2 - lon1)
    a = math.sin(dphi / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * r * math.asin(math.sqrt(a))


def purchases(seed: int, total: float) -> dict[str, float]:
    rng = np.random.default_rng(seed)
    w = np.array([WEIGHT[c] * rng.lognormal(0.0, 0.15) for c in COUNTIES])
    w = w / w.sum() * total
    return {c: float(round(v, -2)) for c, v in zip(COUNTIES, w)}


def site_coords(seed: int) -> dict[tuple[str, int], tuple[float, float]]:
    rng = np.random.default_rng(seed + 1)
    out = {}
    for c, n in SITES_PER_COUNTY.items():
        lat, lon, _ = GEO[c]
        for k in range(n):
            out[(c, k)] = (lat + float(rng.uniform(-0.08, 0.08)), lon + float(rng.uniform(-0.08, 0.08)))
    return out
