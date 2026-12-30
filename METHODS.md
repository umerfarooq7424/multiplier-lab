# Residential demographic multipliers

The unit is an occupied housing unit. The estimand is the average count of a given outcome among occupied homes with a specified profile. A development with 200 planned homes, 95% expected occupancy and 0.30 public K–12 pupils per occupied home implies 57 pupils. Do not sum residents, children and pupils. These populations overlap.

## Universe and sources

The [Census PUMS downloads](https://www.census.gov/programs-surveys/acs/microdata/access.html) include [2017–21](https://www2.census.gov/programs-surveys/acs/data/pums/2021/5-Year/) and [2020–24](https://www2.census.gov/programs-surveys/acs/data/pums/2024/5-Year/) five-year files. Puerto Rico uses PRCS. The source manifest records the SHA-256 hashes of 208 zip files, state-specific cut points and coverage. Each period includes all 50 states, DC and PR. The earlier period includes 6,119,665 sample households and 31,346 released profiles. The later period includes 6,361,303 and 32,210 respectively. These are overlapping samples. Never concatenate periods to estimate a single population.

This is an independent implementation inspired by [the original dashboard](https://github.com/umerfarooq7424/Job-Sample-Code), whose README credits Alexandru Voicu for the earlier multipliers. No earlier multiplier files or source code were copied. The original estimation code and data tables were unavailable for comparison. Both periods here follow the same new specification. Do not attribute these estimates to the original researcher or the Census Bureau.

## Definitions and export dictionary

Filter housing records to TYPEHUGQ = 1, NP > 0 and WGTP > 0. Within each state and window join person records by SERIALNO. Verify household key uniqueness and age totals against NP. Zero-child households stay in the denominator.

The CSV dimensions after end_year and state also form the five-character key in browser datasets. Zero in any position removes that restriction. Profiles overlap, so do not sum rows. The direct all-housing key is 00000.

| Field | Nonzero codes |
|---|---|
| structure | 1 detached (BLD 2), 2 attached (3), 3 two to four units (4–5), 4 five to 49 units (6–8), 5 fifty or more (9), 6 mobile or other (1,10) |
| tenure | 1 owner (TEN 1–2), 2 renter including no cash rent (3–4) |
| beds | 1 studio or one bedroom, 2 two, 3 three, 4 four or more (BDSP) |
| built_2000_plus | 1 built from 2000 through the period end (YRBLT) |
| tier | 1 lower, 2 middle, 3 upper third |

For owners, use VALP. For renters, use monthly GRNTP. Multiply by ADJHSG / 1,000,000 and round to whole end-year dollars. Determine thresholds separately within each state, period and tenure using the first values where cumulative WGTP reaches one third and two thirds. Include ties in the lower group. Missing or nonpositive prices contribute to unrestricted estimates only. Use the same cutoffs for newer housing and all construction years. Combined tenure uses corresponding ranks in separate distributions. The tiers describe relative prices, not fixed affordability levels. These choices differ from the median split in the original interface.

Sample and weighted_homes give raw household count and estimated occupied homes. The 17 measures are NP, ages 5–17, public K–12 ages 5–17, eight age bands and two sets of three grade bands. The two 5–17 columns intentionally repeat the school-age total in the age profile. K–5, 6–8 and 9–12 correspond to SCHG 2–7, 8–10 and 11–14 among ages 5–17. Public additionally requires SCH = 2. Children not enrolled in those grades are excluded from grade counts.

## Estimator and uncertainty

For each sampled home i let y_i be its count and w_i its household weight WGTP. Use m = sum(w_i y_i) / sum(w_i). We use household weights even for counts of people because each observation is a home with a roster. This differs from a ratio of separately weighted person and housing totals. Do not interpret these as official population tabulations.

Repeat the ratio with WGTP1 through WGTP80. SE = sqrt((4/80) × sum((m_r − m)^2)). The 90% margin is 1.645 × SE. See [Census technical documentation](https://www.census.gov/programs-surveys/acs/microdata/documentation.html). Price thresholds stay fixed across replicates. The resulting conditional errors omit threshold estimation and model uncertainty. Published cells contain at least 30 sample homes. The interface flags fewer than 100 homes, relative margins above 50%, zero estimates and undefined errors. These are analyst choices. A raw SE of zero on a zero outcome provides no useful upper bound. The interface suppresses its margin. Blank estimates mean absent or suppressed cells.

Compare periods descriptively. They share 2020 and 2021, and the newer construction cohort changes. Project-level estimates use a common occupancy assumption applied to disjoint planned units. No joint prediction interval is implied. Consult local enrollment and housing evidence for actual capacity decisions.
