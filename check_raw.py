"""Independent direct calculation of the New Jersey demonstration using pandas."""

import json
import zipfile
from pathlib import Path

import numpy as np
import pandas as pd


def read(k, columns):
    with zipfile.ZipFile(f"raw2024/csv_{k}nj.zip") as z:
        with z.open(next(n for n in z.namelist() if n.endswith(".csv"))) as f:
            return pd.read_csv(f, usecols=columns)


weights = ["WGTP"] + ["WGTP" + str(i) for i in range(1, 81)]
h = read("h", ["SERIALNO", "NP", "TYPEHUGQ", "BLD", "TEN", "BDSP"] + weights)
p = read("p", ["SERIALNO", "AGEP", "SCH", "SCHG"])
p["child"] = p.AGEP.between(5, 17)
p["public"] = p.child & p.SCH.eq(2) & p.SCHG.between(2, 14)
h = h.query("TYPEHUGQ==1 and NP>0 and WGTP>0").merge(
    p.groupby("SERIALNO")[["child", "public"]].sum(),
    left_on="SERIALNO",
    right_index=True,
    validate="one_to_one",
)
reference = json.loads(Path("2024-nj.js").read_text().split("=", 1)[1])[
    "cells"
]
total = np.zeros(3)
for key, frame, units in [
    ("00000", h, 0),
    ("42200", h.query("6<=BLD<=8 and TEN>=3 and BDSP==2"), 150),
    ("52100", h.query("BLD==9 and TEN>=3 and BDSP<=1"), 100),
]:
    ratios = np.array(
        [
            np.average(frame[["NP", "child", "public"]], weights=frame[w], axis=0)
            for w in weights
        ]
    )
    error = np.sqrt(((ratios[1:] - ratios[0]) ** 2).sum(axis=0) / 20)
    ref = reference[key]
    assert len(frame) == ref[0] and frame.WGTP.sum() == ref[1]
    np.testing.assert_allclose(ratios[0], ref[2:5], atol=5.1e-8)
    np.testing.assert_allclose(error, ref[19:22], atol=5.1e-8)
    total += ratios[0] * units * 0.95
print("Checked means, weights and replicate errors. Scenario totals:", total)
np.testing.assert_equal(total.round(), [489, 68, 60])
