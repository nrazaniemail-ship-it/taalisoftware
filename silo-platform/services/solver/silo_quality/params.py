"""Parameter registry with provenance. A parameter without a value is an error, never a default."""
from __future__ import annotations

from pathlib import Path
from typing import Literal, Optional

from openpyxl import load_workbook
from pydantic import BaseModel, model_validator

Origin = Literal["آزمایش", "مقاله", "استاندارد", "برآورد کارشناسی"]


class MissingParameter(KeyError):
    pass


class Parameter(BaseModel):
    model: str
    param: str
    value: Optional[float] = None
    lower: Optional[float] = None
    upper: Optional[float] = None
    unit: str = ""
    applies_to: str = ""
    species_or_genus: str = ""
    origin: Optional[str] = None
    calib_status: Optional[str] = None

    @model_validator(mode="after")
    def _range(self):
        if self.value is not None:
            if self.lower is not None and self.value < self.lower:
                raise ValueError(f"{self.param}: value below lower bound")
            if self.upper is not None and self.value > self.upper:
                raise ValueError(f"{self.param}: value above upper bound")
        return self


class Registry:
    def __init__(self, params: list[Parameter]):
        self._p: dict[tuple[str, str, str], Parameter] = {}
        for p in params:
            self._p[(p.param, p.applies_to, p.species_or_genus)] = p

    def get(self, name: str, applies_to: str = "", species: str = "") -> Parameter:
        key = (name, applies_to, species)
        if key not in self._p:
            raise MissingParameter(f"{name} [{applies_to}/{species}] is not in the registry")
        return self._p[key]

    def require(self, name: str, applies_to: str = "", species: str = "") -> float:
        p = self.get(name, applies_to, species)
        if p.value is None:
            raise MissingParameter(f"{name} [{applies_to}/{species}] has no value yet (fill sheet N21)")
        if p.origin is None:
            raise MissingParameter(f"{name} has a value but no provenance (origin)")
        return p.value

    def missing(self) -> list[str]:
        return sorted(f"{k[0]}[{k[1]}/{k[2]}]" for k, p in self._p.items() if p.value is None)

    def __len__(self) -> int:
        return len(self._p)


def _num(v):
    if v is None or v == "":
        return None
    return float(v)


def load_registry_from_xlsx(path: str | Path, sheet_prefix: str = "N21") -> Registry:
    """Read the N21 sheet. Row 6 holds the machine keys, data starts at row 7."""
    wb = load_workbook(path, data_only=True)
    name = next(n for n in wb.sheetnames if n.startswith(sheet_prefix))
    ws = wb[name]
    keys = [c.value for c in ws[6]]
    out = []
    for row in ws.iter_rows(min_row=7, values_only=True):
        d = dict(zip(keys, row))
        if not d.get("param"):
            continue
        out.append(Parameter(
            model=str(d["model"]), param=str(d["param"]), value=_num(d.get("value")),
            lower=_num(d.get("lower")), upper=_num(d.get("upper")), unit=str(d.get("unit") or ""),
            applies_to=str(d.get("applies_to") or ""), species_or_genus=str(d.get("species_or_genus") or ""),
            origin=d.get("origin"), calib_status=d.get("calib_status")))
    return Registry(out)
