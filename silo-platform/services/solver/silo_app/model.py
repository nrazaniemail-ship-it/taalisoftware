"""Instance builder, flow model (LP / MILP) and metric evaluation. All inputs hypothetical except slide capacities."""
from __future__ import annotations

import copy
from dataclasses import dataclass, field

import numpy as np
from scipy.optimize import linprog, milp, LinearConstraint, Bounds
from scipy.sparse import coo_matrix

from . import synth, quality_tables

METRICS = ["cost", "energy", "loss", "co2"]


@dataclass
class Fac:
    fid: int
    name: str
    county: str
    typ: str            # concrete / metal / semi / conv
    kind: str           # existing / uc / conv / new
    cap: float
    lat: float
    lon: float
    zone: str
    fixed: float = 0.0  # annualised capex (optional facilities)
    capex: float = 0.0
    site: tuple | None = None
    cls: int | None = None


@dataclass
class Instance:
    params: dict
    counties: list
    supply: np.ndarray
    clat: np.ndarray
    clon: np.ndarray
    dests: list
    dlat: np.ndarray
    dlon: np.ndarray
    demand: np.ndarray
    facs: list
    tables: dict
    semi_cap: dict = field(default_factory=dict)
    conv_fid: dict = field(default_factory=dict)   # county -> conv facility id


def build_instance(seed: int = 7, **over) -> Instance:
    p = copy.deepcopy(synth.BASE_PARAMS)
    p.update(over)
    cn = synth.COUNTIES
    pur = synth.purchases(seed, p["total_purchase_t"])
    supply = np.array([pur[c] for c in cn]) * p["supply_factor"]
    clat = np.array([synth.GEO[c][0] for c in cn]); clon = np.array([synth.GEO[c][1] for c in cn])
    dests = [d[0] for d in synth.DESTS]
    dl = [synth.GEO[d[1]] for d in synth.DESTS]
    dlat = np.array([x[0] for x in dl]); dlon = np.array([x[1] for x in dl])
    demand = np.array([d[2] for d in synth.DESTS]) * supply.sum()
    tables = quality_tables.build_tables(p["residence_weights"], p["residence_start_month"])
    S9, S10 = synth.SLIDES["s9"], synth.SLIDES["s10"]
    k9 = synth.SLIDES["s9_keys"]; k10 = synth.SLIDES["s10_keys"]
    crf = synth.crf(p["interest"], p["life_years"])
    facs: list[Fac] = []
    inst = Instance(p, cn, supply, clat, clon, dests, dlat, dlon, demand, facs, tables)

    def add(**kw):
        f = Fac(fid=len(facs), **kw); facs.append(f); return f

    for c in cn:
        lat, lon, zone = synth.GEO[c]
        r9 = dict(zip(k9, S9[c])); r10 = dict(zip(k10, S10[c]))
        for typ, key in (("concrete", "conc_t"), ("metal", "metal_t"), ("semi", "semi_t")):
            if r9[key] > 0:
                add(name=f"موجود-{typ}-{c}", county=c, typ=typ, kind="existing", cap=float(r9[key]), lat=lat, lon=lon, zone=zone)
        if p["pipeline_available"] and r10["uc_t"] > 0:
            add(name=f"درحال‌ساخت-{c}", county=c, typ="concrete", kind="uc", cap=float(r10["uc_t"]), lat=lat, lon=lon, zone=zone)
        cv = min(float(r10["cv_t"]), float(r9["semi_t"]))
        if cv > 0:
            capex = cv * p["capex_per_t"]["conv"] * p["capex_factor"]
            f = add(name=f"تبدیل-{c}", county=c, typ="conv", kind="conv", cap=cv, lat=lat, lon=lon, zone=zone,
                    capex=capex, fixed=capex * crf)
            inst.conv_fid[c] = f.fid; inst.semi_cap[c] = float(r9["semi_t"])
    sites = synth.site_coords(seed)
    for (c, k), (lat, lon) in sites.items():
        zone = synth.GEO[c][2]
        for ci, (typ, cap, sf) in enumerate(synth.NEW_CLASSES):
            capex = cap * p["capex_per_t"][typ] * sf * p["capex_factor"]
            add(name=f"جدید-{c}-{k+1}-{ {'concrete':'بتنی','metal':'فلزی'}[typ]}-{cap//1000}هزار", county=c, typ=typ, kind="new", cap=float(cap), lat=lat, lon=lon,
                zone=zone, capex=capex, fixed=capex * crf, site=(c, k), cls=ci)
    return inst


