"""Cardinal-parameter response functions and biological growth models.

Cardinal function (Rosso et al., CTMI with n=2): equals 1 at the optimum, 0 at the
minimum and maximum. Used for temperature, water activity and grain moisture.
"""
from __future__ import annotations

from typing import Callable

import numpy as np
from scipy.integrate import solve_ivp


def cardinal(x: float, xmin: float, xopt: float, xmax: float) -> float:
    if not xmin < xopt < xmax:
        raise ValueError("need xmin < xopt < xmax")
    if x <= xmin or x >= xmax:
        return 0.0
    num = (x - xmax) * (x - xmin) ** 2
    den = (xopt - xmin) * ((xopt - xmin) * (x - xopt) - (xopt - xmax) * (xopt + xmin - 2.0 * x))
    return num / den


def growth_rate(mu_opt: float, T: float, aw: float, Tc: tuple[float, float, float], awc: tuple[float, float, float]) -> float:
    """Specific growth rate mu = mu_opt * gamma(T) * gamma(aw) (gamma multiplicative)."""
    return mu_opt * cardinal(T, *Tc) * cardinal(aw, *awc)


def mold_index(times_d, T, aw, mu_opt, Tc, awc) -> float:
    """Accumulated ln-growth  integral mu dt  (dimensionless); compare to the registry threshold."""
    t = np.asarray(times_d, float)
    mu = np.array([growth_rate(mu_opt, a, b, Tc, awc) for a, b in zip(T, aw)])
    return float(np.trapezoid(mu, t))


def insect_logistic(N0: float, t_end_d: float, r_fn: Callable[[float], float], K: float, immigration: float = 0.0,
                    n_out: int = 200):
    """dN/dt = r(t) N (1 - N/K) + I. r_fn(t) gives the net intrinsic rate (1/day) from the
    temperature/moisture response at time t. Returns (t, N)."""
    def rhs(t, y):
        return [r_fn(t) * y[0] * (1.0 - y[0] / K) + immigration]
    ts = np.linspace(0.0, t_end_d, n_out)
    sol = solve_ivp(rhs, (0.0, t_end_d), [N0], t_eval=ts, rtol=1e-9, atol=1e-12)
    return sol.t, sol.y[0]
