"""Equilibrium moisture / relative humidity relations.

Units: T in deg C, RH as a fraction 0..1, M in the same moisture unit the
coefficients were fitted in (state it in the registry). Coefficients A,B,C are
supplied by the caller; there are no built-in crop coefficients.
"""
from __future__ import annotations

import math

from scipy.optimize import brentq


def chung_pfost_rh(M: float, T: float, A: float, B: float, C: float) -> float:
    """Modified Chung-Pfost: RH = exp(-A/(T+C) * exp(-B*M))."""
    return math.exp(-A / (T + C) * math.exp(-B * M))


def chung_pfost_emc(RH: float, T: float, A: float, B: float, C: float) -> float:
    if not 0.0 < RH < 1.0:
        raise ValueError("RH must be in (0,1)")
    return -math.log(-(T + C) * math.log(RH) / A) / B


def henderson_rh(M: float, T: float, A: float, B: float, C: float) -> float:
    """Modified Henderson: 1-RH = exp(-A*(T+C)*M**B)."""
    return 1.0 - math.exp(-A * (T + C) * M ** B)


def henderson_emc(RH: float, T: float, A: float, B: float, C: float) -> float:
    if not 0.0 < RH < 1.0:
        raise ValueError("RH must be in (0,1)")
    return (math.log(1.0 - RH) / (-A * (T + C))) ** (1.0 / B)


def gab_moisture(aw: float, M0: float, C: float, K: float) -> float:
    """GAB isotherm: M = M0*C*K*aw / ((1-K aw)(1-K aw + C K aw))."""
    if not 0.0 <= aw < 1.0 / K:
        raise ValueError("aw outside GAB validity (K*aw must be < 1)")
    x = K * aw
    return M0 * C * x / ((1.0 - x) * (1.0 - x + C * x))


def gab_aw(M: float, M0: float, C: float, K: float) -> float:
    """Inverse GAB by bracketing (GAB is monotone on 0 <= K*aw < 1)."""
    hi = (1.0 - 1e-12) / K
    if M < 0 or M >= gab_moisture(hi, M0, C, K):
        raise ValueError("M outside the invertible GAB range")
    if M == 0:
        return 0.0
    return brentq(lambda a: gab_moisture(a, M0, C, K) - M, 0.0, hi, xtol=1e-14, rtol=1e-13)
