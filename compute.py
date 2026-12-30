"""Household-level, design-weighted ACS multiplier engine. Run from the project root."""

import os

os.environ["OPENBLAS_NUM_THREADS"] = "1"
os.environ["OMP_NUM_THREADS"] = "1"
import hashlib
import json
import sys
import zipfile
from pathlib import Path

import numpy as np
import pandas as pd
import pyarrow as pa
import pyarrow.csv as csv

from download import STATES

WEIGHTS = ["WGTP"] + ["WGTP" + str(i) for i in range(1, 81)]
METRICS = [
    "residents",
    "children_5_17",
    "public_K12",
    "age0_4",
    "age5_17",
    "age18_34",
    "age35_44",
    "age45_54",
    "age55_64",
    "age65_74",
    "age75plus",
    "enrolled_K5",
    "enrolled_6_8",
    "enrolled_9_12",
    "public_K5",
    "public_6_8",
    "public_9_12",
]


def read(path, cols):
    with zipfile.ZipFile(path) as z:
        tables = []
        for name in z.namelist():
            if not name.lower().endswith(".csv"):
                continue
            with z.open(name) as f:
                t = csv.read_csv(
                    f,
                    read_options=csv.ReadOptions(use_threads=False),
                    convert_options=csv.ConvertOptions(
                        include_columns=cols,
                        column_types={
                            c: pa.string() if c == "SERIALNO" else pa.int32()
                            for c in cols
                        },
                    ),
                )
                tables.append(t)
    return pa.concat_tables(tables).to_pandas(split_blocks=True)


def outcomes(h, p):
    idx = pd.Index(h.SERIALNO)
    assert idx.is_unique
    ids = idx.get_indexer(p.SERIALNO)
    valid = ids >= 0
    ids = ids[valid]
    age, sch, grade = [p[c].to_numpy()[valid] for c in ("AGEP", "SCH", "SCHG")]
    counts = lambda mask: np.bincount(ids[mask], minlength=len(h))
    child = (age >= 5) & (age <= 17)
    public = (sch == 2) & child & (grade >= 2) & (grade <= 14)
    grades = [
        child & (grade >= lo) & (grade <= hi) for lo, hi in [(2, 7), (8, 10), (11, 14)]
    ]
    bins = np.searchsorted([5, 18, 35, 45, 55, 65, 75], age, side="right")
    x = np.array(
        [
            np.ones(len(h)),
            h.NP,
            counts(child),
            counts(public),
            *[counts(bins == i) for i in range(8)],
            *[counts(g) for g in grades],
            *[counts(g & public) for g in grades],
        ],
        dtype=float,
    ).T
    assert np.array_equal(x[:, 4:12].sum(1), h.NP), "Unmatched persons"
    assert np.array_equal(x[:, -3:].sum(1), x[:, 3])
    return x


def tier(price, weight, eligible):
    group = np.zeros(len(price), int)
    m = eligible & np.isfinite(price) & (price > 0)
    if not m.any():
        return group, []
    order = np.argsort(price[m])
    w = weight[m][order].cumsum()
    cuts = price[m][order][np.searchsorted(w, [w[-1] / 3, 2 * w[-1] / 3])]
    group[m] = np.searchsorted(cuts, price[m]) + 1
    return group, cuts.tolist()


def summarize(a, n):
    if n < 30 or a[0, 0] <= 0:
        return None
    est = a[0, 1:] / a[0, 0]
    se = np.full_like(est, np.nan)
    if np.min(a[1:, 0]) > 0:
        rep = a[1:, 1:] / a[1:, 0, None]
        se = np.sqrt(0.05 * np.sum((rep - est) ** 2, axis=0))
    return [
        int(n),
        int(a[0, 0]),
        *[round(v, 7) if np.isfinite(v) else None for v in np.r_[est, se]],
    ]


def process(year, state):
    paths = [Path(f"raw{year}/csv_{k}{state}.zip") for k in "hp"]
    h = read(
        paths[0],
        [
            "SERIALNO",
            "NP",
            "TYPEHUGQ",
            "BDSP",
            "TEN",
            "BLD",
            "YRBLT",
            "ADJHSG",
            "VALP",
            "GRNTP",
        ]
        + WEIGHTS,
    )
    h = h[(h.TYPEHUGQ == 1) & (h.NP > 0) & (h.WGTP > 0)].reset_index(drop=True)
    p = read(paths[1], ["SERIALNO", "AGEP", "SCH", "SCHG"])
    x = outcomes(h, p)
    del p
    w = h[WEIGHTS].to_numpy(dtype="float64")
    assert h[["TEN", "BLD", "BDSP", "YRBLT"]].notna().all().all()
    build = np.array([0, 6, 1, 2, 3, 3, 4, 4, 4, 5, 6])[h.BLD.astype(int)]
    bed = np.clip(h.BDSP.to_numpy(int), 1, 4)
    ten = np.where(h.TEN <= 2, 1, 2)
    new = (h.YRBLT >= 2000).to_numpy(int)
    price = np.rint(np.where(ten == 1, h.VALP, h.GRNTP) * h.ADJHSG.to_numpy() / 1e6)
    own, oc = tier(price, w[:, 0], ten == 1)
    rent, rc = tier(price, w[:, 0], ten == 2)
    code = build * 10000 + ten * 1000 + bed * 100 + new * 10 + own + rent
    order = np.argsort(code)
    keys, starts, n = np.unique(code[order], return_index=True, return_counts=True)
    sums = {}
    for k, i, count in zip(keys, starts, n):
        ix = order[i : i + count]
        a = w[ix].T @ x[ix]
        b, t, r, y, v = map(int, str(k))
        for B in [0, b]:
            for T in [0, t]:
                for R in [0, r]:
                    for Y in range(y + 1):
                        for V in [0, v] if v else [0]:
                            key = f"{B}{T}{R}{Y}{V}"
                            if key not in sums:
                                sums[key] = [a.copy(), int(count)]
                            else:
                                sums[key][0] += a
                                sums[key][1] += int(count)
    cells = {k: res for k, (a, n) in sums.items() if (res := summarize(a, n))}
    assert cells["00000"][:2] == [len(h), int(w[:, 0].sum())]
    out = dict(
        year=year,
        state=state,
        metrics=METRICS,
        cuts=[oc, rc],
        cells=cells,
        sha256={
            p.name: hashlib.file_digest(p.open("rb"), "sha256").hexdigest()
            for p in paths
        },
    )
    dest = Path("results", str(year), state + ".json")
    dest.parent.mkdir(parents=True, exist_ok=True)
    tmp = dest.with_suffix(".tmp")
    tmp.write_text(json.dumps(out, separators=(",", ":"), allow_nan=False))
    tmp.replace(dest)
    print(year, state, len(cells), cells["00000"][:5], flush=True)


if __name__ == "__main__":
    for s in sys.argv[2:] or STATES:
        process(int(sys.argv[1]), s)
