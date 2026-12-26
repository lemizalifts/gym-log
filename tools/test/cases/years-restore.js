/* Data that lasts for years, part 4: the moments when a step stops halfway.
   S. A restore from a backup copy: every request of it is lost or dropped in turn, and the app is closed at each of its requests.
      The change that waited on the phone is then in the sheet, in the queue or in the parked list, and never in a row of another block.
   A. The Google sign-in runs out while a backup copy is made: nothing is lost, and the changes save after the next sign-in.
   K. A skipped change is never shown as saved: a refused set and a refused body weight leave the screen, also after a reload.
   T. Two phones: phone A restores the sheet; phone B still waits with a set for the old sheet and does not write into the new one by itself.
   Uses the sheet kept in memory (tools/test/years.js). */
const { open, check, logSet, pass } = require("../lib.js"), Y = require("../years.js");
const wait = pass;
const banner = h => h.page.evaluate(() => document.getElementById("banner").innerText.replace(/\s+/g, " ").trim());
const tap = (h, sel) => h.page.evaluate(s => { const b = document.querySelector(s); if (!b) return false; b.click(); return true; }, sel);
const until = async (h, f, ms = 12000) => { const end = Date.now() + ms; while (Date.now() < end) { try { if (await f()) return true; } catch (_) {} await h.page.waitForTimeout(25); } return false; };
const start = async (o = {}) => { let S; const h = await open({ fast: true, token: true, hash: o.hash || "#today", now: "2026-12-16T09:00:00", ls: { "gl.practiceAsked": 1 },
    mut: D => { D.log[0][7] = "50"; D.log[0][8] = "9"; D.log[0][9] = "1"; if (o.S) S = o.S; else { S = Y.fake(D); S.clock = "2026-12-16T09:00:05Z"; } }, route: (page, ctx) => S.route(ctx) });
  h.said = []; h.page.on("dialog", d => { h.said.push(d.message()); d.accept().catch(() => {}); });
  await until(h, () => S.backups.length >= 1); await until(h, async () => !(await h.ev("queue.length || !!flushing"))); await wait(h, 1000); return { h, S }; };
const otherBlock = S => { const t = JSON.parse(JSON.stringify(S.tabs)); t.Targets.v.find(v => v && String(v[0]).startsWith("Week 1 start"))[1] = "2026-06-01"; t.Log.v[4][8] = "7"; S.backups[0].tabs = t; };

/* one restore: at request number `at` of it, `how` happens ("abort", "lost", or "close" = the app is closed there) */
const restore = async (at, how, other) => {
  const { h, S } = await start(); if (other) otherBlock(S);
  S.gone = true; await h.ev(`enqueue([{ range: "Log!I5:J5", values: [["5", "0"]] }])`); await wait(h, 400);
  await h.ev("refresh(true).catch(() => {})"); await until(h, () => h.page.$("#banner [data-act=bakpick]"));
  await tap(h, "#banner [data-act=bakpick]"); await until(h, () => h.page.$("#banner [data-act=bakuse]"));
  let n = 0, hit = null; const total = () => n;
  S.fail = q => { if (n++ !== at) return; hit = q.method + " " + q.path.slice(-60); return how === "close" ? "hang" : how; };
  await tap(h, "#banner [data-act=bakuse]"); await until(h, () => hit, 3000); S.fail = null; if (how === "close") await h.page.reload(); await wait(h, 1500);
  if ((await h.ev("settings.sheetId")) === "x") {   // the restore did not finish: the person does it again
    await h.ev("refresh(true).catch(() => {})"); await until(h, () => h.page.$("#banner [data-act=bakpick]"), 5000);
    S.sid = "x"; S.gone = true; await tap(h, "#banner [data-act=bakpick]"); await until(h, () => h.page.$("#banner [data-act=bakuse]")); await tap(h, "#banner [data-act=bakuse]"); }
  await until(h, async () => !(await h.ev("queue.length || !!flushing")) && (await h.ev("settings.sheetId")) !== "x"); await h.ev("flush()"); await wait(h, 500);
  let calm = 0; await until(h, async () => (await wait(h, 100), calm = await h.ev("queue.length || !!flushing") ? 0 : calm + 1) > 10, 20000);   // empty for a second: on a slow machine the new sheet's own writes (settings, Library) start late
  const cell = (S.get("Log!I5:I5")[0] || [])[0], r = { hit, cell, queue: await h.ev("queue.length"), parked: await h.ev("parkedHere().length"), sid: await h.ev("settings.sheetId"), errs: h.errs.slice(0, 2) };
  await h.browser.close();
  return { ...r, ok: r.sid !== "x" && !r.errs.length && !r.queue && (other ? cell === "7" && r.parked === 1 : cell === "5" && !r.parked) };
};

