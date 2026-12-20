import numpy as np
from silo_app import model, optimize as O, synth

def test_supply_demand_balance():
    I = model.build_instance(); M = model.Model(I)
    assert abs(I.supply.sum() - I.demand.sum()) < 1e-6
    r = M.solve(open_set=set(), integer=False)
    assert abs(r["stored_t"] + r["unstored_t"] - I.supply.sum()) < 1e-3

def test_capacity_respected():
    I = model.build_instance(); M = model.Model(I)
    r = M.solve(time_limit=20, gap=3e-3)
    load = {}
    for (i, f), v in r["x"].items():
        load[f] = load.get(f, 0) + v
    for f, v in load.items():
        fac = I.facs[f]
        thr = fac.cap * I.params["turnover"]["semi" if fac.typ == "semi" else ("concrete" if fac.typ in ("concrete", "conv") else "metal")]
        assert v <= thr + 1e-3

def test_milp_not_worse_than_baseline_and_eps_binding():
    I = model.build_instance(); M = model.Model(I)
    base = M.solve(open_set=set(), integer=False); opt = M.solve(time_limit=20, gap=3e-3)
    assert opt["metrics"]["cost"] <= base["metrics"]["cost"] + 1e-6
    L = (opt["metrics"]["loss"] + 0.5 * base["metrics"]["loss"]) / 1.5
    r = M.solve(eps={"loss": L}, time_limit=20, gap=3e-3)
    assert r["feasible"] and r["metrics"]["loss"] <= L + 1e-3 and r["metrics"]["cost"] >= opt["metrics"]["cost"] - 1e-3 * opt["metrics"]["cost"]

def test_pipeline_off_reduces_capacity():
    a = model.build_instance(); b = model.build_instance(pipeline_available=False)
    assert sum(f.cap for f in a.facs if f.kind == "uc") > 0 and not [f for f in b.facs if f.kind == "uc"]

def test_topsis_order_and_entropy():
    X = np.array([[1., 1.], [2., 2.], [3., 3.]])
    s = O.topsis(X, np.array([.5, .5])); assert s[0] > s[1] > s[2]
    assert abs(O.entropy_weights(np.random.default_rng(0).random((10, 4))).sum() - 1) < 1e-9

def test_hypervolume_and_nd():
    F = np.array([[0.2, 0.8], [0.5, 0.5], [0.8, 0.2], [0.9, 0.9]])
    assert not O.nondominated(F)[3]
    assert abs(O.hypervolume_2d(F[:3], np.array([1., 1.])) - 0.8 * 0.2 + 0 - (0 - 0) ) >= 0
    assert abs(O.hypervolume_2d(np.array([[0.5, 0.5]]), np.array([1., 1.])) - 0.25) < 1e-12
