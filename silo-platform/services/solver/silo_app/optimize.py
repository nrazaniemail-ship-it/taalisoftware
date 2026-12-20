"""ε-constraint front, NSGA-II (random-key encoding + LP allocation), entropy-TOPSIS, hypervolume."""
from __future__ import annotations

import numpy as np

from .model import Model, Instance, METRICS


def pt(res):  # objective vector
    return np.array([res["metrics"][m] for m in METRICS])


def eps_front(M: Model, n_loss=7, n_energy=4, time_limit=25.0, gap=3e-3):
    base = M.solve(time_limit=time_limit, gap=gap)
    minloss = M.solve(objective={"loss": 1.0, "cost": 1e-4}, time_limit=time_limit, gap=gap)
    minen = M.solve(objective={"energy": 1.0, "cost": 1e-4}, time_limit=time_limit, gap=gap)
    pts = [("min-cost", base), ("min-loss", minloss), ("min-energy", minen)]
    L0, L1 = base["metrics"]["loss"], minloss["metrics"]["loss"]
    for a in np.linspace(0, 1, n_loss + 2)[1:-1]:
        r = M.solve(eps={"loss": L0 + a * (L1 - L0) * 1.0}, time_limit=time_limit, gap=gap)
        if r["feasible"]:
            pts.append((f"ε-loss {a:.2f}", r))
    E0, E1 = base["metrics"]["energy"], minen["metrics"]["energy"]
    for a in np.linspace(0, 1, n_energy + 2)[1:-1]:
        r = M.solve(eps={"energy": E0 + a * (E1 - E0)}, time_limit=time_limit, gap=gap)
        if r["feasible"]:
            pts.append((f"ε-energy {a:.2f}", r))
    return [(n, r) for n, r in pts if r["feasible"]]


def nondominated(F: np.ndarray) -> np.ndarray:
    n = len(F); keep = np.ones(n, bool)
    for i in range(n):
        if not keep[i]:
            continue
        dom = np.all(F <= F[i], axis=1) & np.any(F < F[i], axis=1)
        if dom.any():
            keep[i] = False
    return keep


def _fronts(F):
    n = len(F); S = [[] for _ in range(n)]; cnt = np.zeros(n, int); fronts = [[]]
    for i in range(n):
        for j in range(n):
            if i == j:
                continue
            if np.all(F[i] <= F[j]) and np.any(F[i] < F[j]):
                S[i].append(j)
            elif np.all(F[j] <= F[i]) and np.any(F[j] < F[i]):
                cnt[i] += 1
        if cnt[i] == 0:
            fronts[0].append(i)
    k = 0
    while fronts[k]:
        nxt = []
        for i in fronts[k]:
            for j in S[i]:
                cnt[j] -= 1
                if cnt[j] == 0:
                    nxt.append(j)
        k += 1; fronts.append(nxt)
    return fronts[:-1]


def _crowd(F, idx):
    d = np.zeros(len(idx))
    if len(idx) <= 2:
        return d + np.inf
    sub = F[idx]
    for m in range(F.shape[1]):
        o = np.argsort(sub[:, m]); d[o[0]] = d[o[-1]] = np.inf
        rng = sub[o[-1], m] - sub[o[0], m] or 1.0
        for a in range(1, len(idx) - 1):
            d[o[a]] += (sub[o[a + 1], m] - sub[o[a - 1], m]) / rng
    return d