(async () => {
  const jobs = []; for (const other of [false, true]) for (const how of ["abort", "lost", "close"]) for (let at = 0; at < 7; at++) jobs.push([at, how, other]);
  const bad = [], seen = []; const run = async () => { for (let j; (j = jobs.shift());) { const r = await restore(...j).catch(e => ({ ok: false, e: String(e).slice(0, 200) })); seen.push(r.hit); if (!r.ok) bad.push([j, r]); } };
  await Promise.all([run(), run(), run()]);
  check("S 42 restores stopped at one of their first 7 requests: the waiting set is in its own row, or parked when the copy holds another block", !bad.length && seen.filter(Boolean).length === 42, bad.length ? bad : seen.length);

  // M: the mark of an app-built plan (review-sets.js). The phone holds the mark of its own plan; after a restore, the mark of the plan in the copy counts
  for (const [name, inCopy, want] of [["of this built plan keeps ADD and CUT on", { app: true, from: 2, sid: "x" }, true], ["with an imported plan keeps them off", { app: false, from: 1, sid: "x" }, false], ["with no mark keeps them off", null, false], ["with a mark of a third sheet keeps them off", { app: true, from: 1, sid: "z" }, false]]) {
    const { h, S } = await start(); const mine = { app: true, from: 1, sid: "x" }; await h.ev(`rsLoad().then(() => { settings.revSets = ${JSON.stringify(mine)}; saveSettings(); })`);
    const t = JSON.parse(JSON.stringify(S.tabs)); t["App settings"] = { ...(t["App settings"] || { rows: 300, cols: 5 }), v: [["Setting (app)", "Value (JSON)", "Changed at"], ...(inCopy ? [["revSets", JSON.stringify(inCopy), "5"]] : [])] }; S.backups[0].tabs = t;
    S.gone = true; await h.ev("refresh(true).catch(() => {})"); await until(h, () => h.page.$("#banner [data-act=bakpick]")); await tap(h, "#banner [data-act=bakpick]"); await until(h, () => h.page.$("#banner [data-act=bakuse]")); await tap(h, "#banner [data-act=bakuse]");
    await until(h, async () => (await h.ev("settings.sheetId")) === "restored1"); await wait(h, 1500); const m = await h.ev(`(ls.set("gl.setsfx", { k: setsFxKey(), fixed: true }), [rsApi.on(), settings.revSets])`);
    check("M a copy " + name, m[0] === want && !h.errs.length, [m, h.errs.slice(0, 2)]); await h.browser.close(); }

  { const { h, S } = await start(); const n = S.backups.length;   // A
    S.fail = q => /\/copy$/.test(q.path) || (S.out && /googleapis/.test(q.url)) ? (S.out = true, 401) : undefined;
    const r = await h.ev(`backupSheet(true).then(x => x, e => e.code || "err")`);
    await h.ev(`enqueue([{ range: "Daily!I20", values: [["80.1"]] }])`); await wait(h, 1200);
    const q = await h.ev("queue.length"), b = await banner(h); S.out = false; S.fail = null;
    check("A the sign-in ends during a backup: no copy is counted, and the change waits on the phone with a sign-in message", r !== "made" && S.backups.length === n && q === 1 && /sign/i.test(b), [r, q, b]);
    await h.ev(`ls.set("gl.auth", { token: "t2", exp: 4102444800000 })`); await h.ev("flush()"); await until(h, () => (S.get("Daily!I20:I20")[0] || [])[0] === "80.1");
    check("A after the next sign-in the change is in the sheet, once", (S.get("Daily!I20:I20")[0] || [])[0] === "80.1" && (await h.ev("queue.length")) === 0 && !h.errs.length, [S.get("Daily!I20:I20"), h.errs]);
    await h.browser.close(); }

  { const { h, S } = await start({ hash: "#train" });   // K
    const id = await h.ev(`+[...document.querySelectorAll(".card[data-i]")].find(c => !loggedSets(rows[+c.dataset.i])).dataset.i`), r = await h.ev(`rows[${id}].r`), shown = () => h.ev(`(() => { const x = rows.find(x => x.r === ${r}); return [loggedSets(x), document.querySelectorAll('.card[data-r="${r}"] .set.saved').length, dval(14, "I")]; })()`);
    S.fail = q => q.method === "POST" && /values:batchUpdate$/.test(q.path) ? 400 : undefined;
    await logSet(h, id, 0, 8, 2, 60); await until(h, () => h.page.$("#banner [data-act=drop]"));
    await tap(h, "#banner [data-act=drop]"); await until(h, async () => (await h.ev("parked().length")) === 1); await wait(h, 500);
    const a = await shown(); check("K a parked set is not shown as saved", a[0] === 0 && a[1] === 0, a);
    await h.ev(`D.daily[14] = D.daily[14] || []; D.daily[14][8] = "80.1"; ls.set("gl.cache", D); enqueue([{ range: "Daily!I20", values: [["80.1"]] }])`); await until(h, () => h.page.$("#banner [data-act=drop]"));
    await tap(h, "#banner [data-act=drop]"); await until(h, async () => (await h.ev("parked().length")) === 2); S.fail = null; await until(h, async () => !(await h.ev("dval(14, 'I')")));
    const b = await shown(); check("K a parked body weight is not shown as saved", !b[2], b);
    await h.page.reload(); await wait(h, 2500); const c = await shown(); check("K the same after a reload, and both are still in the parked list", c[0] === 0 && c[1] === 0 && !c[2] && (await h.ev("parked().length")) === 2 && !h.errs.length, [c, h.errs]);
    await h.browser.close(); }

  { const { h: a, S } = await start(), { h: b } = await start({ S });   // T
    S.gone = true; await b.ev(`enqueue([{ range: "Log!I5:J5", values: [["5", "0"]] }])`); await wait(b, 800);
    await a.ev("refresh(true).catch(() => {})"); await until(a, () => a.page.$("#banner [data-act=bakpick]")); await tap(a, "#banner [data-act=bakpick]"); await until(a, () => a.page.$("#banner [data-act=bakuse]")); await tap(a, "#banner [data-act=bakuse]");
    await until(a, async () => (await a.ev("settings.sheetId")) === "restored1"); await b.ev("flush()"); await wait(b, 1000);
    check("T phone B keeps its waiting set and says that it is not saved; the new sheet is not changed by it", (await b.ev("queue.length")) >= 1 && (S.get("Log!I5:I5")[0] || [])[0] === "9" && /not saved/.test(await banner(b)), [await b.ev("queue.length"), S.get("Log!I5:I5"), await banner(b)]);
    await b.ev(`settings.sheetId = "restored1"; saveSettings(); refresh(true).then(() => flush())`); await until(b, () => (S.get("Log!I5:I5")[0] || [])[0] === "5");   // the person picks the new sheet on phone B
    check("T after phone B picks the new sheet, its set is in the right row", (S.get("Log!I5:I5")[0] || [])[0] === "5" && (await b.ev("queue.length")) === 0 && !a.errs.length && !b.errs.length, [S.get("Log!I5:I5"), a.errs, b.errs]);
    await a.browser.close(); await b.browser.close(); }
})();