def dist_matrix(la1, lo1, la2, lo2, rf):
    out = np.zeros((len(la1), len(la2)))
    for a in range(len(la1)):
        for b in range(len(la2)):
            out[a, b] = synth.haversine_km(la1[a], lo1[a], la2[b], lo2[b]) * rf
    return out


class Model:
    """Flow model on a given instance. Variables: x[i,f] county->facility, w[f,k] facility->destination,
    u[i,k] direct (unstored), y[f] opening of optional facilities (only when integer)."""

    def __init__(self, inst: Instance):
        self.I = inst
        p = inst.params
        rf = p["road_factor"]
        self.Dcf = dist_matrix(inst.clat, inst.clon, [f.lat for f in inst.facs], [f.lon for f in inst.facs], rf)
        self.Dfk = dist_matrix([f.lat for f in inst.facs], [f.lon for f in inst.facs], inst.dlat, inst.dlon, rf)
        self.Dck = dist_matrix(inst.clat, inst.clon, inst.dlat, inst.dlon, rf)
        self.cidx = {c: i for i, c in enumerate(inst.counties)}
        self.perT = []     # per tonne-through coefficient dict per facility
        price = p["price_per_t"]; lm = p.get("loss_value_mult", 2.5)
        for f in inst.facs:
            tb = inst.tables[f.zone][f.typ]
            opex = p["opex_per_t"]["semi" if f.typ in ("semi",) else ("concrete" if f.typ in ("concrete", "conv") else "metal")]
            e = tb["kwh_per_t"]; l = tb["loss_frac"]
            self.perT.append({"cost": opex + l * price * lm + e * p["energy_tariff"], "energy": e, "loss": l,
                              "co2": e * p["ef_grid_kg_per_kwh"] / 1000.0})

    # --- core builder -----------------------------------------------------------------
    def solve(self, open_set: set | None = None, integer: bool = True, objective: dict | None = None,
              eps: dict | None = None, time_limit: float = 60.0, gap: float = 1e-3):
        I, p = self.I, self.I.params
        objective = objective or {"cost": 1.0}
        nC, nK = len(I.counties), len(I.dests)
        tr, ef = p["transport_per_tkm"], p["ef_transport_kg_per_tkm"] / 1000.0
        # active facilities
        act = []
        opt = []
        for f in I.facs:
            if f.kind in ("existing", "uc"):
                act.append(f.fid)
            elif integer and open_set is None:
                act.append(f.fid); opt.append(f.fid)
            elif open_set is not None and f.fid in open_set:
                act.append(f.fid)
        X = []   # (i, fid)
        for fid in act:
            for i in range(nC):
                if self.Dcf[i, fid] <= p["max_link_km"]:
                    X.append((i, fid))
        W = [(fid, k) for fid in act for k in range(nK)]
        U = [(i, k) for i in range(nC) for k in range(nK)]
        nx, nw, nu, ny = len(X), len(W), len(U), len(opt)
        N = nx + nw + nu + ny
        ox, ow, ou, oy = 0, nx, nx + nw, nx + nw + nu
        coef = {m: np.zeros(N) for m in METRICS}
        for a, (i, fid) in enumerate(X):
            d = self.Dcf[i, fid]; pt = self.perT[fid]
            coef["cost"][a] = d * tr + pt["cost"]; coef["energy"][a] = pt["energy"]; coef["loss"][a] = pt["loss"]
            coef["co2"][a] = d * ef + pt["co2"]
        for a, (fid, k) in enumerate(W):
            d = self.Dfk[fid, k]
            coef["cost"][ow + a] = d * tr; coef["co2"][ow + a] = d * ef
        ol = p["open_loss_frac"]
        for a, (i, k) in enumerate(U):
            d = self.Dck[i, k]
            coef["cost"][ou + a] = d * tr + p["unstored_penalty"] + ol * p["price_per_t"] * p.get("loss_value_mult", 2.5)
            coef["loss"][ou + a] = ol; coef["co2"][ou + a] = d * ef
        fixed_const = 0.0
        for a, fid in enumerate(opt):
            coef["cost"][oy + a] = I.facs[fid].fixed
        if open_set is not None:
            fixed_const = sum(I.facs[fid].fixed for fid in open_set)
        # constraints
        rows, cols, vals, lo, hi = [], [], [], [], []
        r = 0

        def add(entries, l, h):
            nonlocal r
            for c, v in entries:
                rows.append(r); cols.append(c); vals.append(v)
            lo.append(l); hi.append(h); r += 1
        xi = {}
        for a, (i, fid) in enumerate(X):
            xi.setdefault(i, []).append(a); xi.setdefault(("f", fid), []).append(a)
        wf = {}
        for a, (fid, k) in enumerate(W):
            wf.setdefault(fid, []).append(a); wf.setdefault(("k", k), []).append(a)
        ui = {}
        for a, (i, k) in enumerate(U):
            ui.setdefault(i, []).append(a); ui.setdefault(("k", k), []).append(a)
        for i in range(nC):   # supply
            add([(ox + a, 1) for a in xi.get(i, [])] + [(ou + a, 1) for a in ui[i]], I.supply[i], I.supply[i])
        for k in range(nK):   # demand
            add([(ow + a, 1) for a in wf.get(("k", k), [])] + [(ou + a, 1) for a in ui[("k", k)]], I.demand[k], I.demand[k])
        yidx = {fid: oy + a for a, fid in enumerate(opt)}
        conv_open = lambda c: (I.conv_fid.get(c) in (open_set or ()))
        for fid in act:       # balance and capacity
            f = I.facs[fid]
            add([(ox + a, 1) for a in xi.get(("f", fid), [])] + [(ow + a, -1) for a in wf[fid]], 0, 0)
            thr = f.cap * p["turnover"]["semi" if f.typ == "semi" else ("concrete" if f.typ in ("concrete", "conv") else "metal")]
            ent = [(ox + a, 1) for a in xi.get(("f", fid), [])]
            if fid in yidx:
                add(ent + [(yidx[fid], -thr)], -np.inf, 0)
            elif f.typ == "semi" and f.county in I.conv_fid:
                cfid = I.conv_fid[f.county]; red = I.facs[cfid].cap * p["turnover"]["semi"]
                if cfid in yidx:
                    add(ent + [(yidx[cfid], red)], -np.inf, thr)
                elif conv_open(f.county):
                    add(ent, -np.inf, thr - red)
                else:
                    add(ent, -np.inf, thr)
            else:
                add(ent, -np.inf, thr)
        sites = {}
        for fid in opt:
            sites.setdefault(I.facs[fid].site, []).append(fid)
        for s, fl in sites.items():
            add([(yidx[f], 1) for f in fl], -np.inf, 1)
        # epsilon constraints (metric <= value)
        for m, v in (eps or {}).items():
            nz = np.nonzero(coef[m])[0]
            add([(int(c), float(coef[m][c])) for c in nz], -np.inf, v)
        A = coo_matrix((vals, (rows, cols)), shape=(r, N)).tocsr()
        c = sum(wt * coef[m] for m, wt in objective.items())
        lb = np.zeros(N); ub = np.full(N, np.inf)
        if ny:
            ub[oy:] = 1
        integrality = np.zeros(N)
        if ny:
            integrality[oy:] = 1
        res = milp(c, constraints=LinearConstraint(A, np.array(lo), np.array(hi)), bounds=Bounds(lb, ub),
                   integrality=integrality, options={"time_limit": time_limit, "mip_rel_gap": gap, "disp": False})
        if res.x is None:
            return {"status": res.message, "feasible": False}
        z = res.x
        opened = set(opt[a] for a in range(ny) if z[oy + a] > 0.5) if ny else set(open_set or ())
        if open_set is not None:
            opened = set(open_set)
        met = {m: float(coef[m] @ z) for m in METRICS}
        if open_set is not None:
            met["cost"] += fixed_const
        fx = {}
        for a, (i, fid) in enumerate(X):
            if z[ox + a] > 1e-6:
                fx[(i, fid)] = float(z[ox + a])
        tk = sum(v * self.Dcf[i, fid] for (i, fid), v in fx.items())
        tk += sum(float(z[ow + a]) * self.Dfk[fid, k] for a, (fid, k) in enumerate(W))
        tk += sum(float(z[ou + a]) * self.Dck[i, k] for a, (i, k) in enumerate(U))
        stored = float(sum(fx.values())); unstored = float(z[ou:ou + nu].sum())
        return {"feasible": True, "status": "optimal" if res.status == 0 else res.message, "opened": sorted(opened),
                "metrics": met, "stored_t": stored, "unstored_t": unstored, "tkm": float(tk),
                "x": fx, "mip_gap": float(getattr(res, "mip_gap", 0.0) or 0.0),
                "w": {(fid, k): float(z[ow + a]) for a, (fid, k) in enumerate(W) if z[ow + a] > 1e-6}}


def opened_capex(inst: Instance, opened) -> float:
    return sum(inst.facs[f].capex for f in opened if inst.facs[f].kind in ("new", "conv"))
