// Phone and PC are both open and each skips a session (first check on PR 529): both skips stay, and a session brought back on one is not skipped again by the other.
const { open, check } = require("../lib.js"), F = require("../fakesheet.js");
const NOW = "2026-12-22T10:00:00", seed = () => JSON.parse(JSON.stringify(require("../seed.json")));   // Tue of week 2
const cell = S => { const r = S.tabs["App settings"].rows.find(x => x && x[0] === "rvMiss"); return r ? JSON.parse(String(r[1]).replace(/^'/, "")) || {} : {}; };
const key = o => Object.keys(o).sort().map(k => k.slice(2) + "=" + o[k]).join();
const until = async (h, f, ms = 12000) => { for (let t = 0; t < ms; t += 150) { if (await f()) return true; await h.page.waitForTimeout(150); } return false; };
const phone = async (S, now = NOW) => { const h = await open({ now, hash: "#today", token: true, google: S.handler }); await until(h, () => h.ev("setTab !== undefined && !queue.length")); await h.page.waitForTimeout(300); return h; };
const idle = h => until(h, async () => { await h.page.waitForTimeout(1700); return h.ev("!queue.length"); });
const mark = async (h, c, v) => { await h.ev(`swSkip(2, "${c}", "${v}"); 1`); await idle(h); };
const mine = h => h.ev(`JSON.stringify(settings.rvMiss || {})`).then(x => key(JSON.parse(x)));
const run = async (name, steps, want, now2) => { const S = F.make(seed()), a = await phone(S), b = await phone(S, now2), x = [a, b];
  for (const [i, c, v] of steps) typeof i === "number" ? await mark(x[i], c, v) : await i(a, b, S);
  const sheet = key(cell(S)); for (const h of x) { await h.page.reload(); await until(h, () => h.ev("setTab !== undefined && !queue.length")); await h.ev("lastWrite = 0; loadAll(true)"); await h.page.waitForTimeout(600); }
  const got = [sheet, await mine(a), await mine(b), key(cell(S))]; check(name, got.every(g => g === want) && !a.errs.length && !b.errs.length, { got, want, errs: [...a.errs, ...b.errs].slice(0, 2) });
  await a.browser.close(); await b.browser.close(); };
(async () => {
  await Promise.all([
    run("two devices each skip a session: both stay", [[0, "D2", "skip"], [1, "D5", "skip"]], "D2=skip,D5=skip"),
    run("the first one brings its session back: the other's later skip does not undo that", [[0, "D2", "skip"], [(a, b) => b.ev("loadAll(true)").then(() => until(b, () => b.ev(`skipped(2, "D2")`)))], [0, "D2", ""], [1, "D5", "wait"]], "D5=wait"),
    run("both change the same session: the later choice stays", [[0, "D3", "skip"], [1, "D3", "wait"]], "D3=wait", "2026-12-22T10:01:00"),
  ]);
  await Promise.all([
    run("a skip made with no signal joins the other device's", [[async (a, b, S) => { await b.page.context().setOffline(true); await b.ev(`swSkip(2, "D5", "skip"); 1`); await b.page.waitForTimeout(1800); }], [0, "D2", "skip"], [async (a, b) => { await b.page.context().setOffline(false); await b.ev(`flush(); 1`); await idle(b); }]], "D2=skip,D5=skip"),
    run("the second device's clock is an hour behind: both stay", [[0, "D2", "skip"], [1, "D5", "skip"]], "D2=skip,D5=skip", "2026-12-22T09:00:00"),
    run("a new block empties the marks: the other device does not bring them back", [[0, "D2", "skip"], [(a, b) => b.ev("loadAll(true)").then(() => until(b, () => b.ev(`skipped(2, "D2")`)))], [async a => { await a.ev("settings.rvMiss = null; saveSettings(); 1"); await idle(a); }], [1, "D5", "skip"]], "D5=skip"),
  ]);
  await Promise.all([
    run("a skip and its Undo on one device keep the other's skip", [[1, "D2", "skip"], [async a => { await a.ev(`swSkip(2, "D5", "skip"); swSkip(2, "D5", ""); 1`); await idle(a); }]], "D2=skip"),
    run("a new block drops a skip that this device has not read yet", [[1, "D5", "skip"], [async a => { await a.ev("settings.rvMiss = null; saveSettings(); 1"); await idle(a); }]], "", "2026-12-22T09:00:00"),
    run("a damaged cell does not stop the other settings", [[0, "D2", "skip"], [1, "D2", ""], [async (a, b, S) => { await a.ev("settings.rvMiss = null; saveSettings(); 1"); await idle(a); const r = S.tabs["App settings"].rows.find(x => x && x[0] === "rvMiss"); r[1] = "oops";
      await a.ev("settings.stepGoal = 7100; saveSettings(); 1"); await idle(a); r[1] = /oops/.test(r[1]) ? "{}" : r[1]; const g = S.tabs["App settings"].rows.find(x => x && x[0] === "stepGoal"); if (!/7100/.test(g && g[1])) r[1] = '{"2|D1":"not saved"}'; }]], ""),
  ]);
})();
