"""Physics/analytic tests. Coefficients below are arbitrary TEST FIXTURES, not crop data."""
import math
from pathlib import Path

import numpy as np
import pytest

from silo_quality import MissingParameter, load_registry_from_xlsx
from silo_quality import aeration, biology, damage, sorption, thermal

FX = dict(A=500.0, B=0.15, C=50.0)  # fixture only


def test_chung_pfost_roundtrip():
    for T in (10.0, 25.0, 40.0):
        for M in (8.0, 12.0, 18.0):
            rh = sorption.chung_pfost_rh(M, T, **FX)
            assert sorption.chung_pfost_emc(rh, T, **FX) == pytest.approx(M, rel=1e-12)


def test_henderson_roundtrip():
    fx = dict(A=1e-5, B=1.8, C=50.0)
    for T in (10.0, 30.0):
        for M in (0.08, 0.14, 0.2):
            rh = sorption.henderson_rh(M, T, **fx)
            assert sorption.henderson_emc(rh, T, **fx) == pytest.approx(M, rel=1e-10)


def test_gab_roundtrip_and_monotone():
    p = dict(M0=0.07, C=10.0, K=0.8)
    aws = np.linspace(0.05, 0.9, 12)
    ms = [sorption.gab_moisture(a, **p) for a in aws]
    assert all(x < y for x, y in zip(ms, ms[1:]))
    for a in aws:
        assert sorption.gab_aw(sorption.gab_moisture(a, **p), **p) == pytest.approx(a, abs=1e-9)
    with pytest.raises(ValueError):
        sorption.gab_moisture(1.3, **p)


def test_dml_stoichiometry():
    assert damage.DML_PER_KG_CO2 == pytest.approx(180.156 / (6 * 44.009))
    assert damage.dry_matter_loss_from_co2(1.4667) == pytest.approx(1.0, abs=1e-3)


def test_damage_index_constant_and_variable():
    t = np.linspace(0, 10, 101)
    assert damage.damage_index(t, [20] * 101, [15] * 101, lambda T, M: 40.0) == pytest.approx(10 / 40.0)
    # half the time at t_safe=10, half at 20 -> 5/10 + 5/20
    T = [0] * 51 + [1] * 50
    f = lambda T_, M_: 10.0 if T_ == 0 else 20.0
    d = damage.damage_index(t, [0] * 51 + [1] * 50, [0] * 101, f)
    assert d == pytest.approx(0.5 + 0.25, abs=0.03)


def test_safe_time_table_no_silent_extrapolation():
    f = damage.log_safe_time_table([10, 30], [14, 18], np.array([[100.0, 20.0], [50.0, 5.0]]))
    assert f(10, 14) == pytest.approx(100.0)
    assert f(30, 18) == pytest.approx(5.0)
    with pytest.raises(ValueError):
        f(40, 16)


def test_cardinal_properties():
    c = (5.0, 28.0, 38.0)
    assert biology.cardinal(28.0, *c) == pytest.approx(1.0)
    assert biology.cardinal(5.0, *c) == 0.0 and biology.cardinal(38.0, *c) == 0.0
    assert biology.cardinal(60, *c) == 0.0
    xs = np.linspace(5.5, 37.5, 200)
    assert max(biology.cardinal(x, *c) for x in xs) <= 1.0 + 1e-9
    with pytest.raises(ValueError):
        biology.cardinal(10, 10, 5, 20)


def test_insect_logistic_matches_closed_form():
    r, K, N0 = 0.08, 1000.0, 0.5
    t, N = biology.insect_logistic(N0, 120.0, lambda t: r, K)
    exact = K / (1 + (K / N0 - 1) * np.exp(-r * t))
    assert np.max(np.abs(N - exact) / exact) < 1e-5
    t2, N2 = biology.insect_logistic(0.0, 10.0, lambda t: 0.0, K, immigration=0.3)
    assert N2[-1] == pytest.approx(3.0, rel=1e-6)  # r=0: N = I t


def test_mold_index_zero_outside_limits_and_linear_at_optimum():
    t = np.linspace(0, 10, 11)
    Tc, awc = (5.0, 28.0, 38.0), (0.75, 0.95, 0.999)
    assert biology.mold_index(t, [20] * 11, [0.6] * 11, 0.5, Tc, awc) == 0.0
    assert biology.mold_index(t, [28] * 11, [0.95] * 11, 0.5, Tc, awc) == pytest.approx(5.0)


def test_thermal_steady_state_with_uniform_source():
    L, k, rcp, q, Tb = 10.0, 0.15, 1.0e6, 2.0, 20.0
    n = 81
    z = np.linspace(0, L, n)
    t, T = thermal.simulate(np.full(n, Tb), L, rcp, k, dt_s=50 * 86400.0, n_steps=400,
                            T_top=lambda t: Tb, T_bottom=lambda t: Tb, source=lambda T: np.full_like(T, q), save_every=400)
    exact = Tb + q / (2 * k) * z * (L - z)
    assert np.max(np.abs(T[-1] - exact)) < 1e-8 * exact.max()


def test_thermal_decay_of_sine_mode():
    L, k, rcp, Tb, A = 5.0, 0.2, 1.2e6, 15.0, 4.0
    n = 201
    z = np.linspace(0, L, n)
    alpha = k / rcp
    dt = 600.0
    steps = 2000
    t, T = thermal.simulate(Tb + A * np.sin(np.pi * z / L), L, rcp, k, dt, steps,
                            lambda t: Tb, lambda t: Tb, save_every=steps)
    exact = Tb + A * np.sin(np.pi * z / L) * math.exp(-alpha * (np.pi / L) ** 2 * steps * dt)
    assert np.max(np.abs(T[-1] - exact)) < 0.01 * A  # backward-Euler time error < 1 %


def test_aeration_shedd_and_fan_power():
    assert aeration.pressure_drop_per_m(1.0, 1.0, 1.0) == pytest.approx(1 / math.log(2))
    assert aeration.pressure_drop_per_m(0.0, 1.0, 1.0) == 0.0
    p1 = aeration.fan_power_w(0.01, 100.0, 8.0, 3000.0, 20.0, 0.5)
    p2 = aeration.fan_power_w(0.01, 100.0, 8.0, 3000.0, 20.0, 1.0)
    assert p1 == pytest.approx(2 * p2)
    assert aeration.aeration_energy_kwh(1000.0, 3.0) == pytest.approx(3.0)
    with pytest.raises(ValueError):
        aeration.fan_power_w(0.01, 1, 1, 1, 1, 0)


NAT = Path(__file__).resolve().parents[3] / "data" / "templates" / "silo_data_national.xlsx"


@pytest.mark.skipif(not NAT.exists(), reason="templates not built")
def test_registry_refuses_missing_values():
    reg = load_registry_from_xlsx(NAT)
    assert len(reg) > 40
    assert len(reg.missing()) == len(reg)  # nothing filled yet
    with pytest.raises(MissingParameter):
        reg.require("rho_bulk", "", "")
