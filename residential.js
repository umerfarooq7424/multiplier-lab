"use strict";
const $ = (id) => document.getElementById(id),
  mode = document.body.dataset.app;
const { db, groups, structure, bedroom, br, bands, reference, places } =
  release;
const geos = Object.keys(places).sort((a, b) =>
  places[a].localeCompare(places[b]),
);
const states = geos.filter((s) => !["dc", "pr"].includes(s));
const profiles = groups.map((g, j) => structure[g] + ", " + br[bedroom[j]]);
const labels = [
  "Household Size (HS)",
  "School-Age Children (SAC)",
  "Public School Children (PSC)",
  "Age 0–4",
  "Age 5–17",
  "Age 18–34",
  "Age 35–44",
  "Age 45–54",
  "Age 55–64",
  "Age 65–74",
  "Age 75+",
  "SAC · Elementary (K–5)",
  "SAC · Junior High School (6–8)",
  "SAC · High School (9–12)",
  "PSC · Elementary (K–5)",
  "PSC · Junior High School (6–8)",
  "PSC · High School (9–12)",
];
const short = ["HS", "SAC", "PSC"],
  period = ["2017–2021", "2020–2024"],
  cohort = ["Newer Housing Units", "All Housing Units"],
  titles = [
    "Total Persons and Persons by Age",
    "School-Age Children",
    "Public School Children",
    "Total Persons · Statistics",
    "School-Age Children · Statistics",
    "Public School Children · Statistics",
  ];
const route = ["housing-atlas", "housing-atlas-comparison", "multiplier-lab"],
  links = route.map((n) => "https://umerfarooq7424.github.io/" + n + "/"),
  app = ["atlas", "compare", "lab"].indexOf(mode);
const fmt = (x, d = 0) =>
    x == null || !Number.isFinite(x)
      ? "—"
      : x.toLocaleString("en-US", {
          minimumFractionDigits: d,
          maximumFractionDigits: d,
        }),
  n = (x) => fmt(x, 3),
  sig = (x) => (x == null ? "—" : (x > 0 ? "+" : "") + n(x)),
  pct = (x) => (x == null ? "—" : fmt(x * 100, 1) + "%"),
  money = (x) => (x == null ? "—" : "$" + fmt(x));
const esc = (x) =>
  String(x)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const opts = (items, v) =>
  Object.entries(items)
    .map(
      ([k, t]) =>
        `<option value="${esc(k)}" ${String(k) === String(v) ? "selected" : ""}>${esc(t)}</option>`,
    )
    .join("");
const sel = (id, title, items, v, cl = "") =>
  `<label class="${cl}">${title}<select id="${id}">${opts(items, v)}</select></label>`;
const locs = (list) => Object.fromEntries(list.map((s) => [s, places[s]]));
const table = (head, rows) =>
  `<div class="scroll"><table><thead><tr>${head.map((t) => "<th>" + t + "</th>").join("")}</tr></thead><tbody>${rows.join("")}</tbody></table></div>`;
const tr = (cells, cl = "") =>
  `<tr class="${cl}">${cells.map((x) => "<td>" + x + "</td>").join("")}</tr>`;
