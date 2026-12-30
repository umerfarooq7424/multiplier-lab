"""Download paired ACS five-year household and person files, one state at a time."""

import os
import subprocess
import sys
import zipfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

STATES = "dc pr nj al ri ny ca tx fl ak az ar co ct de ga hi id il in ia ks ky la me md ma mi mn ms mo mt ne nv nh nm nc nd oh ok or pa sc sd tn ut vt va wa wv wi wy".split()

YEAR = os.getenv("ACS_YEAR", "2024")
BASE = f"https://www2.census.gov/programs-surveys/acs/data/pums/{YEAR}/5-Year"


def fetch(key):
    p = Path(f"raw{YEAR}", f"csv_{key}.zip")
    if zipfile.is_zipfile(p):
        return True
    tmp = p.with_suffix(".part")
    ret = subprocess.run(
        [
            "curl",
            "--fail",
            "--silent",
            "--show-error",
            "-L",
            "--retry",
            "2",
            "--max-time",
            "900",
            f"{BASE}/{p.name}",
            "-o",
            str(tmp),
        ]
    )
    if ret.returncode or not zipfile.is_zipfile(tmp):
        print("FAILED", key, flush=True)
        return False
    tmp.replace(p)
    print(key, p.stat().st_size, flush=True)
    return True


if __name__ == "__main__":
    Path(f"raw{YEAR}").mkdir(exist_ok=True)
    with ThreadPoolExecutor(6) as pool:
        ok = list(
            pool.map(
                fetch, [kind + s for s in (sys.argv[1:] or STATES) for kind in "hp"]
            )
        )
    sys.exit(int(not all(ok)))
