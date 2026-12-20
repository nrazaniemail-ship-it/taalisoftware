"""Dry-matter loss and accumulated deterioration (allowable-storage-time) index."""
from __future__ import annotations

from typing import Callable, Sequence

import numpy as np
from scipy.interpolate import RegularGridInterpolator

# Respiration of a carbohydrate substrate: C6H12O6 + 6 O2 -> 6 CO2 + 6 H2O
M_GLUCOSE = 180.156
M_CO2 = 44.009
DML_PER_KG_CO2 = M_GLUCOSE / (6.0 * M_CO2)  # kg dry matter per kg CO2 (stoichiometry, glucose basis)


def dry_matter_loss_from_co2(co2_kg: float) -> float:
    return co2_kg * DML_PER_KG_CO2


def damage_index(times_d: Sequence[float], T: Sequence[float], M: Sequence[float],
                 t_safe: Callable[[float, float], float]) -> float:
    """Variable-condition allowable storage time: D = integral dt / t_safe(T(t), M(t)).
    Quality limit is reached when D >= 1. Trapezoidal rule on the supplied series."""
    t = np.asarray(times_d, float)
    f = np.array([1.0 / t_safe(a, b) for a, b in zip(T, M)])
    return float(np.trapezoid(f, t))


def log_safe_time_table(T_grid: Sequence[float], M_grid: Sequence[float], t_safe_days: np.ndarray):
    """Build t_safe(T, M) by bilinear interpolation of ln(t_safe) on a (T, M) grid taken
    from experiments or literature. Out-of-grid queries raise (no silent extrapolation)."""
    interp = RegularGridInterpolator((np.asarray(T_grid, float), np.asarray(M_grid, float)),
                                     np.log(np.asarray(t_safe_days, float)), bounds_error=True)

    def f(T: float, M: float) -> float:
        return float(np.exp(interp([[T, M]])[0]))
    return f