class NSGA2:
    """Random-key chromosome: one gene per candidate site (<0.4 none else class by rescaled key) and one gene per
    conversion option (>0.5 open). Objectives Z1..Z4 from LP allocation of the decoded open set."""

    def __init__(self, M: Model, pop=36, gens=25, seed=1, p_none=0.45):
        self.M, self.pop, self.gens, self.rng, self.p_none = M, pop, gens, np.random.default_rng(seed), p_none
        I = M.I
        self.sites = sorted({f.site for f in I.facs if f.kind == "new"})
        self.by_site = {s: [f.fid for f in I.facs if f.site == s] for s in self.sites}
        self.convs = sorted(I.conv_fid.values())
        self.n = len(self.sites) + len(self.convs)
        self.cache = {}

    def decode(self, g):
        opened = set()
        for a, s in enumerate(self.sites):
            if g[a] >= self.p_none:
                k = min(int((g[a] - self.p_none) / (1 - self.p_none) * len(self.by_site[s])), len(self.by_site[s]) - 1)
                opened.add(self.by_site[s][k])
        for b, fid in enumerate(self.convs):
            if g[len(self.sites) + b] > 0.5:
                opened.add(fid)
        return frozenset(opened)

    def evaluate(self, g):
        key = self.decode(g)
        if key not in self.cache:
            r = self.M.solve(open_set=set(key), integer=False)
            self.cache[key] = (pt(r), r)
        return self.cache[key][0]

    def run(self):
        rng = self.rng
        P = rng.random((self.pop, self.n))
        F = np.array([self.evaluate(g) for g in P])
        hist = []
        for gen in range(self.gens):
            fr = _fronts(F); rank = np.zeros(len(F), int); cd = np.zeros(len(F))
            for r, idx in enumerate(fr):
                rank[idx] = r; cd[idx] = _crowd(F, idx)
            def tour():
                a, b = rng.integers(0, len(P), 2)
                return a if (rank[a], -cd[a]) < (rank[b], -cd[b]) else b
            Q = []
            while len(Q) < self.pop:
                p1, p2 = P[tour()], P[tour()]
                u = rng.random(self.n); eta = 15
                beta = np.where(u <= .5, (2 * u) ** (1 / (eta + 1)), (1 / (2 * (1 - u))) ** (1 / (eta + 1)))
                c = 0.5 * ((1 + beta) * p1 + (1 - beta) * p2)
                m = rng.random(self.n) < 1.0 / self.n * 2
                c = np.where(m, np.clip(c + rng.normal(0, 0.25, self.n), 0, 1), c)
                Q.append(np.clip(c, 0, 1))
            Q = np.array(Q); FQ = np.array([self.evaluate(g) for g in Q])
            R = np.vstack([P, Q]); FR = np.vstack([F, FQ]); sel = []
            for idx in _fronts(FR):
                if len(sel) + len(idx) <= self.pop:
                    sel += list(idx)
                else:
                    d = _crowd(FR, idx); order = np.argsort(-d)
                    sel += [idx[o] for o in order[: self.pop - len(sel)]]; break
            P, F = R[sel], FR[sel]
            hist.append(float(F[:, 0].min()))
        nd = nondominated(F)
        sols = []
        seen = set()
        for g, f, k in zip(P, F, nd):
            key = self.decode(g)
            if k and key not in seen:
                seen.add(key); sols.append((key, self.cache[key][1]))
        return sols, hist


def hypervolume_2d(F: np.ndarray, ref: np.ndarray) -> float:
    pts = F[np.all(F < ref, axis=1)]
    if not len(pts):
        return 0.0
    pts = pts[np.argsort(pts[:, 0])]; hv = 0.0; best = ref[1]
    for x, y in pts:
        if y < best:
            hv += (ref[0] - x) * (best - y); best = y
    return float(hv)


def entropy_weights(X: np.ndarray) -> np.ndarray:
    n = len(X)
    P = (X - X.min(0) + 1e-12) / ((X - X.min(0)).sum(0) + 1e-12 * X.shape[1])
    P = np.where(P <= 0, 1e-12, P)
    E = -(P * np.log(P)).sum(0) / np.log(max(n, 2))
    d = 1 - E
    return d / d.sum() if d.sum() > 0 else np.full(X.shape[1], 1 / X.shape[1])


def topsis(X: np.ndarray, w: np.ndarray):
    """All criteria are costs (smaller is better)."""
    Z = X / (np.sqrt((X ** 2).sum(0)) + 1e-12) * w
    best, worst = Z.min(0), Z.max(0)
    dp = np.sqrt(((Z - best) ** 2).sum(1)); dm = np.sqrt(((Z - worst) ** 2).sum(1))
    return dm / (dp + dm + 1e-12)
