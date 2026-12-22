/* Import from any wearable: a CSV the app does not know is matched by its column headers. Export reads back. */
const { open, check } = require("../lib.js");
(async () => {
  const h = await open({ now: "2026-12-20T09:00:00", hash: "#me/wear", token: true, settings: { source: "Other" } });
  const gen = files => h.imp(`genericRows(${JSON.stringify(files)})`);
  // 1. an Oura-like file: ISO dates, seconds, snake_case
  let g = await gen({ "oura.csv": "date,total_sleep_duration,time_in_bed,average_hrv,lowest_heart_rate,deep_sleep_duration,rem_sleep_duration,bedtime_start,bedtime_end,readiness_score,steps\n2026-12-14,27000,28800,62,48,5400,6300,2026-12-13T23:10:00+00:00,2026-12-14T07:10:00+00:00,81,9120\n2026-12-15,25200,27000,58,50,4800,6000,2026-12-14T23:40:00+00:00,2026-12-15T07:10:00+00:00,77,10400\n" });
  let d = g.out["2026-12-14"] || {};
  check("seconds become hours", d.AC === "7.5" && d.AB === "8" && d.AJ === "1.5" && d.AK === "1.75", d);
  check("HRV, resting HR, steps, bed and wake times", d.U === "62" && d.V === "48" && d.AX === "9120" && d.Z === "23:10" && d.AA === "07:10", d);
  check("a readiness score from a file never fills the person's own Readiness", !("AZ" in d) && !g.used.some(u => /readiness/i.test(u)), g.used);
  // 2. a spreadsheet-style file: day first dates, semicolons, minutes, decimal comma, h:mm
  g = await gen({ "export.csv": "Day;Sleep (min);Time in bed;Resting heart rate (bpm);HRV (ms);Step count\n14/12/2026;432;8:15;52;55,5;8000\n15/12/2026;405;7:45;53;51,2;12000\n" });
  d = g.out["2026-12-14"] || {}; check("day-first dates, minutes, h:mm, decimal comma", d.AC === "7.2" && d.AB === "8.25" && d.V === "52" && d.U === "55.5" && d.AX === "8000", [d, g.used]);
  // 3. month-first dates are found from the data
  g = await gen({ "us.csv": "Date,Hours of sleep,RHR\n12/14/2026,7.25,51\n12/15/2026,6.5,52\n" }); check("month-first dates", !!g.out["2026-12-14"] && g.out["2026-12-14"].AC === "7.25" && g.out["2026-12-15"].V === "52", g.out);
  // 4. no unit in the header: the size of the numbers decides
  g = await gen({ "x.csv": "date,sleep duration,deep\n2026-12-14,450,95\n2026-12-15,430,80\n" }); check("unit from the size of the numbers (minutes)", g.out["2026-12-14"].AC === "7.5" && g.out["2026-12-14"].AJ === "1.58", [g.out["2026-12-14"], g.used]);
  // 5. values out of range and unknown columns are left out
  g = await gen({ "bad.csv": "date,resting hr,hrv,mood,sleep score,sleep goal\n2026-12-14,400,-3,5,88,8\n2026-12-15,49,60,4,90,8\n" });
  check("out-of-range values and unknown columns are left out", !g.out["2026-12-14"] && g.out["2026-12-15"].V === "49" && g.used.length === 2, [g.out, g.used]);
  g = await gen({ "none.csv": "name,value\nabc,1\n", "notes.txt": "hello" }); check("no date column: nothing", !Object.keys(g.out).length);
  // 6. the whole flow from a file input
  const csv = "date,total_sleep_duration,average_hrv,lowest_heart_rate\n2026-12-14,27000,62,48\n2026-12-15,25200,58,50\n2026-11-01,25200,58,50\n";
  check("the import row shows for a brand with no parser", await h.page.evaluate(() => !!document.querySelector("#whoopFile")));
  await h.page.setInputFiles("#whoopFile", { name: "ring.csv", mimeType: "text/csv", buffer: Buffer.from(csv) }); await h.page.waitForTimeout(1200);
  const st = await h.page.evaluate(() => (document.querySelector("#whoopStatus") || {}).textContent || ""); const iday = await h.ev(`dailyIndexFor(new Date(2026, 11, 14))`);
  check("status names the matched columns", /Matched: .*total_sleep_duration → Hours of sleep \(from seconds\)/.test(st) && /6 values over 2 days/.test(st), st);
  const wr = h.writes.join(" "); check("values are sent to the Daily tab, only for days inside the block", /Daily!AC\d+/.test(wr) && /Daily!U\d+/.test(wr) && /"7.5"/.test(wr) && (wr.match(/Daily!AC/g) || []).length === 2, wr.slice(0, 300));
  await h.ev(`(() => { const ci = c => colIdx(c); [[${iday}, "AC", "7.5"], [${iday}, "U", "62"], [${iday + 1}, "V", "50"], [${iday + 1}, "AC", "7"]].forEach(([i, c, v]) => { const r = D.daily[i] = D.daily[i] || []; while (r.length < 60) r.push(""); r[ci(c)] = v; }); })()`);
  // 7. export reads back
  const out = await h.imp(`dailyCsv()`); const back = await gen({ "back.csv": out });
  check("export has a header and the two days", /^Date,/.test(out) && out.split("\n").length >= 3 && /Hours of sleep/.test(out.split("\n")[0]), out.split("\n")[0].slice(0, 200));
  check("the app reads its own export back", back.out["2026-12-14"] && back.out["2026-12-14"].AC === "7.5" && back.out["2026-12-14"].U === "62" && back.out["2026-12-15"].V === "50", [back.out["2026-12-14"], back.used]);
  check("the export button is on the page", await h.page.evaluate(() => !!document.querySelector("[data-act=dailycsv]")));
  check("no errors", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})();
