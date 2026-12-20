"""Aeration fan energy. Airflow resistance in Shedd form: dP/L = a Q^2 / ln(1 + b Q),
Q = superficial air velocity (m3 / s / m2), dP/L in Pa/m. Coefficients a, b come from the registry."""
from __future__ import annotations

import math


def pressure_drop_per_m(Q: float, a: float, b: float) -> float:
    if Q <= 0:
        return 0.0
    return a * Q * Q / math.log(1.0 + b * Q)


def fan_power_w(Q_m3_s_per_m2: float, area_m2: float, depth_m: float, a: float, b: float, efficiency: float) -> float:
    if not 0.0 < efficiency <= 1.0:
        raise ValueError("efficiency must be in (0,1]")
    dP = pressure_drop_per_m(Q_m3_s_per_m2, a, b) * depth_m
    return Q_m3_s_per_m2 * area_m2 * dP / efficiency


def aeration_energy_kwh(power_w: float, hours: float) -> float:
    return power_w * hours / 1000.0
