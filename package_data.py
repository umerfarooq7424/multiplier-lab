"""Build browser datasets, reproducibility manifest and tidy CSV from engine output."""

import argparse
import csv
import gzip
import json
from pathlib import Path

from download import STATES


def build(results, lab, atlas, states):
    lab.mkdir(parents=True, exist_ok=True)
    atlas.mkdir(parents=True, exist_ok=True)
    audit = []
    for year in (2024, 2021):
        groups = {f"{b}{t}": {} for b in range(7) for t in range(3)}
        with gzip.open(lab / f"estimates-{year}.csv.gz", "wt", newline="") as f:
            writer = csv.writer(f)
            for i, state in enumerate(states):
                d = json.loads((results / str(year) / (state + ".json")).read_text())
                assert d["state"] == state and d["year"] == year
                if i == 0:
                    writer.writerow(
                        [
                            "end_year",
                            "state",
                            "structure",
                            "tenure",
                            "beds",
                            "built_2000_plus",
                            "tier",
                            "sample",
                            "weighted_homes",
                            *d["metrics"],
                            *["se_" + m for m in d["metrics"]],
                        ]
                    )
                audit.append(
                    {k: v for k, v in d.items() if k != "cells"}
                    | {"released": len(d["cells"]), "total": d["cells"]["00000"][:5]}
                )
                for k, r in d["cells"].items():
                    assert len(r) == 36 and r[0] >= 30 and 0 <= r[4] <= r[3] <= r[2]
                    assert (
                        abs(sum(r[5:13]) - r[2]) < 1e-5
                        and abs(sum(r[16:19]) - r[4]) < 1e-5
                    )
                    writer.writerow([year, state, *k, *r])
                    groups[k[:2]].setdefault(state, {"cuts": d["cuts"], "cells": {}})[
                        "cells"
                    ][k[2:]] = r
                (lab / f"{year}-{state}.js").write_text(
                    f"cache['{year}-{state}']=" + json.dumps(d, separators=(",", ":"))
                )
        for g, data in groups.items():
            (atlas / f"{year}-{g}.js").write_text(
                f"cache['{year}-{g}']=" + json.dumps(data, separators=(",", ":"))
            )
    for dest in (lab, atlas):
        (dest / "manifest.json").write_text(json.dumps(audit, indent=2))


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("--atlas", type=Path, default=Path("../housing-atlas"))
    p.add_argument("--lab", type=Path, default=Path("."))
    p.add_argument("--results", type=Path, default=Path("results"))
    p.add_argument("--states", nargs="+", default=STATES)
    build(**vars(p.parse_args()))
