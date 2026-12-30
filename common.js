const $ = (id) => document.getElementById(id),
  cache = {},
  pending = {};
const fields = {
  structure: [
    "All structures",
    "Detached house",
    "Attached house",
    "2–4 units",
    "5–49 units",
    "50+ units",
    "Mobile / other",
  ],
  tenure: ["Own & rent", "Owner", "Renter"],
  beds: ["Any size", "Studio / 1 BR", "2 BR", "3 BR", "4+ BR"],
  built: ["All years", "2000 or later"],
  tier: ["All prices", "Lower third", "Middle third", "Upper third"],
};
const labels = [
  "Residents",
  "Children aged 5–17",
  "Public K–12 students",
  "Ages 0–4",
  "Ages 5–17",
  "Ages 18–34",
  "Ages 35–44",
  "Ages 45–54",
  "Ages 55–64",
  "Ages 65–74",
  "Ages 75+",
  "Enrolled K–5",
  "Enrolled 6–8",
  "Enrolled 9–12",
  "Public K–5",
  "Public 6–8",
  "Public 9–12",
];
const num = (x, d = 0) =>
  x == null
    ? "—"
    : x.toLocaleString("en-US", {
        minimumFractionDigits: d,
        maximumFractionDigits: d,
      });
const moe = (r, i) =>
  r?.[19 + i] == null || r[2 + i] === 0 ? null : r[19 + i] * 1.645;
const statusOf = (r, i) =>
  !r
    ? "Insufficient sample"
    : moe(r, i) == null
      ? "Uncertain"
      : r[0] < 100 || moe(r, i) > r[2 + i] * 0.5
        ? "Use caution"
        : "Available";
function options(list, selected) {
  return Object.entries(list)
    .map(
      ([k, v]) =>
        `<option value="${k}" ${k == selected ? "selected" : ""}>${v}</option>`,
    )
    .join("");
}
const states = Object.fromEntries(
  Object.entries(names).sort((a, b) => a[1].localeCompare(b[1])),
);
function load(key) {
  if (cache[key]) return Promise.resolve(cache[key]);
  if (!pending[key])
    pending[key] = new Promise((resolve, reject) => {
      let s = document.createElement("script");
      s.src = key + ".js";
      s.onload = () => resolve(cache[key]);
      s.onerror = () => {
        delete pending[key];
        reject(Error("Unable to load data. Refresh to retry."));
      };
      document.head.append(s);
    });
  return pending[key];
}
function csvDownload(filename, rows) {
  const blob = new Blob(
    [
      rows
        .map((row) =>
          row
            .map((v) => '"' + String(v ?? "").replaceAll('"', '""') + '"')
            .join(","),
        )
        .join("\r\n"),
    ],
    { type: "text/csv;charset=utf-8" },
  );
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
function cuts(c) {
  return c
    ? ["Owner value", "Monthly gross rent"]
        .map(
          (title, j) =>
            title + " • " + c[j].map((n) => "$" + num(n)).join(" / "),
        )
        .join("<br>")
    : "";
}
const method = `<h2>How to read the estimates</h2><p>Each multiplier is an average per occupied home. A value of 0.32 represents about 32 people in that category per 100 occupied homes. People in group quarters and vacant homes are excluded.</p>
<h3>Source and scope</h3><p>Independent calculations from the Census Bureau’s <a href="https://www.census.gov/programs-surveys/acs/microdata/access.html" target="_blank" rel="noopener">ACS and Puerto Rico Community Survey microdata</a>. We link people to homes using SERIALNO within each geography and period. Every person in an included home contributes to its household count. The two five-year windows share 2020 and 2021. Differences are descriptive and do not establish trends or statistical significance.</p>
<h3>Children and enrollment</h3><p>School-age children are all residents ages 5–17. Enrolled counts use reported K–12 grades for ages 5–17. Public students are the subset reporting public school. Children outside K–12 or without reported grades can make the grade totals smaller than the age count.</p>
<h3>Housing and price</h3><p>Newer homes were built from 2000 through the end of each survey window. Renters include no-cash-rent homes in all prices. Price tiers use statewide household-weighted thirds of property value for owners and monthly gross rent for renters, adjusted to the period’s final-year dollars. Nonpaying renters are excluded from tiers. Ties stay in the lower tier. Mixed tenure combines corresponding tiers.</p>
<h3>Reliability</h3><p>We divide the household-weighted sum of each count by the sum of household weights (WGTP). We repeat this ratio with 80 replicate weights. The 90% margin of error is 1.645 × √(4/80 × sum of squared replicate deviations), conditional on fixed price cutoffs. A missing margin means the outcome was zero or a replicate was undefined.</p>
<p>We withhold groups with fewer than 30 sampled homes. Use caution with fewer than 100 or a margin above half the estimate. These are project rules. Statewide averages may poorly describe individual developments. The results are independent estimates, not official Census tabulations or a verified replication of prior published multipliers.</p>
<a href="manifest.json" download>Download source checksums and coverage (JSON)</a>`;
function showDialog(content) {
  $("dialog").innerHTML =
    '<button class="close" aria-label="Close" onclick="this.parentNode.close()">×</button>' +
    content;
  $("dialog").showModal();
  $("dialog").scrollTop = 0;
}
function fail(e) {
  $("error").textContent = e.message;
  $("export").disabled = true;
}