function csv(name, rows) {
  let a = document.createElement("a");
  a.download = name + ".csv";
  a.href = URL.createObjectURL(
    new Blob(
      [
        "\ufeff" +
          rows
            .map((row) =>
              row
                .map((v) => '"' + String(v ?? "").replaceAll('"', '""') + '"')
                .join(","),
            )
            .join("\r\n"),
      ],
      { type: "text/csv;charset=utf-8" },
    ),
  );
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
const prm = new URLSearchParams(location.hash.slice(1)),
  safe = (name, max, d) => {
    const v = Number(prm.get(name));
    return prm.has(name) && Number.isInteger(v) && v >= 0 && v <= max ? v : d;
  };
let y = prm.get("year") === "2021" ? 0 : 1,
  k = safe("cohort", 1, 0),
  j = safe("group", 27, 1),
  b = safe("value", k + 2, 0),
  metric = safe("metric", 16, 0),
  scale = prm.get("scale") === "100" ? 100 : 1;
let chosen = [
  ...new Set(
    (prm.get("states") || "").split(",").filter((s) => geos.includes(s)),
  ),
];
if (chosen.length < 2) chosen = ["nj", "ny", "pa"];
let st =
    app === 1
      ? chosen.includes(prm.get("ref"))
        ? prm.get("ref")
        : chosen[0]
      : geos.includes(prm.get("state"))
        ? prm.get("state")
        : "nj",
  list = false,
  showMOE = prm.get("moe") === "1",
  detail = 0;
const get = (s, Y = y, K = k, J = j, B = b) => db[s][Y][K][J][1][B];
const price = (s, Y = y, K = k, J = j) =>
  db[s][Y][K][J][0].map(money).join(" / ");
const priceName = (K) =>
  K ? "33rd / 67th percentiles" : "Median housing value";
const m = (r, i = metric) => r[5 + i],
  se = (r, i = metric) => (i < 3 ? r[22 + i] : null),
  moe = (r, i = metric) => (se(r, i) == null ? null : 1.645 * se(r, i)),
  emp = (r, i = metric) =>
    moe(r, i) == null || !m(r, i) ? null : moe(r, i) / m(r, i);
function flag(r, i = metric) {
  if (!r[0]) return "No sample";
  let a = [];
  if (r[0] < 30) a.push("n < 30");
  if (emp(r, i) > 0.5) a.push("EMP > 50%");
  if (m(r, i) === 0) a.push("Zero estimate");
  return a.join(" · ") || (i > 2 ? "Detail" : "Available");
}
const badge = (r, i = metric) =>
  `<span class="${["Available", "Detail"].includes(flag(r, i)) ? "ok" : "flag"}">${flag(r, i)}</span>`;
const ci = (r, i, sign) =>
  moe(r, i) == null ? null : m(r, i) + sign * moe(r, i);
const codes = (K, I) => "II-" + (K ? "B" : "A") + "-" + (I + 1);
const stats = (r, i) => [
  m(r, i),
  r[1] || null,
  se(r, i),
  ci(r, i, -1),
  ci(r, i, 1),
  emp(r, i),
];
const statCells = (r, i) =>
  stats(r, i).map((v, h) => (h === 1 ? fmt(v) : h === 5 ? pct(v) : n(v)));
const notes =
  '<p class="note">Estimates are per occupied unit. School levels use ages 5–10, 11–13 and 14–17 as proxies. PSC is included in SAC. A dash means unavailable, and zero is an observed estimate. Check small samples and error margins above 50%.</p>';
const brand = `<span class="brand"><svg width="32" height="32" viewBox="0 0 36 36" aria-hidden="true"><path fill="#00736c" d="M1 7L12 2V30L1 35Z"/><path fill="#38b6a0" d="M14 2L24 7V35L14 30Z"/><path fill="#144156" d="M26 7L36 2V30L26 35Z"/></svg>Housing Atlas</span>`;
$("mast").innerHTML =
  `<div class="wrap">${brand}<nav>${["State map", "State comparison", "Multiplier Lab"].map((name, h) => `<a href="${links[h]}" ${app === h ? 'aria-current="page"' : ""}>${name}</a>`).join("")}<button class="plain" id="method">Methodology</button></nav></div>`;
const credit = `Based on Alexandru Voicu and David Listokin, <em>Who Lives in America’s Housing? Fifty State Demographic Multipliers</em> (April 2025), Center for Urban Policy Research, Edward J. Bloustein School of Planning and Public Policy, Rutgers, The State University of New Jersey. Database development by Umer Farooq. Independent calculations using the U.S. Census Bureau’s ACS and Puerto Rico Community Survey PUMS.`;
$("footer").innerHTML =
  `<p>${credit}</p><a href="https://rutgers.app.box.com/v/dmtables-50states?page=1">Rutgers reference tables</a> · <a href="https://www.census.gov/programs-surveys/acs/microdata/documentation.html">Census documentation</a> · <a href="https://github.com/umerfarooq7424/${route[app]}">Code and data</a> · <a href="expanded.html">Earlier exploratory model</a> (different weights and profiles)`;
$("method").onclick = () => {
  $("dialog").innerHTML =
    `<div class="row"><h2>How the tables work</h2><button onclick="$('dialog').close()">Close</button></div>
<h3>Choose a housing category</h3><p>Table I-3 defines nine structure and tenure groups. The state tables give 28 bedroom combinations, including a 4–5 BR rental row in All Housing Types. Own/Rent pools both tenures. All Housing Types overlaps the specific structures.</p>
<h3>Survey periods and housing age</h3><p>Series II-A covers homes built from 2000 through the survey end year. Series II-B covers all construction years, including newer units. The 2017–2021 and 2020–2024 five-year samples overlap in 2020 and 2021. Use changes descriptively.</p>
<h3>Household Size, SAC and PSC</h3><p>Each numerator sums person weights (PWGTP). The denominator sums occupied housing weights (WGTP), including households without children. The reference reconstruction covers BLD 2–9, 0–5 bedrooms and owners or cash renters. The report’s general renter definition includes no-cash-rent households, but excluding TEN 4 reproduces the tabulations more closely. SAC counts everyone aged 5–17. PSC counts those attending public school (SCH 2).</p>${notes}
<h3>Value classification</h3><p>Use reported owner value or 110 times monthly gross rent. Within each survey year, state and profile, split newer units at the weighted median (ties below) or all units at weighted thirds (ties enter the next band). The labels show pooled values in survey-end dollars using ADJHSG, rounded to $1,000. The reference tables use 33rd and 67th percentiles as all-unit labels. Some historical newer-unit labels differ because Box shows nominal medians. Labels do not determine annual membership or affordability.</p>
<h3>Precision and reference check</h3><p>For HS, SAC and PSC, calculate replicate errors separately for people and households using 80 weights. Combine in quadrature for the ratio, omitting covariance as inferred from the tables. The 90% interval uses ±1.645 SE. Error Margin as Percentage (EMP) divides that margin by the estimate. Zero estimates have undefined EMP. Subgroup errors are outside the 12 tables.</p><p>These are independent reconstructions. Reference figures in the check below are read from the original 2017–2021 positions. Missing rows and shifts in some source sheets can produce differences. The 2020–2024 estimates extend the method and have no equivalent Rutgers release in this comparison.</p><p>${credit}</p>`;
  $("dialog").showModal();
};
const yrs = () => sel("period", "Survey period", period, y);
const cohs = () => ["Newer · 2000–" + (y ? 2024 : 2021), "All · any year"];
const bedrooms = (idx) =>
  Object.fromEntries(
    groups.flatMap((v, a) => (v === groups[idx] ? [[a, br[bedroom[a]]]] : [])),
  );
function profileFields(K, J, B, p = "") {
  return (
    sel(p + "cohort", "Housing age", cohs(), K) +
    sel(p + "type", "Structure type and tenure", structure, groups[J], "wide") +
    sel(p + "bed", "Bedrooms", bedrooms(J), J) +
    sel(p + "band", "Housing value", bands[K], B)
  );
}
function newProfile(id, v, K, J, B) {
  if (id === "cohort") {
    K = +v;
    B = 0;
  }
  if (id === "type") {
    const prev = bedroom[J];
    J = groups.findIndex((g, a) => g === +v && bedroom[a] === prev);
    if (J < 0) J = groups.indexOf(+v);
  }
  if (id === "bed") J = +v;
  if (id === "band") B = +v;
  return [K, J, B];
}
function bindProfile(p, fun) {
  for (const id of ["cohort", "type", "bed", "band"])
    $(p + id).onchange = (e) => fun(id, e.target.value);
}
function filters() {
  $("filters").innerHTML =
    `<div class="grid">${yrs()}${profileFields(k, j, b)}</div><div class="footline">${sel("metric", "Indicator", labels, metric)}${app === 0 ? sel("state", "State or territory", locs(geos), st) : sel("scale", "Units", ["Per occupied unit", "Per 100 occupied units"], scale === 100 ? 1 : 0)}<button id="reset">Reset filters</button><small>${codes(k, metric === 0 || (metric >= 3 && metric < 11) ? 0 : metric === 1 || (metric < 14 && metric >= 11) ? 1 : 2)} · ${cohort[k]}</small></div>`;
  $("period").onchange = (e) => {
    y = +e.target.value;
    filters();
    render();
  };
  bindProfile("", (id, v) => {
    [k, j, b] = newProfile(id, v, k, j, b);
    filters();
    render();
  });
  $("metric").onchange = (e) => {
    metric = +e.target.value;
    filters();
    render();
  };
  if (app === 0) $("state").onchange = (e) => pick(e.target.value);
  else
    $("scale").onchange = (e) => {
      scale = +e.target.value ? 100 : 1;
      render();
    };
  $("reset").onclick = () => {
    j = 1;
    k = b = metric = 0;
    scale = 1;
    filters();
    render();
  };
}
const statsOverview = (r) =>
  table(
    [
      "Measure",
      "Per unit",
      "Households",
      "SE",
      "90% low",
      "90% high",
      "EMP",
      "Precision",
    ],
    short.map((l, i) => tr([l, ...statCells(r, i), badge(r, i)])),
  );
const trend = (s) =>
  table(
    ["Per occupied unit", ...period, "Change"],
    [0, 1, 2].map((i) => {
      let a = m(get(s, 0), i),
        z = m(get(s, 1), i);
      return tr([
        labels[i],
        n(a),
        n(z),
        sig(a == null || z == null ? null : z - a),
      ]);
    }),
  );
const bars = (r, ids) =>
  ids
    .map(
      (i) =>
        `<div class="bar"><span>${labels[i]}</span><span class="track"><i style="width:${(100 * m(r, i)) / Math.max(0.001, ...ids.map((x) => m(r, x)))}%"></i></span><b>${n(m(r, i))}</b></div>`,
    )
    .join("");
function cardGroup(s, Y, K, J, B) {
  return [
    places[s],
    period[Y],
    cohort[K],
    structure[groups[J]],
    br[bedroom[J]],
    bands[K][B],
    ...db[s][Y][K][J][0],
    ...(K ? [] : [null]),
  ];
}
const csvhead = [
  "Geography",
  "Period",
  "Housing age",
  "Structure and tenure",
  "Bedrooms",
  "Value",
  "Median or P33 USD",
  "P67 USD",
  "Sample",
  "Weighted households",
  ...labels,
  ...short.flatMap((l) =>
    ["SE", "90% low", "90% high", "EMP fraction"].map((x) => l + " " + x),
  ),
];
function record(s, Y, K, J, B) {
  const r = get(s, Y, K, J, B);
  return [
    ...cardGroup(s, Y, K, J, B),
    r[0],
    r[1],
    ...r.slice(5, 22),
    ...short.flatMap((_, i) => stats(r, i).slice(2)),
  ];
}
function exportData(areas, full = false) {
  let out = [csvhead];
  for (const s of areas)
    for (let Y of [0, 1])
      for (const K of full ? [0, 1] : [k])
        for (let J of full ? groups.keys() : [j])
          for (let B of full ? bands[K].keys() : [b])
            out.push(record(s, Y, K, J, B));
  csv(full ? "residential-multipliers" : "housing-comparison", out);
}
function showTable(s, K = k, I = detail, Y = y) {
  const el = $("tables");
  const fields = [
    ["HS", ...labels.slice(3, 11)],
    [
      "SAC",
      "Elementary (K–5)",
      "Junior High School (6–8)",
      "High School (9–12)",
    ],
    [
      "PSC",
      "Elementary (K–5)",
      "Junior High School (6–8)",
      "High School (9–12)",
    ],
  ][I] || [short[I - 3], "Households", "SE", "90% low", "90% high", "EMP"];
  let rows = [],
    out = [
      [
        "Geography",
        "Period",
        "Table",
        "Housing category",
        "Value",
        "USD boundaries",
        ...fields,
        "Sample",
      ],
    ];
  for (let J of groups.keys()) {
    rows.push(
      `<tr class="group"><td colspan="${fields.length + 3}">${profiles[J]}</td></tr>`,
    );
    for (let B of bands[K].keys()) {
      const r = get(s, Y, K, J, B),
        raw =
          I === 0
            ? [r[5], ...r.slice(8, 16)]
            : I === 1
              ? [r[6], ...r.slice(16, 19)]
              : I === 2
                ? [r[7], ...r.slice(19, 22)]
                : stats(r, I - 3);
      const c = db[s][Y][K][J][0],
        cut = !B
          ? ""
          : K === 0
            ? money(c[0])
            : B === 1
              ? "Below " + money(c[0])
              : B === 3
                ? "Above " + money(c[1])
                : c.map(money).join(" to ");
      out.push([
        places[s],
        period[Y],
        codes(K, I),
        profiles[J],
        bands[K][B],
        cut,
        ...raw,
        r[0],
      ]);
      rows.push(
        tr(
          [
            bands[K][B],
            cut,
            ...(I < 3 ? raw.map(n) : statCells(r, I - 3)),
            fmt(r[0]),
          ],
          J === j && K === k && B === b ? "focus" : "",
        ),
      );
    }
  }
  el.innerHTML = `<div class="tools">${sel("tableState", "Geography", locs(geos), s)}${sel("tableYear", "Period", period, Y)}${sel("series", "Housing age", cohort, K)}${sel(
    "tableId",
    "Table",
    titles.map((x, l) => codes(K, l) + " · " + x),
    I,
  )}<button id="downloadTable">Export table</button></div><p><b>${places[s]} · ${cohort[K]}</b> · ${K ? "All years" : "Built 2000–" + (Y ? 2024 : 2021)} · ${period[Y]}</p>${table(["Housing value", "Value in USD", ...fields, "Sample"], rows)}<p class="note">Sample counts unweighted homes. Households are weighted. Price labels summarize five years in ${Y ? 2024 : 2021} dollars. Annual boundaries determine membership. Exported EMP is a fraction.</p>`;
  for (let id of ["tableState", "series", "tableId", "tableYear"])
    $(id).onchange = () =>
      showTable(
        $("tableState").value,
        +$("series").value,
        +$("tableId").value,
        +$("tableYear").value,
      );
  $("downloadTable").onclick = () =>
    csv(s + "-" + period[Y] + "-" + codes(K, I), out);
}
function checkRef(s, K, J, B) {
  const r = get(s, 0, K, J, B),
    a = reference[s]?.[K]?.[J]?.[B];
  $("refcheck").innerHTML =
    `<h2>2017–2021 reference check</h2><p>${places[s]} · ${cohort[K]} · ${profiles[J]} · ${bands[K][B]}</p>` +
    (!a
      ? "<p>Washington’s folder contains two newer-unit files. No all-unit reference was available.</p>"
      : table(
          ["Measure", "Rutgers Box", "Recalculated", "Comparison"],
          short.map((v, i) => {
            const z = m(r, i),
              x = a[i],
              txt =
                x == null && z == null
                  ? "Both blank"
                  : x == null || z == null
                    ? "One blank"
                    : Math.abs(z - x) <=
                        1e-6 * Math.max(1, Math.abs(z), Math.abs(x))
                      ? "Match"
                      : "Different";
            return tr([
              labels[i],
              fmt(x, 6),
              fmt(z, 6),
              `<strong class="${txt === "Match" ? "ok" : "flag"}">${txt}</strong>`,
            ]);
          }),
        )) +
    `<p class="note">The check uses the original positions in tables 1–3, including any displaced values. Texas uses the text matrices. The match tolerance is one part per million or 0.000001, whichever is larger. The current period is an independent update.</p>`;
}
const cta =
  '<button id="copy">Copy link</button><button class="primary" id="export">Export CSV</button>';
function pick(s) {
  st = s;
  $("state").value = st;
  render();
}
const colors = [
  "#e1f3eb",
  "#b5e4d4",
  "#72c9b3",
  "#299b8a",
  "#096e6c",
  "#173e57",
];
function drawAtlas() {
  const r = get(st),
    data = geos.filter((s) => get(s)[0]).sort((a, z) => m(get(z)) - m(get(a)));
  const values = data.filter((s) => s !== "pr").map((s) => m(get(s))),
    lo = Math.min(...values),
    hi = Math.max(...values);
  const color = (s) =>
    !get(s)[0]
      ? -1
      : Math.min(5, Math.floor(((m(get(s)) - lo) * 6) / (hi - lo || 1)));
  const keys = Object.keys(paths)
    .filter((s) => s !== st)
    .concat(paths[st] ? [st] : []);
  const map = `<div id="map"><svg viewBox="-62 0 1030 620" aria-label="State map. Choose a state from the selector or ranked table.">${keys.map((s) => `<path aria-label="${places[s]} ${n(m(get(s)))}" data-state="${s}" d="${paths[s][0]}" class="${st === s ? "marked" : ""}" fill="${colors[color(s)] || "#dce1e2"}"/>`).join("")}${keys
    .filter((s) => !"dc md de ri ma vt nh ct nj".split(" ").includes(s))
    .map(
      (s) =>
        `<text x="${paths[s][1]}" y="${paths[s][2] + 4}" text-anchor="middle" fill="${color(s) > 3 ? "white" : "#143349"}">${s.toUpperCase()}</text>`,
    )
    .join("")}</svg></div>
 <div class="row"><span class="key">${values.length ? n(lo) : "—"} ${colors.map((c) => '<i style="background:' + c + '"></i>').join("")} ${values.length ? n(hi) : "—"}</span><button class="plain" id="pr">Puerto Rico · ${n(m(get("pr")))}</button></div>
 <small>Equal intervals for each selection. Gray indicates no sample. Select a state for its profile.</small>`;
  const rank = table(
    ["Geography", "Per unit", "90% MOE", "Sample", "Precision"],
    [...data, ...geos.filter((s) => !get(s)[0])].map((s) =>
      tr(
        [
          `<button class="plain" data-state="${s}">${places[s]}</button>`,
          n(m(get(s))),
          n(moe(get(s))),
          fmt(get(s)[0]),
          badge(get(s)),
        ],
        st === s ? "focus" : "",
      ),
    ),
  );
  $("output").innerHTML =
    `<div class="two"><section><div class="row"><h2>${labels[metric]}</h2><button id="rank">${list ? "Show map" : "Rankings"}</button></div><p>Per occupied unit · ${period[y]}</p>${list ? rank : map}</section>
 <section><div class="row"><h2>${places[st]}</h2>${badge(r)}</div><p>${profiles[j]} · ${bands[k][b]}</p><div class="metric">${n(m(r))}</div><small>${labels[metric]} per occupied unit</small><p>${moe(r) == null ? "" : "90% margin of error ±" + n(moe(r))}</p>
 ${table(
   ["Measure", "Per unit"],
   [0, 1, 2].map((i) => tr([labels[i], n(m(r, i))])),
 )}<p>Sampled homes <b>${fmt(r[0])}</b> · Weighted households <b>${fmt(r[1])}</b></p><small>${priceName(k)} in ${y ? 2024 : 2021} dollars · ${price(st)}</small><p class="note">Annual values determine each household’s band.</p></section></div>
 <section><h2>${places[st]} · Statistics</h2>${statsOverview(r)}${notes}</section>
 <div class="two equal"><section><h2>Total persons by age</h2>${bars(r, [3, 4, 5, 6, 7, 8, 9, 10])}</section><section><h2>Children by school level</h2>${bars(r, [11, 14, 12, 15, 13, 16])}<small>School levels use age proxies.</small></section></div>
 <section><h2>Survey periods · ${places[st]}</h2>${trend(st)}<p class="note">Both samples include 2020 and 2021. The differences are descriptive.</p></section>`;
  $("rank").onclick = () => {
    list = !list;
    drawAtlas();
  };
  if ($("pr")) $("pr").onclick = () => pick("pr");
  document.querySelectorAll("[data-state]").forEach((el) => {
    const s = el.dataset.state;
    el.onclick = () => {
      $("tip").hidden = true;
      pick(s);
    };
    el.onpointermove = (e) => {
      let tip = $("tip");
      tip.hidden = false;
      tip.textContent = places[s] + " · " + n(m(get(s))) + " · " + flag(get(s));
      tip.style.left =
        Math.min(innerWidth - tip.offsetWidth - 10, e.clientX + 8) + "px";
      tip.style.top = Math.max(0, e.clientY - 50) + "px";
    };
    el.onpointerleave = () => ($("tip").hidden = true);
  });
}
function drawCompare() {
  const avail = geos.filter((s) => !chosen.includes(s)),
    r = get(st),
    v = (s, i = metric, Y = y) => {
      const a = m(get(s, Y), i);
      return a === null ? null : a * scale;
    },
    delta = (a, z) => (a === null || z === null ? null : a - z);
  $("picker").innerHTML =
    `<div class="row"><div class="tools">${sel("add", "Add a state", { "": "Choose a location", ...locs(avail) }, "")}${sel("ref", "Reference state", locs(chosen), st)}</div><div class="tools"><button id="all">All 50 states</button><button id="full">Include DC &amp; PR</button><button id="restore">Reset states</button></div></div><div class="chips">${chosen.map((s) => `<button data-del="${s}" class="${st === s ? "active" : ""}" ${chosen.length < 3 ? "disabled" : ""} aria-label="Remove ${places[s]}">${places[s]} ${chosen.length > 2 ? "×" : ""}</button>`).join("")}</div><small>${chosen.length} selected. Add another geography before removing one of the final two.</small>`;
  function use(a) {
    chosen = a;
    if (!a.includes(st)) st = a[0];
    render();
  }
  $("all").onclick = () => use([...states]);
  $("full").onclick = () => use([...geos]);
  $("restore").onclick = () => {
    st = "nj";
    use(["nj", "ny", "pa"]);
  };
  $("add").onchange = (e) => {
    if (e.target.value) use([...chosen, e.target.value]);
  };
  $("ref").onchange = (e) => {
    st = e.target.value;
    render();
  };
  document
    .querySelectorAll("[data-del]")
    .forEach(
      (el) =>
        (el.onclick = () => use(chosen.filter((s) => s !== el.dataset.del))),
    );
  const max = Math.max(0.000001, ...chosen.map((s) => v(s))),
    units = scale === 1 ? "Per occupied unit" : "Per 100 occupied units";
  const ranked = [...chosen].sort((a, b) => (v(b) ?? -1) - (v(a) ?? -1));
  $("output").innerHTML =
    `<section><h2>${labels[metric]} · ${period[y]}</h2><p>${units}. Differences use ${places[st]} as the reference. Only HS, SAC and PSC have published uncertainty measures.</p>${table(
      [
        "Geography",
        "Estimate",
        "Compared with " + st.toUpperCase(),
        "90% MOE",
        "EMP",
        "Sample",
        "Precision",
        priceName(k),
      ],
      ranked.map((s) => {
        const a = get(s);
        return tr(
          [
            places[s],
            `<div style="display:flex;align-items:center;gap:12px;justify-content:end"><span class="track" style="width:100px"><i style="width:${(100 * v(s)) / max}%"></i></span>${n(v(s))}</div>`,
            s === st ? "Reference" : sig(delta(v(s), v(st))),
            moe(a) == null ? "—" : "±" + n(moe(a) * scale),
            pct(emp(a)),
            fmt(a[0]),
            badge(a),
            price(s),
          ],
          s === st ? "focus" : "",
        );
      }),
    )}</section>
 <section><div class="row"><h2>Side by side</h2><button id="precision" aria-pressed="${showMOE}">90% margins ${showMOE ? "on" : "off"}</button></div>${table([units, ...chosen.map((s) => places[s])], [...labels.map((l, i) => tr([l, ...chosen.map((s) => n(v(s, i)) + (showMOE && moe(get(s), i) != null ? " ± " + n(moe(get(s), i) * scale) : ""))])), tr(["Sampled homes", ...chosen.map((s) => fmt(get(s)[0]))]), tr(["Weighted households", ...chosen.map((s) => fmt(get(s)[1]))])])}${notes}</section>
 <section><h2>Survey periods · ${labels[metric]}</h2><p>${units}. The periods overlap in 2020 and 2021.</p>${table(
   ["Geography", ...period, "Change"],
   chosen.map((s) =>
     tr([
       places[s],
       n(v(s, metric, 0)),
       n(v(s, metric, 1)),
       sig(delta(v(s, metric, 1), v(s, metric, 0))),
     ]),
   ),
 )}</section>`;
  $("precision").onclick = () => {
    showMOE = !showMOE;
    render();
  };
}
function render() {
  if (app === 0) drawAtlas();
  else drawCompare();
  const hash = new URLSearchParams({
    year: y ? 2024 : 2021,
    cohort: k,
    group: j,
    value: b,
    metric,
    ...(app === 0
      ? { state: st }
      : { states: chosen.join(","), ref: st, scale, moe: +showMOE }),
  });
  history.replaceState(null, "", "#" + hash);
  checkRef(st, k, j, b);
  showTable(st);
}
let mix = [],
  baseline = null,
  rate = 95,
  selected = 0;
function example() {
  st = "nj";
  y = 1;
  rate = 95;
  baseline = null;
  selected = 0;
  mix = [
    [150, 1, 12, 0],
    [100, 1, 17, 0],
  ];
  labControls();
}
function labControls() {
  $("filters").innerHTML =
    `<div class="row"><div class="tools">${yrs()}${sel("state", "State or territory", locs(geos), st)}<label>Expected occupancy <span id="percentage">${rate}%</span><input type="range" aria-label="Expected occupancy" id="rate" min="0" max="100" value="${rate}"></label></div><button id="example">Reset example</button></div>
 <div class="footline"><b>Housing plan</b><small>Enter distinct sets of planned units. Each row uses one profile.</small></div><div id="scenario">${mix.map(([u, K, J, B], i) => `<div class="grid"><label>Units · ${i + 1}<input type="number" id="u${i}" min="0" step="1" max="10000000" value="${u}"></label><span>${sel("p" + i + "cohort", "Housing age", cohs(), K)}</span>${sel("p" + i + "type", "Structure type and tenure", structure, groups[J], "wide")}${sel("p" + i + "bed", "Bedrooms", bedrooms(J), J)}${sel("p" + i + "band", "Housing value", bands[K], B)}<button aria-label="Remove row ${i + 1}" id="del${i}" ${mix.length === 1 ? "disabled" : ""}>×</button></div>`).join("")}</div><div class="footline"><button id="addRow" ${mix.length >= 12 ? "disabled" : ""}>+ Add housing profile</button><button id="pin">Set as baseline</button><button id="clear" ${!baseline ? "disabled" : ""}>Clear baseline</button></div>`;
  $("period").onchange = (e) => {
    y = +e.target.value;
    labControls();
  };
  $("state").onchange = (e) => {
    st = e.target.value;
    calc();
  };
  $("rate").oninput = (e) => {
    rate = +e.target.value;
    $("percentage").textContent = rate + "%";
    calc();
  };
  $("example").onclick = example;
  $("addRow").onclick = () => {
    mix.push([50, 0, 1, 0]);
    selected = mix.length - 1;
    labControls();
  };
  $("clear").onclick = () => {
    baseline = null;
    labControls();
  };
  mix.forEach((a, i) => {
    bindProfile("p" + i, (id, v) => {
      mix[i] = [a[0], ...newProfile(id, v, ...a.slice(1))];
      selected = i;
      labControls();
    });
    $("u" + i).oninput = (e) => {
      a[0] = e.target.valueAsNumber;
      calc();
    };
    $("del" + i).onclick = () => {
      mix.splice(i, 1);
      selected = 0;
      labControls();
    };
  });
  calc();
}
function calc() {
  const sample = mix.map(([u, K, J, B]) => get(st, y, K, J, B)),
    invalid = mix.some(([u]) => !Number.isInteger(u) || u < 0 || u > 1e7);
  const missing = mix.some(([u], i) => u > 0 && !sample[i][0]),
    good = !invalid && !missing && mix.some(([u]) => u > 0);
  const total = mix.reduce((a, row) => a + (row[0] * rate) / 100, 0),
    est = labels.map((_, l) =>
      good
        ? mix.reduce(
            (a, [u], i) => a + (u ? ((u * rate) / 100) * m(sample[i], l) : 0),
            0,
          )
        : null,
    );
  let rows = mix.map(([u, K, J, B], i) =>
    tr(
      [
        `<button class="plain" data-focus="${i}">Row ${i + 1}</button>`,
        cohort[K],
        profiles[J],
        bands[K][B],
        price(st, y, K, J),
        ...short.map((_, l) => n(m(sample[i], l))),
        fmt(sample[i][0]),
        ...short.map((_, l) => pct(emp(sample[i], l))),
      ],
      i === selected ? "focus" : "",
    ),
  );
  const caution = sample.some(
    (r, i) => mix[i][0] > 0 && short.some((_, l) => flag(r, l) !== "Available"),
  );
  $("output").innerHTML =
    `<section><div class="row"><h2>Estimated demand · ${places[st]}</h2><small>${period[y]} · ${fmt(total, 1)} occupied units</small></div>
 ${!good ? '<p class="warn">' + (missing ? "The selected profile has no sampled homes. Change that row to calculate a complete scenario." : "Enter whole unit counts from 0 to 10,000,000 with at least one positive row.") + "</p>" : ""}
 <div class="kpis">${["Total Persons", "School-Age Children", "Public School Children"].map((name, l) => `<div>${name}<div class="metric">${fmt(est[l])}</div>${baseline && good ? "<small>" + fmt(est[l] - baseline.v[l]) + " change from baseline</small>" : ""}</div>`).join("")}</div>
 ${baseline ? "<details><summary>Baseline · " + baseline.name + "</summary><p>" + baseline.desc + "</p></details>" : ""}
 ${caution ? '<p class="warn">Review the sample and EMP below. At least one input has fewer than 30 observations, a zero estimate or an EMP above 50%.</p>' : ""}
 <small>Units × expected occupancy × multiplier, summed before rounding. These are expected occupants, including existing residents who may move locally. School levels round independently.</small></section>
 <div class="two equal"><section><h2>Persons by age</h2>${[3, 4, 5, 6, 7, 8, 9, 10].map((l) => `<div class="bar"><span>${labels[l]}</span><span class="track"><i style="width:${(100 * est[l]) / Math.max(1, est[0])}%"></i></span><b>${fmt(est[l])}</b></div>`).join("")}</section><section><h2>Children by school level</h2>${table(
   ["Level", "SAC", "PSC"],
   ["Elementary (K–5)", "Junior High School (6–8)", "High School (9–12)"].map(
     (v, i) => tr([v, fmt(est[11 + i]), fmt(est[14 + i])]),
   ),
 )}${notes}</section></div>
 <section><h2>Multipliers per occupied unit</h2><p>Choose a row for its confidence intervals and reference check.</p>${table(["Plan", "Housing age", "Profile", "Value", "Displayed USD", ...short, "Sample", "HS EMP", "SAC EMP", "PSC EMP"], rows)}<h3 style="margin-top:20px">Row ${selected + 1} · Statistics</h3>${statsOverview(sample[selected])}<p class="note">Intervals describe profile multipliers. A combined forecast interval would require covariance information.</p></section>`;
  document.querySelectorAll("[data-focus]").forEach(
    (el) =>
      (el.onclick = () => {
        selected = +el.dataset.focus;
        calc();
      }),
  );
  $("pin").disabled = $("export").disabled = !good;
  $("pin").onclick = () => {
    baseline = {
      v: est,
      name: places[st] + " · " + period[y] + " · " + rate + "%",
      desc: mix
        .map(
          ([u, K, J, B]) =>
            fmt(u) +
            " × " +
            cohort[K] +
            " · " +
            profiles[J] +
            " · " +
            bands[K][B],
        )
        .join("<br>"),
    };
    labControls();
  };
  $("export").onclick = () =>
    csv("development-scenario", [
      [
        "Planned units",
        "Occupancy",
        ...csvhead,
        ...labels.map((v) => "Projected " + v),
      ],
      ...mix.map(([u, K, J, B], i) => [
        u,
        rate / 100,
        ...record(st, y, K, J, B),
        ...labels.map((l, h) => ((u * rate) / 100) * m(sample[i], h)),
      ]),
      [],
      ["Scenario", ...labels],
      ["Current", ...est],
      ...(baseline ? [[baseline.name, ...baseline.v]] : []),
    ]);
  const [, K, J, B] = mix[selected];
  checkRef(st, K, J, B);
  showTable(st, K);
}
$("headline").innerHTML =
  `<div><div class="eyebrow">Residential demographic multipliers · ACS / PRCS</div><h1>${["Who lives in U.S. housing?", "Compare states", "Development scenarios"][app]}</h1><p>${["Explore household size, age cohorts and school children by housing type.", "Compare a common housing profile across states and survey periods.", "Estimate the residents and school children associated with a proposed housing plan."][app]}</p></div><div class="tools">${app === 2 ? '<button onclick="print()">Print</button><button class="primary" id="export">Export scenario</button>' : cta}</div>`;
$("downloads").innerHTML =
  '<summary>Data downloads</summary><p>Download all 12 tables in one file for both periods. Includes 50 states, the District of Columbia and Puerto Rico. Margins are stored as fractions.</p><div class="tools"><button id="one">Current geography · CSV</button><button id="every">Full database · CSV</button></div>';
$("every").onclick = () => exportData(geos, true);
$("one").onclick = () => exportData([st], true);
if (app === 2) {
  example();
} else {
  $("picker").hidden = app !== 1;
  filters();
  render();
  $("export").onclick = () => exportData(app === 1 ? chosen : geos);
  $("copy").onclick = async () => {
    try {
      await navigator.clipboard.writeText(location.href);
      $("copy").textContent = "Copied";
      setTimeout(() => ($("copy").textContent = "Copy link"), 1800);
    } catch {
      prompt("Copy this address", location.href);
    }
  };
}
