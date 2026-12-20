"""Per-type, per-climate-zone loss fraction and energy per tonne stored.

Built on the physics core (silo_quality.damage / biology / aeration), but EVERY coefficient here is
HYPOTHETICAL: the t_safe(T,M) surface is a synthetic shape (qualitatively similar to published allowable-storage-time
trends: strong decrease with T and M), not a fitted dataset. The type offsets (metal hotter, semi-mechanised wetter and
more insects) are modelling assumptions of the demo, so outputs favouring a type are NOT evidence.
"""
from __future__ import annotations

import math

from silo_quality import aeration, biology, damage

CLIMATE = {  # annual-mean air temperature, amplitude (deg C), hypothetical
    "plain": (25.5, 12.5), "south": (27.0, 11.5), "mountain": (22.5, 11.0),
}
TYPE_ASSUMP = {  # damping of grain temperature vs air, summer solar offset, grain moisture %, insect multiplier,
                 # handling kWh/t, aeration hours/yr, bed depth m
    "concrete": dict(damp=0.45, solar=0.0, M=11.5, ins=0.7, handling=1.5, fan_h=400, depth=20.0),
    "metal": dict(damp=0.95, solar=5.0, M=11.5, ins=1.0, handling=1.8, fan_h=800, depth=12.0),
    "semi": dict(damp=0.85, solar=2.0, M=12.2, ins=2.2, handling=0.6, fan_h=0, depth=6.0),
    "conv": dict(damp=0.80, solar=2.0, M=11.8, ins=1.2, handling=1.4, fan_h=300, depth=10.0),
}
T0_SAFE, KT, KM = 250.0, 0.115, 0.9   # synthetic t_safe(20C, 12%)=250 d
DML_LIMIT = 0.005                     # 0.5 % dry-matter loss at D = 1
INSECT_MONTH = 0.0012                 # loss fraction per month at insect optimum, multiplier 1
SHEDD_A, SHEDD_B, FAN_Q, FAN_EFF, RHO = 2.7e4, 8.0, 0.02, 0.5, 0.78


def t_safe(T: float, M: float) -> float:
    T = min(max(T, 5.0), 45.0)
    return T0_SAFE * math.exp(-KT * (T - 20.0) - KM * (M - 12.0))


def air_T(zone: str, month: int) -> float:
    Tm, A = CLIMATE[zone]
    return Tm + A * math.cos(2 * math.pi * (month - 6.5) / 12.0)   # peak mid-July (month index 0=Jan)


def grain_T(zone: str, typ: str, month: int) -> float:
    a = TYPE_ASSUMP[typ]
    Tm, _ = CLIMATE[zone]
    Ta = air_T(zone, month)
    summer = max(0.0, math.cos(2 * math.pi * (month - 6.5) / 12.0))
    return Tm + a["damp"] * (Ta - Tm) + a["solar"] * summer


def loss_and_energy(zone: str, typ: str, residence_weights, start_month: int) -> dict:
    a = TYPE_ASSUMP[typ]
    loss = 0.0
    detail = []
    for k, w in enumerate(residence_weights):
        m = (start_month + k) % 12
        T = grain_T(zone, typ, m)
        D = damage.damage_index([0.0, 30.0], [T, T], [a["M"], a["M"]], t_safe)
        dml = DML_LIMIT * D
        ins = INSECT_MONTH * a["ins"] * biology.cardinal(T, 15.0, 32.0, 40.0)
        detail.append({"month": m + 1, "T": round(T, 1), "dml": dml, "insect": ins, "w": w})
        loss += w * (dml + ins)
    area_pt = 1.0 / (RHO * a["depth"])
    p_w = aeration.fan_power_w(FAN_Q, area_pt, a["depth"], SHEDD_A, SHEDD_B, FAN_EFF) if a["fan_h"] else 0.0
    e_fan = aeration.aeration_energy_kwh(p_w, a["fan_h"])
    return {"loss_frac": loss, "kwh_per_t": e_fan + a["handling"], "fan_kwh_per_t": e_fan, "monthly": detail}


def build_tables(residence_weights, start_month: int) -> dict:
    return {z: {t: loss_and_energy(z, t, residence_weights, start_month) for t in TYPE_ASSUMP} for z in CLIMATE}
