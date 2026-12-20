"""Scenario runs, Monte-Carlo NPV and one-at-a-time sensitivity (all inputs hypothetical)."""
from __future__ import annotations

import numpy as np
from scipy.optimize import brentq

from .model import Model, build_instance, opened_capex

SCENARIOS = [
    ("پایه", {}), ("خشکسالی (عرضه ×0.7)", {"supply_factor": 0.7}), ("اجرای کامل طرح (عرضه ×1.25)", {"supply_factor": 1.25}),
    ("تأخیر پروژه‌های در دست ساخت", {"pipeline_available": False}), ("هزینهٔ احداث +۳۰٪", {"capex_factor": 1.3}),
    ("تعرفهٔ انرژی ×۱.۵", {"energy_tariff": 1.35}), ("بارش زمان برداشت (ضایعات بیشتر)", {"open_loss_frac": 0.07, "unstored_penalty": 30.0}),
    ("نرخ بهره ۲۵٪", {"interest": 0.25}),
]


def run_scenarios(seed=7, time_limit=25.0):
    out, freq = [], {}
    for name, over in SCENARIOS:
        I = build_instance(seed, **over); M = Model(I)
        r = M.solve(time_limit=time_limit, gap=3e-3)
        sites = sorted({I.facs[f].site for f in r["opened"] if I.facs[f].kind == "new"})
        for s in sites:
            freq[s] = freq.get(s, 0) + 1
        out.append({"name": name, "over": over, "metrics": r["metrics"], "stored_t": r["stored_t"], "unstored_t": r["unstored_t"],
                    "n_new": len(sites), "new_cap_t": sum(I.facs[f].cap for f in r["opened"] if I.facs[f].kind == "new"),
                    "capex": opened_capex(I, r["opened"]), "sites": [f"{c}-{k+1}" for c, k in sites]})
    n = len(SCENARIOS)
    cls = {f"{c}-{k+1}": v / n for (c, k), v in freq.items()}
    return out, cls


def annual_benefit_components(M: Model, plan, base):
    """Benefit of plan vs do-nothing, operating terms only (annualised capex excluded)."""
    I = M.I
    fixed = sum(I.facs[f].fixed for f in plan["opened"] if I.facs[f].kind in ("new", "conv"))
    return base["metrics"]["cost"] - (plan["metrics"]["cost"] - fixed), fixed


def npv(capex, benefit, r, n):
    return -capex + sum(benefit / (1 + r) ** t for t in range(1, n + 1))


def irr(capex, benefit, n):
    f = lambda r: npv(capex, benefit, r, n)
    return brentq(f, -0.5, 5.0) if f(-0.5) * f(5.0) < 0 else float("nan")


def finance(M: Model, plan, base, disc=0.12, years=25, n_mc=4000, seed=3):
    I = M.I
    benefit, fixed = annual_benefit_components(M, plan, base)
    capex = opened_capex(I, plan["opened"])
    rng = np.random.default_rng(seed)
    # decompose benefit into three drivers for the MC: unstored-penalty & open-loss saving, storage-loss saving, remainder (transport/opex/energy)
    p = I.params
    unst_saved = (base["unstored_t"] - plan["unstored_t"]) * (p["unstored_penalty"] + p["open_loss_frac"] * p["price_per_t"] * p.get("loss_value_mult", 2.5))
    rest = benefit - unst_saved
    res = []
    for _ in range(n_mc):
        a = rng.lognormal(0, 0.25); b = rng.lognormal(0, 0.15); cx = rng.triangular(0.9, 1.0, 1.5)
        sf = rng.triangular(0.7, 1.0, 1.15)
        ben = (unst_saved * a + rest * b) * sf
        res.append(npv(capex * cx, ben, disc, years))
    res = np.array(res)
    tornado = []
    base_npv = npv(capex, benefit, disc, years)
    for nm, f in [("منافع جریمهٔ ذخیره‌نشده (±۲۵٪)", lambda s: npv(capex, unst_saved * s + rest, disc, years)),
                  ("سایر منافع/هزینه‌های عملیاتی (±۱۵٪)", lambda s: npv(capex, unst_saved + rest * s, disc, years)),
                  ("سرمایه‌گذاری اولیه (±۲۰٪)", lambda s: npv(capex * s, benefit, disc, years)),
                  ("نرخ تنزیل (۱۰٪–۱۶٪)", None)]:
        if f is None:
            lo, hi = npv(capex, benefit, 0.16, years), npv(capex, benefit, 0.10, years)
        else:
            sp = {"منافع": 0.25}.get("منافع", 0.25) if nm.startswith("منافع") else (0.15 if nm.startswith("سایر") else 0.20)
            lo, hi = sorted([f(1 - sp), f(1 + sp)])
            if nm.startswith("سرمایه"):
                lo, hi = f(1 + sp), f(1 - sp)
        tornado.append({"name": nm, "low": lo, "high": hi})
    return {"capex": capex, "annual_benefit": benefit, "annualised_capex": fixed, "npv": base_npv, "irr": irr(capex, benefit, years),
            "payback_years": capex / benefit if benefit > 0 else None, "mc_mean": float(res.mean()), "mc_p5": float(np.percentile(res, 5)),
            "mc_p50": float(np.percentile(res, 50)), "mc_p95": float(np.percentile(res, 95)), "p_npv_pos": float((res > 0).mean()),
            "hist": np.histogram(res, bins=24)[0].tolist(), "hist_edges": np.histogram(res, bins=24)[1].tolist(), "tornado": tornado,
            "disc": disc, "years": years}
