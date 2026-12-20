"""End-to-end pipeline: python -m silo_app.run  -> results/results.json"""
from __future__ import annotations

import json
import sys
import time
from pathlib import Path

import numpy as np

from . import synth
from .model import Model, build_instance, opened_capex, METRICS
from . import optimize as O
from .scenarios import run_scenarios, finance


def plan_dict(I, r, name):
    fac = [I.facs[f] for f in r["opened"]]
    new = [f for f in fac if f.kind == "new"]
    conv = [f for f in fac if f.kind == "conv"]
    byc = {}
    for f in new:
        byc[f.county] = byc.get(f.county, 0) + f.cap
    return {"name": name, "metrics": r["metrics"], "stored_t": r["stored_t"], "unstored_t": r["unstored_t"],
            "capex": opened_capex(I, r["opened"]), "n_new": len(new), "new_cap_t": sum(f.cap for f in new),
            "n_conv": len(conv), "conv_cap_t": sum(f.cap for f in conv), "new_by_county": byc,
            "sites": [{"name": f.name, "county": f.county, "type": f.typ, "cap": f.cap, "lat": f.lat, "lon": f.lon} for f in new + conv]}


def main(out="results/results.json", fast=False):
    t0 = time.time(); seed = 7
    I = build_instance(seed); M = Model(I)
    base = M.solve(open_set=set(), integer=False)
    print("baseline", {k: round(v) for k, v in base["metrics"].items()}, flush=True)
    front = O.eps_front(M, n_loss=3 if fast else 7, n_energy=2 if fast else 4, time_limit=10 if fast else 25)
    print("front", len(front), round(time.time() - t0), "s", flush=True)
    ga = O.NSGA2(M, pop=24 if fast else 40, gens=8 if fast else 40, seed=1)
    gsols, hist = ga.run()
    print("ga", len(gsols), round(time.time() - t0), "s", flush=True)
    cands = [("ε/" + n, r) for n, r in front] + [("NSGA-II", r) for _, r in gsols]
    F = np.array([[r["metrics"][m] for m in METRICS] for _, r in cands])
    nd = O.nondominated(F)
    keep = [i for i in range(len(cands)) if nd[i]]
    Fk = F[keep]
    w = O.entropy_weights(Fk); sc = O.topsis(Fk, w)
    plans = []
    for rank_i, i in enumerate(keep):
        d = plan_dict(I, cands[i][1], cands[i][0]); d["topsis"] = float(sc[rank_i]); plans.append(d)
    best = int(np.argmax(sc))
    # hypervolume (cost, loss) comparison, normalised
    fe = np.array([[r["metrics"]["cost"], r["metrics"]["loss"]] for _, r in front])
    fg = np.array([[r["metrics"]["cost"], r["metrics"]["loss"]] for _, r in gsols])
    allp = np.vstack([fe, fg]); lo, hi = allp.min(0), allp.max(0); ref = np.array([1.1, 1.1])
    nrm = lambda A: (A - lo) / (hi - lo)
    hv = {"eps": O.hypervolume_2d(nrm(fe), ref), "nsga2": O.hypervolume_2d(nrm(fg), ref)}
    best_res = next(r for n, r in cands if plan_dict(I, r, n)["name"] == plans[best]["name"] and abs(r["metrics"]["cost"] - plans[best]["metrics"]["cost"]) < 1e-6)
    mincost = front[0][1]
    fin = {"compromise": finance(M, best_res, base), "min_cost": finance(M, mincost, base)}
    scen, freq = run_scenarios(seed, time_limit=8 if fast else 25)
    # needs analysis
    cn = I.counties; S9 = synth.SLIDES["s9"]; k9 = synth.SLIDES["s9_keys"]; S10 = synth.SLIDES["s10"]; k10 = synth.SLIDES["s10_keys"]
    needs = []
    for i, c in enumerate(cn):
        r9 = dict(zip(k9, S9[c])); r10 = dict(zip(k10, S10[c]))
        thr = r9["conc_t"] + r9["metal_t"] + 0.9 * r9["semi_t"]
        needs.append({"county": c, "supply": float(I.supply[i]), "existing_t": r9["tot_t"], "existing_thr": thr,
                      "pipeline_uc_t": r10["uc_t"], "slide_new_t": r10["new_t"], "model_new_t": plans[best]["new_by_county"].get(c, 0.0),
                      "lat": float(I.clat[i]), "lon": float(I.clon[i]), "zone": synth.GEO[c][2]})
    qt = {z: {t: {"loss_pct": v["loss_frac"] * 100, "kwh_per_t": v["kwh_per_t"], "monthly": v["monthly"]} for t, v in d.items()} for z, d in I.tables.items()}
    result = {"disclaimer": "همهٔ داده‌ها به‌جز ظرفیت‌های موجود/برنامه‌ای اسلایدهای ۹ و ۱۰ فرضی‌اند؛ نتایج شاهد تصمیم نیستند.",
              "baseline": {"metrics": base["metrics"], "stored_t": base["stored_t"], "unstored_t": base["unstored_t"]},
              "weights": dict(zip(METRICS, map(float, w))), "best": best, "plans": plans, "hv": hv, "ga_hist": hist,
              "n_cands": len(cands), "front_all": F.tolist(), "front_nd": nd.tolist(), "needs": needs, "scenarios": scen,
              "site_freq": freq, "finance": fin, "quality": qt, "params": I.params,
              "dests": [{"name": n, "demand": float(d), "lat": float(la), "lon": float(lo)} for n, d, la, lo in zip(I.dests, I.demand, I.dlat, I.dlon)],
              "runtime_s": time.time() - t0}
    Path(out).parent.mkdir(parents=True, exist_ok=True)
    Path(out).write_text(json.dumps(result, ensure_ascii=False, default=float), encoding="utf-8")
    print("done", round(time.time() - t0), "s; best", plans[best]["name"], plans[best]["metrics"], flush=True)


if __name__ == "__main__":
    main(out=sys.argv[1] if len(sys.argv) > 1 else "results/results.json", fast="--fast" in sys.argv)
