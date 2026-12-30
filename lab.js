const fieldIds = Object.keys(fields),
  titles = ["Building type", "Tenure", "Bedrooms", "Year built", "Price tier"];
let mix = [],
  base = null,
  data = null,
  scenario,
  token = 0;
$("state").innerHTML = options(states, "nj");
function reset() {
  $("state").value = "nj";
  $("year").value = "2024";
  $("occ").value = 95;
  mix = [
    { units: 150, key: "42200" },
    { units: 100, key: "52100" },
  ];
  base = null;
  renderMix();
  refresh();
}
function add() {
  mix.push({ units: 50, key: "00000" });
  renderMix();
  calculate();
  $("mix").lastElementChild.querySelector("input").focus();
}
function removeRow(j) {
  mix.splice(j, 1);
  renderMix();
  calculate();
}
function renderMix() {
  $("mix").innerHTML = mix
    .map(
      ({ units, key }, j) => `<div class="units">
 <label>Units · ${j + 1}<input data-j="${j}" type="number" min="1" max="1000000" step="1" required value="${units}"></label>
 ${fieldIds.map((f, i) => `<label>${titles[i]}<select data-j="${j}" data-i="${i}">${options(fields[f], key[i])}</select></label>`).join("")}
 ${mix.length > 1 ? `<button style="grid-column:1/-1;justify-self:end" class="text" onclick="removeRow(${j})">Remove row ${j + 1}</button>` : ""}</div>`,
    )
    .join("");
  $("mix")
    .querySelectorAll("input,select")
    .forEach(
      (el) =>
        (el.oninput = () => {
          let { i, j } = el.dataset,
            row = mix[j];
          if (i === undefined) row.units = el.value;
          else
            row.key = row.key.slice(0, +i) + el.value + row.key.slice(+i + 1);
          calculate();
        }),
    );
  $("add").disabled = mix.length >= 12;
}
async function refresh() {
  let seq = ++token;
  data = null;
  $("error").textContent = "";
  $("pin").disabled = $("export").disabled = true;
  $("totals").textContent = "Loading estimates…";
  $("audit").textContent =
    $("grades").textContent =
    $("threshold").textContent =
    $("location").textContent =
      "";
  try {
    const result = await load($("year").value + "-" + $("state").value);
    if (seq !== token) return;
    data = result;
    $("threshold").innerHTML =
      cuts(data.cuts) + "<br>Amounts in " + data.year + " dollars.";
    calculate();
  } catch (e) {
    if (seq === token) fail(e);
  }
}
function description(row) {
  return fieldIds.map((f, i) => fields[f][row.key[i]]).join(" · ");
}
function calculate() {
  if (!data) return;
  const rate = +$("occ").value / 100,
    units = mix.reduce((n, r) => n + Number(r.units), 0),
    invalid = mix.some(
      (r) => !Number.isInteger(+r.units) || r.units < 1 || r.units > 1000000,
    );
  const rows = mix.map((r) => data.cells[r.key]),
    missing = rows.some((r) => !r),
    blocked = invalid || missing;
  $("pin").disabled = $("export").disabled = blocked;
  $("pct").textContent = $("occ").value + "%";
  $("count").textContent = invalid ? "Check units" : num(units) + " units";
  $("location").textContent =
    names[data.state] + " · " + (data.year - 4) + "–" + data.year;
  $("audit").innerHTML =
    `<div class="row"><h2>Multipliers per occupied home</h2><button class="text" onclick="showDialog(method)">Calculation method</button></div>
 <div class="scroll"><table><thead><tr><th>Row</th><th>Sample</th><th>Residents</th><th>Ages 5–17</th><th>Public K–12</th><th>Reliability</th></tr></thead><tbody>
 ${rows
   .map((r, j) => {
     const flags = [0, 1, 2].map((i) => statusOf(r, i));
     const flag = flags.find((f) => f != "Available") || "Available";
     return `<tr><td>${j + 1}</td><td>${num(r?.[0])}</td>${[0, 1, 2].map((i) => `<td>${num(r?.[i + 2], 3)} <small>± ${num(moe(r, i), 3)}</small></td>`).join("")}<td class="${flag != "Available" ? "warn" : ""}">${flag}</td></tr>`;
   })
   .join(
     "",
   )}</tbody></table></div><p class="note">± shows the 90% margin of error for each multiplier. The most cautious flag across the three indicators applies to the row. Scenario totals are point estimates. They exclude uncertainty in future occupancy and local conditions.</p>`;
  $("clear").hidden = !base;
  $("baseline").textContent = base ? "Baseline · " + base.label : "";
  if (blocked) {
    $("totals").textContent = invalid
      ? "Enter 1 to 1,000,000 whole units for every row."
      : "No total shown. Broaden the filters in row " +
        rows
          .map((r, j) => (r ? null : j + 1))
          .filter(Boolean)
          .join(", ") +
        " to reach 30 sampled homes.";
    $("grades").textContent =
      "Grade estimates require a valid multiplier for every row.";
    return;
  }
  const totals = labels.map((_, i) =>
    rows.reduce((a, r, j) => a + r[i + 2] * mix[j].units * rate, 0),
  );
  scenario = {
    label:
      $("location").textContent +
      " · " +
      num(units) +
      " units at " +
      $("pct").textContent,
    totals,
    rows,
    rate,
    plan: mix.map((r) => ({ ...r })),
  };
  $("totals").innerHTML =
    '<div class="numbers">' +
    [0, 1, 2]
      .map((i) => {
        let diff = base
          ? Math.round(totals[i]) - Math.round(base.totals[i])
          : 0;
        return `<div><b>${num(totals[i])}</b><span>${labels[i]}</span>${base ? `<em>${diff > 0 ? "+" : ""}${num(diff)} vs baseline</em>` : ""}</div>`;
      })
      .join("") +
    "</div><p>" +
    num(units * rate, 1) +
    " occupied homes expected. Public K–12 students are included in the count of children.</p>";
  if (rows.some((r) => [0, 1, 2].some((i) => statusOf(r, i) !== "Available")))
    $("totals").innerHTML +=
      "<p>Limited precision in this mix. Check the reliability table below.</p>";
  $("grades").innerHTML =
    "<h2>Public students by grade</h2><small>Expected enrollment among ages 5–17</small>" +
    [14, 15, 16]
      .map(
        (i, j) =>
          `<div class="bar"><span>${["Grades K–5", "Grades 6–8", "Grades 9–12"][j]}</span><div class="track"><i style="width:${(100 * totals[i]) / Math.max(0.001, totals[2])}%"></i></div><b>${num(totals[i])}</b></div>`,
      )
      .join("") +
    '<p class="note">Each bar shows a share of public students. Counts round independently. ' +
    (rows.some((r) => [14, 15, 16].some((i) => statusOf(r, i) !== "Available"))
      ? "Some grade estimates have limited precision."
      : "") +
    "</p>";
  if (base)
    $("baseline").innerHTML +=
      "<details><summary>Review baseline mix</summary>" +
      base.plan
        .map(
          (r) => "<p>" + num(+r.units) + " units · " + description(r) + "</p>",
        )
        .join("") +
      "</details>";
}
$("pin").onclick = () => {
  base = scenario;
  calculate();
};
$("clear").onclick = () => {
  base = null;
  calculate();
};
$("year").onchange = $("state").onchange = refresh;
$("occ").oninput = calculate;
$("export").onclick = () => {
  const lines = [
    [
      "Scenario",
      "Scope",
      "Units",
      "Occupancy",
      ...titles,
      "Sample",
      ...labels.map((l) => l + " per home"),
      ...labels.map((l) => l + " SE"),
      ...labels.map((l) => l + " estimated"),
    ],
  ];
  for (let s of [scenario, base].filter(Boolean)) {
    s.plan.forEach((r, j) => {
      const a = s.rows[j];
      lines.push([
        s.label,
        "Row " + (j + 1),
        r.units,
        s.rate,
        ...fieldIds.map((f, i) => fields[f][r.key[i]]),
        a[0],
        ...a.slice(2),
        ...a.slice(2, 19).map((v) => v * r.units * s.rate),
      ]);
    });
    lines.push([
      s.label,
      "Total",
      s.plan.reduce((n, r) => n + Number(r.units), 0),
      s.rate,
      ...Array(40).fill(""),
      ...s.totals,
    ]);
  }
  csvDownload("housing-scenario.csv", lines);
};
function stateCsv() {
  csvDownload(data.state + "-" + data.year + ".csv", [
    [
      "State",
      "End year",
      ...titles,
      "Sample",
      "Weighted homes",
      ...labels,
      ...labels.map((l) => l + " SE"),
    ],
    ...Object.entries(data.cells).map(([key, r]) => [
      names[data.state],
      data.year,
      ...fieldIds.map((f, i) => fields[f][key[i]]),
      ...r,
    ]),
  ]);
}
function downloads() {
  showDialog(`<h2>Multiplier data library</h2><p>Each row represents a distinct filter combination. Inclusive categories overlap. Do not add rows together.</p>
 ${data ? `<button class="primary" onclick="stateCsv()">${names[data.state]} · ${data.year - 4}–${data.year} CSV</button>` : ""}
 <h3>All states, D.C. and Puerto Rico</h3>
 <p><a href="estimates-2024.csv.gz" download>2020–2024 · compressed CSV</a></p>
 <p><a href="estimates-2021.csv.gz" download>2017–2021 · compressed CSV</a></p>
 <p>Unzip the .gz file before importing it into spreadsheet software. The first five filters use the following codes. Standard errors have the prefix se_.</p>
 ${fieldIds.map((f, i) => "<h3>" + titles[i] + "</h3>" + fields[f].map((v, j) => j + " = " + v).join(" · ")).join("")}
 <p><a href="manifest.json" download>Source checksums and coverage</a></p>`);
}
reset();
