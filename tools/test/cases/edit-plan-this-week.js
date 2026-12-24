/* Issue 526: Edit plan with two training days changed over, after both sessions of this week were done. The sessions took each
   other's date, end time, minutes and stars, because the day decides the Daily row. Past weeks were already kept. */
const { open, check } = require("../lib.js"), F = require("../fakesheet.js"), fs = require("fs"), path = require("path");
const wait = async (h, code, ms = 25000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await h.ev(code)) return true; await h.page.waitForTimeout(150); } return false; };
const see = (h, w) => h.ev(`["D2", "D4"].map(d => [d, sessDate(dayRows(${w}, d)[0]), lastSetOf(${w}, d), sessMinOf(${w}, d), (enjoyRow(${w}, d).match(/class="on"/g) || []).length].join(" ")).join(" | ")`);
const wk = (h, w) => h.ev(`[0,1,2,3,4,5,6].map(k => ((planFor(dateForIndex(${(w - 1) * 7 + 4} + k)) || {}).code || "-")).map(c => c[1] || "-").join("")`);
const ready = h => wait(h, "setTab !== undefined && !queue.length");
// done = codes with logged sets in week w; to = the new weekday of each code (0 = Mon), set in the editor by its own lists and button
async function run(now, w, done, to) {
  const D = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "seed.json"))), base = (w - 1) * 7 + 4;
  const put = (i, o) => { const r = D.daily[i] || (D.daily[i] = []); while (r.length < 70) r.push(""); Object.entries(o).forEach(([c, v]) => { r[c] = v; }); };
  put(base + 1, { 65: "4", 66: "18:40", 67: "52" }); if (done.includes("D4")) put(base + 3, { 65: "2", 66: "07:10", 67: "38" });
  D.log.forEach(r => { if (r[0] === String(w) && done.includes(r[1])) { r[7] = "40"; for (let k = 0; k < 3; k++) { r[8 + 2 * k] = "8"; r[9 + 2 * k] = "1"; } } });
  const S = F.make(D), h = await open({ now, hash: "#plan/program", token: true, google: S.handler }); await ready(h); await wait(h, `!!document.querySelector("[data-act=pled]")`);
  const before = await see(h, w); await h.page.evaluate(() => document.querySelector("[data-act=pled]").click()); await wait(h, "ped && ped.locked");
  for (const [c, d] of Object.entries(to)) await h.page.selectOption(`[data-pedday="${await h.ev(`ped.sessions.findIndex(s => s.code === "${c}")`)}"]`, String(d));
  await h.page.evaluate(() => document.querySelector("[data-act=pedsave]").click()); await wait(h, `!planSaving && !queue.length && planCode(${Object.values(to)[0]}) === "${Object.keys(to)[0]}"`);
  // the kept days are a setting, written 1.5 s after the plan: the other phone opens only once the sheet has them
  const inSheet = async () => { const r = S.tabs["App settings"].rows; return (await h.ev(`Object.keys(settings).filter(k => /^days_w/.test(k))`)).every(k => r.some(x => x && x[0] === k)); };
  for (const t = Date.now(); Date.now() - t < 25000 && !await inSheet();) await h.page.waitForTimeout(150);
  const after = await see(h, w), days = await wk(h, w), next = await wk(h, 3), errs = h.errs.slice(0, 2); await h.browser.close();
  const b = await open({ now, hash: "#train", token: true, google: S.handler }); await ready(b); await wait(b, `!!sessDate(dayRows(${w}, "D2")[0])`); const two = await see(b, w), days2 = await wk(b, w); await b.browser.close();
  return { before, after, two, days, days2, next, errs };
}
(async () => {
  let r = await run("2026-12-23T10:00:00", 1, ["D2", "D4"], { D2: 3, D4: 1 });
  check("a past week keeps date, end time, minutes and stars, on two phones", r.before === r.after && r.after === r.two && r.days === "123456-" && !r.errs.length, r);
  r = await run("2026-12-26T10:00:00", 2, ["D2", "D4"], { D2: 3, D4: 1 });
  check("this week's done sessions keep date, end time, minutes and stars, on two phones", r.before === r.after && r.after === r.two && !r.errs.length, r);
  check("the next week follows the new plan", r.next === "143256-", r.next);
  r = await run("2026-12-23T10:00:00", 2, ["D2"], { D2: 6, D5: 5, D6: 4 });
  check("one done session keeps its day; this week's open sessions follow the new plan", r.before === r.after && r.days === "12346" + "5-" && r.days2 === r.days && r.next === "1-34652", r);
})();
