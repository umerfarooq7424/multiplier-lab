# Residential demographic multipliers

The three applications share the same database. They are independent calculations by the project developer using the U.S. Census Bureau’s five-year ACS and PRCS Public Use Microdata Sample. The 2017–2021 period provides a historical check. The 2020–2024 period is an independent extension. Rutgers has not certified this extension.

## Reference

Alexandru Voicu and David Listokin, *Who Lives in America’s Housing? Fifty State Demographic Multipliers* (April 2025), Center for Urban Policy Research, Edward J. Bloustein School of Planning and Public Policy, Rutgers, The State University of New Jersey. See definitions on pp. 3–4, the organization of the tables on pp. 13–16, precision on pp. 28–31, and New Jersey tables in Part Two. The authors credit Umer Farooq for the database. The [Rutgers state files and Quick Guide](https://rutgers.app.box.com/v/dmtables-50states?page=1) provide the reference values. The report and state tables take precedence over inconsistent dates or repeated tenure labels in the brief guide.

## Table definitions

- II-A includes units built from 2000 through the survey end year. II-B covers construction of any year. The two ACS periods share 2020 and 2021. Avoid interpreting descriptive changes as independent estimates.
- Single-family detached and attached and smaller multifamily (2–4 units) pool owned and rented homes. Mid-size (5–49 units), larger (50+ units) and all housing types separate owning and renting. The 28 published rows use 0–1, 2, 3 and 4–5 bedrooms where applicable. The all-types rows overlap the structure rows.
- Tables 1–3 show household size (HS) and eight age cohorts, school-age children (SAC, 5–17) and public school children (PSC, 5–17 with SCH = 2). The elementary, junior high school and high school columns use ages 5–10, 11–13 and 14–17 as inferred from the workbooks. Treat them as age proxies.
- Tables 4–6 report weighted households, standard error, 90% confidence bounds and error margin as percentage (EMP) for HS, SAC and PSC. The applications also show the unweighted sample. No sample yields a blank value. For zero outcomes the statistical fields are unavailable. EMP above 50% is a caution from the report. A sample below 30 is an additional project flag.

## Reconstruction of the calculation

Join the state and period housing and person records by SERIALNO. Use occupied units with TYPEHUGQ 1, NP and WGTP positive, BLD 2–9, TEN 1–3 and up to five bedrooms. TEN 4 is excluded from these estimates to align with the reference files, although the general glossary includes no-cash-rent households under renters. Each result is the sum of PWGTP for the relevant people divided by the sum of WGTP for all households in that row. Homes with no children remain in the denominator.

Use VALP for owners and 110 × GRNTP for renters. For each year, state and profile use household-weighted medians for newer units and weighted thirds for all units. Average adjacent values if cumulative weight exactly equals the target. Median ties enter Below Median. Ties at the tercile boundaries enter the second or third band. Adjusting within a year multiplies all values by the same factor and leaves ranks intact.

The dollar labels show a pooled median or the 33rd and 67th percentiles rounded to $1,000 after multiplying by ADJHSG / 1,000,000. They are summaries expressed in survey-end dollars. The annual splits determine membership. Several historical files appear to display nominal newer-unit medians. Following the report, the new views show adjusted medians. A price band does not establish affordability or subsidy status.

For a total T the replicate SE equals the square root of the sum of 80 squared differences from T divided by 20. With m = P/H the ratio error is sqrt(SE(P)^2 + m^2 × SE(H)^2) / H. This approximation omits covariance and holds category boundaries fixed. It is inferred from the statistical tables. The 90% interval is the estimate plus or minus 1.645 SE, retaining negative lower limits. EMP equals 1.645 SE divided by m. A mixed development has no combined interval here.

## Reference comparison and scope

Published HS, SAC and PSC come from the original table positions, including possible displaced rows. The app shows them alongside raw-data reconstructions. Texas provides text matrices. Washington’s folder includes two newer-unit files, so an all-unit reference is unavailable. Missing values remain missing. Neither the statewide averages nor the occupancy scenarios predict a specific site's enrollment change.

The previous exploratory model remains accessible via expanded.html. Its household-only estimator, observed grade groups, pricing, broader universe and sample suppression differ. Files such as common.js, old year-prefixed chunks, manifest.json and the earlier Python scripts and compressed CSV releases belong to that model. The active views use profiles.js and residential.js.

## Source and reproduction

[Census files for 2017–2021](https://www2.census.gov/programs-surveys/acs/data/pums/2021/5-Year/) · [Census files for 2020–2024](https://www2.census.gov/programs-surveys/acs/data/pums/2024/5-Year/) · [Technical documentation](https://www.census.gov/programs-surveys/acs/microdata/documentation.html).

Use Python 3.12 with NumPy, pandas and pyarrow. For example, run the following for New Jersey using a POSIX shell with curl. Output includes the annual boundaries, both pooled label conventions, raw sample size, weighted totals and estimates.

```sh
python -m pip install numpy pandas pyarrow
ACS_YEAR=2021 python download_pums.py nj
ACS_YEAR=2024 python download_pums.py nj
python rebuild.py nj 2021
python rebuild.py nj 2024
```

Each output file has two arrays (II-A, II-B), then 28 groups in publisher order. For each group, rows follow the value-band order. Indices 0–4 are the sample count and weighted totals for homes, persons, SAC and PSC. Indices 5–7 are HS, SAC, PSC. Indices 8–15 are age cohorts, 16–18 SAC by level, 19–21 PSC by level and 22–24 the three standard errors. II-A uses adjusted for its label, II-B uses cuts. The separate original-position reference values do not enter the calculations.
