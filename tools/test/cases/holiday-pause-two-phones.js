// FR7, two phones: the pause and the moved rows go to the sheet in one write; a change to a removed Return week never goes to another session.
const { open, check, logSet } = require("../lib.js"), F = require("../fakesheet.js"), fs = require("fs"), path = require("path");
const wait = async (h, code, ms = 20000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await h.ev(code)) return true; await h.page.waitForTimeout(150); } return false; };
const tap = (h, sel) => h.page.evaluate(q => { const b = document.querySelector(q); if (!b) throw new Error("no " + q); b.click(); }, sel);
const seed = done => { const D = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "seed.json"))), day = { D1: 14, D2: 15, D3: 16, D4: 17, D5: 18, D6: 19 };
  D.log.forEach(r => { if (!done.includes(r[0] + "|" + r[1])) return; while (r.length < 48) r.push(""); r[7] = "40"; for (let k = 0; k < +r[3]; k++) { r[8 + 2 * k] = "8"; r[9 + 2 * k] = "2"; } r[47] = `2026-12-${day[r[1]] + 7 * (r[0] - 1)}T10:00:00`; }); return D; };
const W1 = ["1|D1", "1|D2", "1|D3", "1|D4", "1|D5", "1|D6"], W2 = ["2|D1", "2|D2", "2|D3"];
const phone = async (S, now, x = {}) => { const h = await open(Object.assign({ now, hash: "#plan/week", token: true, google: S.handler }, x)); await wait(h, "setTab !== undefined && !queue.length && !!ptApi"); return h; };
const pause = async (h, a, b) => { await tap(h, "[data-pt=aw]"); for (const [id, v] of [["ptawA", a], ["ptawB", b]]) await h.page.fill("#" + id, v); return h.page.evaluate(() => ({ t: document.querySelector("#ptawOut").innerText.replace(/\s+/g, " "), off: document.querySelector("[data-pt=awgo]").disabled })); };
const save = async h => { await tap(h, "[data-pt=awgo]"); await wait(h, "(settings.away || []).length && !queue.length && !document.querySelector('#ptsheet.on')"); };
const table = S => JSON.stringify(S.tabs.Log.rows.map(r => [0, 1, 2, 3, 4, 5, 26, 27, 28].map(c => String((r || [])[c] ?? ""))).filter(r => r.join("")));
const NOW = "2026-12-23T20:00:00", unpause = async h => { await wait(h, "!document.querySelector('#ptsheet.on') && !!document.querySelector('[data-pt=aw]')"); await tap(h, "[data-pt=aw]"); await tap(h, "[data-pt=awoff]"); };
const inSheet = S => JSON.parse(String((S.tabs["App settings"].rows.find(r => r && r[0] === "away") || [])[1] || "[]").replace(/^'/, "")), banner = h => h.ev(`document.querySelector("#banner").innerText`);
// the first write with rows of the Log reaches the sheet, its answer and everything after it are lost
const lose = async (h, S, ans = true) => { const o = { cut: true, n: 0 }; await h.page.route(/values:batchUpdate/, async r => { if (!o.cut) return r.fallback(); if (!o.n && /Log!A/.test(r.request().postData() || "")) { o.n = 1; if (!ans) return r.fallback(); await S.handler({ request: () => r.request(), fulfill: async () => {} }, new URL(r.request().url())); } return r.abort(); }); return o; };
const until = async (h, f) => { for (let i = 0; i < 150 && !f(); i++) await h.page.waitForTimeout(100); return f(); }, end = async (n, ...L) => { for (const h of L) { check(n + ": no page errors", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close(); } };
const ONLY = process.argv[2], part = async (n, f) => { if (!ONLY || ONLY === n) await f(); };
(async () => {
  for (const ans of [true, false]) await part("remove", async () => {   // phone 1 removes the pause and then loses its signal; phone 2 removes it too
    const S = F.make(seed([...W1, ...W2])), t0 = table(S), a = await phone(S, NOW); await pause(a, "2026-12-24", "2027-01-20"); await save(a); await wait(a, "!queue.length"); check("a pause and its rows are in the sheet together", inSheet(S).length === 1 && table(S) !== t0);
    const b = await phone(S, NOW); await wait(b, "awayL().length === 1"); const o = await lose(a, S, ans); await unpause(a); check("the plan is back in the sheet", await until(a, () => table(S) === t0)); check("and the pause is gone from the sheet in the same write", !inSheet(S).length, inSheet(S));
    await unpause(b); await wait(b, "!queue.length && !(settings.away || []).length && !document.querySelector('#ptsheet.on')"); check("the second phone removes it too: the weeks do not move again", table(S) === t0, await b.ev("JSON.stringify(settings.away)"));
    o.cut = false; await a.ev("(flush(), 1)"); await wait(a, "!queue.length"); await a.page.waitForTimeout(500); check("the first phone is back online: nothing moves", table(S) === t0 && !inSheet(S).length && !/was not/.test(await banner(a)), await banner(a)); await end("remove", a, b);
  });
  await part("set", async () => {   // the answer to a 7-day pause is lost; phone 2 sees it, cannot set another, removes it; then phone 1 comes back
    const S = F.make(seed([...W1, ...W2])), t0 = table(S), a = await phone(S, NOW), b = await phone(S, NOW), o = await lose(a, S); await pause(b, "2026-12-24", "2027-01-20"); await pause(a, "2026-12-24", "2026-12-30"); await tap(a, "[data-pt=awgo]"); await until(a, () => table(S) !== t0);
    const t1 = table(S), rec = JSON.stringify(inSheet(S)); check("the 7-day pause is in the sheet with its rows", inSheet(S).length === 1 && inSheet(S)[0].n === 7, rec);
    await tap(b, "[data-pt=awgo]"); await wait(b, `/Another device already set a pause/.test(document.querySelector("#ptawOut").innerText)`); check("phone 2 cannot replace it", table(S) === t1 && JSON.stringify(inSheet(S)) === rec, await b.ev(`document.querySelector("#ptawOut").innerText`));
    await b.ev(`(document.querySelector("#ptsheet").classList.remove("on"), render(), 1)`); await unpause(b); await until(b, () => table(S) === t0); await wait(b, "!queue.length");
    o.cut = false; await a.ev("(flush(), 1)"); await wait(a, "!queue.length && !(settings.away || []).length"); await a.page.waitForTimeout(500); check("phone 1 is back after phone 2 removed the pause: it is not set again", table(S) === t0 && !inSheet(S).length, [inSheet(S), await banner(a)]); await end("set", a, b);
  });
  await part("other", async () => {   // phone 1's pause never left the phone; phone 2 sets another one with the same shift: phone 2's record stays
    const S = F.make(seed([...W1, ...W2])), t0 = table(S), a = await phone(S, NOW), b = await phone(S, NOW); let off = true; await a.page.route(/values:batchUpdate/, r => off ? r.abort() : r.fallback());
    await pause(a, "2026-12-24", "2026-12-30"); await tap(a, "[data-pt=awgo]"); await wait(a, "queue.length > 0 && !flushing && !document.querySelector('#ptsheet.on')"); check("phone 1's pause waits", table(S) === t0);
    await pause(b, "2026-12-24", "2026-12-31"); await tap(b, "[data-pt=awgo]"); await until(b, () => table(S) !== t0); await wait(b, "!queue.length"); const t1 = table(S), rec = JSON.stringify(inSheet(S));
    off = false; await a.ev("(flush(), 1)"); await wait(a, "!queue.length"); await wait(a, `/The pause was not set/.test(document.querySelector("#banner").innerText)`); await a.page.waitForTimeout(500);
    check("phone 2's pause stays, rows and record, and phone 1 shows it", inSheet(S)[0].n === 8 && table(S) === t1 && JSON.stringify(inSheet(S)) === rec && await a.ev("settings.away.length === 1 && settings.away[0].n === 8"), [rec, inSheet(S), await banner(a)]); await end("other", a, b);
  });
  for (const reuse of [false, true]) await part("park", async () => {   // a set of the Return week is skipped (parked), the pause is removed on phone 2, then "Send again"
    const S = F.make(seed([...W1, ...W2])); let a = await phone(S, NOW); await pause(a, "2026-12-24", "2027-02-24"); await save(a); await wait(a, "!queue.length"); await end("park", a); const bk = "2027-02-25T10:00:00";
    const b = await phone(S, bk), rw = await b.ev("settings.away[0].ret"); let bad = true; await b.page.route(/values:batchUpdate/, r => bad ? r.fulfill({ status: 400, contentType: "application/json", body: '{"error":{"message":"refused"}}' }) : r.fallback()); let said = ""; b.page.on("dialog", d => { said = d.message(); d.accept().catch(() => {}); });
    await b.ev(`week = ${rw}; day = "D4"; location.hash = "#train"; render(); 1`); await b.page.waitForTimeout(300); await logSet(b, await b.ev(`rows.indexOf(dayRows(${rw}, "D4")[0])`), 0, 8, 3, 36); await wait(b, "queue.length && hardErr && !flushing"); await b.ev("(skipChange(), 1)"); await wait(b, "parked().length === 1");
    const cell = await b.ev(`JSON.stringify(parked()[0])`).then(JSON.parse), row = +/(\d+)/.exec(Object.keys(cell.q.k).find(k => /^Log!/.test(k)))[1]; await b.ev("(queue.length = 0, qKeep(), 1)"); bad = false;
    a = await phone(S, bk); await unpause(a); await wait(a, "!(settings.away || []).length && !queue.length"); await end("park", a); if (reuse) { ["8", "D2", "Cable curl (added)", "3", "8-12", "2"].forEach((v, c) => S.set("Log", row, c, v)); }
    const log = JSON.stringify(S.tabs.Log.rows); await b.ev(`(location.hash = "#me/app", render(), 1)`); await b.ev(`impApiLoad().then(() => 1)`); await b.ev(`(document.querySelector('[data-act=parksend]') || {}).click?.()`); await b.page.waitForTimeout(1500);
    check(`Send again after the pause was removed${reuse ? " and the row has another lift" : ""}: nothing is written, the change stays parked`, JSON.stringify(S.tabs.Log.rows) === log && /Nothing was sent/.test(said) && await b.ev("parked().length === 1 && !queue.some(q => q.cp)"), [said, await b.ev("JSON.stringify([parked().length, queue.length])"), await banner(b)]);
    // the check at the send stops it too, when the question could not read the sheet
    await b.ev(`(() => { const it = parked()[0]; queue.push({ ...it.q, data: it.data, t: Date.now(), id: qid() }); flush(); return 1; })()`); await wait(b, `/is no longer in week ${rw} of your sheet/.test(document.querySelector("#banner").innerText)`, 8000);
    check("the queue stops it as well", JSON.stringify(S.tabs.Log.rows) === log && await b.ev("queue.length === 1 && !!queue[0].cp"), await banner(b)); await end("park", b);
  });
  await part("hand", async () => {   // no pause at all: a lift added by hand moves up a row in Google Sheets; its waiting set follows it
    const S = F.make(seed([...W1, ...W2])); [["Cable curl (added)", 399], ["Leg curl (added)", 400]].forEach(([n, r]) => { ["2", "D4", n, "3", "8-12", "2"].forEach((v, c) => S.set("Log", r, c, v)); S.set("Log", r, 26, n.slice(0, -8)); }); const h = await phone(S, NOW, { hash: "#train" }); let off = true; await h.page.route(/values:batchUpdate/, r => off ? r.abort() : r.fallback());
    await h.ev(`week = 2; day = "D4"; curEx = dayRows(2, "D4").findIndex(x => x.r === 400); render(); 1`); await h.page.waitForTimeout(300); await logSet(h, await h.ev("rows.findIndex(x => x.r === 400)"), 0, 8, 3, 36); await wait(h, "queue.length > 0 && !flushing"); S.deleteRows("Log", 399, 1); off = false; await h.ev("(flush(), 1)"); await wait(h, "!queue.length");
    const x = S.get("Log", 399); check("the set follows its lift to row 399", /Leg curl/.test(x[2]) && String(x[8]) === "8" && String(x[7]) === "36" && !String((S.get("Log", 400) || [])[8] ?? ""), [x.slice(0, 10), await banner(h)]); await end("hand", h);
  });
  await part("run", async () => {   // Me: "Full weeks in a row" is as before without a pause, also after the block
    const W = n => Array.from({ length: n }, (_, i) => W1.map(k => k.replace("1|", i + 1 + "|"))).flat(), run = h => h.ev(`(location.hash = "#me", render(), 1)`).then(() => wait(h, `!!document.querySelector("#mecard")`)).then(() => h.ev(`[...document.querySelectorAll("#mecard .kpi")].find(k => /Full weeks/.test(k.innerText)).querySelector(".v").innerText`));
    let h = await phone(F.make(seed(W(9))), "2027-04-12T10:00:00"); const mw = await h.ev("maxWeek()"); check("9 full weeks, then the block is over: 0, as before", mw === 9 && String(await run(h)) === "0", [mw, await run(h)]); await end("run", h);
    h = await phone(F.make(seed(W(2))), "2026-12-27T20:00:00"); await pause(h, "2026-12-28", "2027-01-03"); await save(h); await wait(h, "!queue.length"); await h.ev("(today0 = () => new Date(2027, 0, 4), 1)").catch(() => 0); check("2 full weeks, then a holiday week: 2", String(await run(h)) === "2", await run(h)); await end("run", h);
  });
})();
