/* A cleared set waits up to 4 s for a read of its row before it is in the queue. A practice session that opened in that time
   dropped the clear, and the old set came back on the phone and in the sheet. Practice now opens when the save is in the queue. */
const { open, check, logSet, until } = require("../lib.js");
const sets = [[0, 8, 2, 61], [1, 7, 1, 61]];
async function run(label, { leave, want }) {
  const h = await open({ now: "2026-12-14T09:00:00", token: true, sheet: true, hash: "#train", settings: { sheetMode: "own" } }), W = ms => h.page.waitForTimeout(ms);
  await until(h, "D && D.at && !queue.length"); await W(1200); await h.ev("curEx = 0; render()");
  const i = await h.ev("rows.indexOf(dayRows(week, day)[0])"), r = await h.ev(`rows[${i}].r`), cells = () => { const v = h.sheet.read(`Log!A${r}:R${r}`)[0]; return [v[8], v[10]].map(x => x || "-").join(); };
  for (const s of sets) { await logSet(h, i, ...s); await until(h, "!queue.length && !saving.size"); } await W(1200);
  const tick = () => h.page.evaluate(i => document.querySelector(`.card[data-i="${i}"] .set[data-k="0"] [data-a=save]`).click(), i);
  h.state.mode = "hang"; await h.ev(`(trSetOpen = "${r}|0", render(), 1)`); await tick(); await W(600); await tick();
  check(`${label}: the clear waits for its read`, await h.ev(`saving.size === 1 && rows[${i}].s[0].reps === ""`));
  await h.page.evaluate(() => { location.hash = "#me/practice"; }); await W(500);
  await h.page.evaluate(() => document.querySelector("#ms-practice [data-act=pracgo]").click());
  if (leave) { await h.page.evaluate(() => { location.hash = "#today"; }); await W(4500); check(`${label}: practice does not open later by itself`, !await h.ev("PRACTICE")); }
  else { await W(700); await h.ev("(render(), 1)"); check(`${label}: practice opens, also when the page draws again in the wait`, await until(h, "PRACTICE && route === 'train'", 6000)); }
  h.state.mode = "ok"; await Promise.all([h.page.waitForEvent("load"), leave ? h.page.reload() : h.ev("endPractice()").catch(() => {})]);
  await W(1500); await until(h, "D && D.at && !queue.length && !saving.size"); await W(500);
  check(`${label}: the set stays cleared, and the other set stays`, cells() === want && await h.ev(`D.log[${r - 5}][8] === "" && D.log[${r - 5}][10] === "7"`), cells());
  check(`${label}: no page errors`, !h.errs.length, h.errs.slice(0, 2)); await h.browser.close();
}
/* Today offers practice until a set is logged. "No thanks" in the wait for a first set means no, and an answer typed just before the tap is saved. */
async function today() {
  const h = await open({ now: "2026-12-14T09:00:00", token: true, sheet: true, hash: "#train", settings: { sheetMode: "own" }, mut: D => D.log.forEach(r => { for (let k = 7; k < 47; k++) if (k !== 25 && k !== 26) r[k] = ""; }) }), W = ms => h.page.waitForTimeout(ms), act = a => h.page.evaluate(a => document.querySelector(`.pracoffer [data-act=${a}]`)?.click(), a);
  await until(h, "D && D.at && !queue.length"); await W(1200); await h.ev("curEx = 0; render()"); const i = await h.ev("rows.indexOf(dayRows(week, day)[0])");
  h.state.mode = "hang"; await logSet(h, i, 0, 8, 2, 61); await h.page.evaluate(() => { location.hash = "#today"; }); await W(500);
  await act("pracgo"); await W(300); await act("pracno"); await W(4500);
  check("No thanks during the wait: practice stays closed", !await h.ev("PRACTICE") && await h.ev("route") === "today");
  h.state.mode = "ok"; await h.page.reload(); await W(1500); await until(h, "D && D.at && !queue.length && !saving.size");
  await h.ev('(ls.del("gl.practiceAsked"), D.log.forEach(r => { r[8] = ""; }), render(), 1)'); const at = `D.daily[tDay][colIdx("I")]`, row = await h.ev("D0 + tDay");
  await h.ev(`(queueCell("I", "81"), document.querySelector(".pracoffer [data-act=pracgo]").click(), 1)`); await until(h, "PRACTICE");
  await Promise.all([h.page.waitForEvent("load"), h.ev("endPractice()").catch(() => {})]); await W(1500); await until(h, "D && D.at && !queue.length");
  check("a weight typed just before practice is saved", h.sheet.read(`Daily!I${row}:I${row}`)[0]?.[0] === "81" && await h.ev(at) === "81", h.sheet.read(`Daily!I${row}:I${row}`));
  check("Today: no page errors", !h.errs.length, h.errs.slice(0, 2)); await h.browser.close();
}
(async () => { await Promise.all([today(), run("practice", { want: "-,7" }), run("another page opened first", { leave: true, want: "-,7" })]); })().catch(e => { console.log("CRASH", e); process.exit(1); });
