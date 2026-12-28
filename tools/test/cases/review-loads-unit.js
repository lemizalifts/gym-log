// Review, "Next week's loads": each load has its unit, and a person who picked pounds reads pounds, except on a machine set to kg.
const { open, check, until } = require("../lib.js");
const fill = (r, load) => { while (r.length < 48) r.push(""); r[7] = load; [10, 10, 10].forEach((n, k) => { r[8 + 2 * k] = String(n); r[9 + 2 * k] = "2"; r[29 + k] = load; }); };
const L = { "Pendulum squat": "83.91", "Leg press (feet low)": "100", "Seated leg curl": "110", "Hack squat": "7" };
const table = async w => {
  const h = await open({ now: "2026-12-27T12:00:00", token: true, hash: "#progress/review", vp: [320, 800], settings: { units: { w } }, mut: D => {
    D.mach = (D.mach || []).concat([["Pendulum squat", "1", "0", "2.5", "0"], ["Leg press (feet low)", "1", "0", "5", "", "", "", "", "", "kg"], ["Seated leg curl", "1", "0", "10", "", "", "", "", "", "lb"], ["Hack squat", "1", "0", "1", "", "", "", "", "", "pin"]]);
    D.log.forEach(r => { if (r[0] === "1") for (const k in L) if (String(r[2]).startsWith(k)) fill(r, L[k]); }); } });
  await until(h, `!!document.querySelector('.rix[data-ri="2"] table')`);
  await h.page.evaluate(() => document.querySelectorAll('.rix[data-ri="2"], .rix[data-ri="2"] details').forEach(d => { d.open = true; })); await until(h, `document.querySelector('.rix[data-ri="2"] table').getBoundingClientRect().height > 100`);
  const t = await h.page.evaluate(() => { const tb = document.querySelector('.rix[data-ri="2"] table'); return { rows: Object.fromEntries([...tb.querySelectorAll("tr")].slice(1).map(r => [r.cells[0].textContent, [r.cells[1].textContent, r.cells[2].textContent]])), over: tb.getBoundingClientRect().right - tb.parentElement.getBoundingClientRect().right }; });
  if (process.env.SHOT) await (await h.page.$('.rix[data-ri="2"]')).screenshot({ path: `${process.env.SHOT}-${w}.png` });
  check(`${w}: no page errors`, !h.errs.length, h.errs.slice(0, 3)); check(`${w}: the table fits 320 px`, t.over <= 0.5, t.over); await h.browser.close(); return t.rows; };
(async () => {
  let t = await table("lb");
  check("pounds: last time reads 185 lb", (t["Pendulum squat"] || [])[0] === "185 lb × 10", t);
  check("pounds: next week is in lb too", /^\d+ lb × \d+$/.test((t["Pendulum squat"] || [])[1]), t["Pendulum squat"]);
  check("pounds: a machine set to kg stays in kg", (t["Leg press (feet low)"] || []).every(v => / kg × /.test(v)) && !!t["Leg press (feet low)"], t["Leg press (feet low)"]);
  check("pounds: a machine set to lb keeps its number", (t["Seated leg curl"] || [])[0] === "110 lb × 10", t["Seated leg curl"]);
  t = await table("kg");
  check("kg: the load has its unit", (t["Leg press (feet low)"] || [])[0] === "100 kg × 10", t);
  check("kg: a pin is named as a pin", (t["Hack squat"] || [])[0] === "pin 7 × 10", t["Hack squat"]);
})();
