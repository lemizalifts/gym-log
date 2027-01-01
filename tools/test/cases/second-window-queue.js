const { open, rested, until, check } = require("../lib.js"), O = { now: "2026-12-21T09:00:00", hash: "#train", token: true, sheet: true };
const drain = h => until(h, "!saving.size && !queue.length", 15000);
// Two windows of the app, one waiting change. The sheet link was changed in one window and the change was deleted there, but the other window sent it to the new sheet.
(async () => {
  const h = await open(O); await rested(h); const p2 = await h.page.context().newPage(), e2 = s => p2.evaluate(x => window.__ev(x), s), sent = []; await p2.goto("http://gn.test/#train"); await p2.waitForFunction(() => window.__ev && window.__ev("!!D"));
  h.state.mode = "offline"; await e2('(x => { x.load = "44"; x.s[0] = { reps: "9", rir: "2", load: "44", split: "", part: "", side: "", v: "" }; writeLog(x, "sets"); return 1; })(dayRows(week, day)[0])');
  await p2.waitForFunction(() => window.__ev("queue.length") > 0, null, { timeout: 9000 }); await until(h, "queue.length", 5000); h.page.on("dialog", d => d.accept());
  await h.page.evaluate(() => { const i = document.createElement("input"); i.dataset.set = "sheetId"; i.value = "https://docs.google.com/spreadsheets/d/1NEWNEWNEWNEWNEWNEWNEWNEWNEWNEWNEWNEWNEW1/edit"; document.body.append(i); i.dispatchEvent(new Event("change", { bubbles: true })); });
  await until(h, 'settings.sheetId.startsWith("1NEW")', 9000); await p2.waitForTimeout(800); check("the change is gone in this window", await h.ev("queue.length") === 0); check("and in the other window", await e2("queue.length") === 0, await e2("queue.length"));
  p2.on("request", r => { if (r.method() === "POST" && /values:batchUpdate/.test(r.url()) && /Log!/.test(r.postData())) sent.push(r.url()); });
  h.state.mode = "ok"; await e2("flush().then(() => 1)"); await p2.waitForTimeout(1500); check("no set goes to the new sheet", !sent.length, sent); process.exit();
})();
