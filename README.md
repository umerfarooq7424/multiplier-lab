# Multiplier Lab

[Live application](https://umerfarooq7424.github.io/multiplier-lab/)

Model a proposed development with up to 12 housing profiles. Set expected occupancy, pin a baseline, edit the mix and compare projected residents, school-age children and public K–12 pupils. Export or print before leaving the page. The baseline exists only in the current session.

## Run the app

Extract the entire folder and open index.html. Alternatively run `python -m http.server 8001` and open http://localhost:8001. The browser needs no Python packages or live Census connection. Data library includes both national CSV files in gzip format and a readable CSV for the selected state.

## Rebuild from raw microdata

Run from this directory using Python 3.12, curl and a POSIX shell. Allow at least 8 GB of free disk and 8 GB of RAM. The following first runs a direct New Jersey check against the packaged release. It then builds both periods for every state, DC and Puerto Rico. The final command refreshes the data inside this app and its sibling housing-atlas. Use --atlas results/atlas instead for a standalone rebuild. Run against a working copy to keep the packaged snapshot.

```bash
python -m venv .venv
. .venv/bin/activate
python -m pip install -r requirements.txt
python -m unittest
python download.py nj
python check_raw.py
for year in 2024 2021
do
  ACS_YEAR=$year python download.py || exit 1
  python compute.py "$year" || exit 1
done
python package_data.py
```

For a quick example, run `python download.py ri` then `python compute.py 2024 ri`. The resulting results/2024/ri.json contains the cell map, cutoffs, metric names and input hashes. Verify raw hashes against manifest.json when reproducing this snapshot. Review variable dictionaries and add tests before changing the release year.

## Check the example

The example uses 150 two-bedroom rentals in buildings with 5–49 units and 100 studio or one-bedroom rentals in buildings with at least 50 units. New Jersey 2020–24 at 95% occupancy gives 489 residents, 68 children ages 5–17 and 60 public K–12 students after rounding. The grade bands round independently. Counts represent expected occupancy, not net increases in district enrollment.

See METHODS.md for data sources, coding, weights, reliability limits and the export dictionary. The Manrope font is covered by OFL.txt.


## Hosting

GitHub Pages serves the root folder on the main branch.
