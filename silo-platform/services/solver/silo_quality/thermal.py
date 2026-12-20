"""1-D transient heat conduction in a grain column with a volumetric heat source.

rho*cp*dT/dt = k d2T/dz2 + q(T)   (backward Euler, source treated explicitly)
Boundaries: Dirichlet temperatures given as functions of time (top = roof/air, bottom = floor).
"""
from __future__ import annotations

from typing import Callable

import numpy as np
from scipy.linalg import solve_banded


def simulate(T0: np.ndarray, height_m: float, rho_cp: float, k: float, dt_s: float, n_steps: int,
             T_top: Callable[[float], float], T_bottom: Callable[[float], float],
             source: Callable[[np.ndarray], np.ndarray] | None = None, save_every: int = 1):
    n = len(T0)
    dz = height_m / (n - 1)
    lam = k * dt_s / (rho_cp * dz * dz)
    ab = np.zeros((3, n))
    ab[1, :] = 1.0 + 2.0 * lam
    ab[0, 1:] = -lam
    ab[2, :-1] = -lam
    ab[1, 0] = ab[1, -1] = 1.0
    ab[0, 1] = 0.0
    ab[2, -2] = 0.0
    T = np.array(T0, float)
    out = [T.copy()]
    times = [0.0]
    for s in range(1, n_steps + 1):
        t = s * dt_s
        rhs = T.copy()
        if source is not None:
            rhs += dt_s * source(T) / rho_cp
        rhs[0] = T_bottom(t)
        rhs[-1] = T_top(t)
        T = solve_banded((1, 1), ab, rhs)
        if s % save_every == 0:
            out.append(T.copy())
            times.append(t)
    return np.array(times), np.array(out)
