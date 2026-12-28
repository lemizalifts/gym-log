/* 28 Dec: an added lift must have a clean Log row of its own.
   A lift was removed, but its machine, side reps, set variants and time stayed in the row, and the next added lift got them.
   Two phones that added a lift in the same free row: the second lift's name went over the first lift and its set.
   "Remove from this session" after a sort in the sheet erased the lift that was on that row now.
   Real taps for the removal and the set; everything is read back from the sheet. */
const { open, check, until, rested } = require("../lib.js");
const O = { now: "2026-12-21T09:00:00", hash: "#train", token: true, sheet: true }, TAIL = ["'11/12", "Old Machine X", "paused,,,,", "'2026-12-21T09:00"];
const start = async sheet => { const h = await open({ ...O, sheet: sheet || true }); h.page.setDefaultTimeout(15000); await rested(h); return h; };
const drain = h => until(h, "!saving.size && !queue.length", 15000), cells = (h, r) => { const v = ((h.sheet.read(`Log!A${r}:AV${r}`) || [])[0] || []).slice(); while (v.length < 48) v.push(""); return v; };
const rowOf = (h, n) => h.ev(`(rows.find(x => x.added && x.plain === ${JSON.stringify(n)}) || {}).r || 0`), tail = (h, r) => cells(h, r).slice(44).join("|");
const add = (h, n) => h.ev(`addExercise(${JSON.stringify(n)}, 3, "8-12", "1-2").then(() => 1)`), addNow = async (h, n) => { await add(h, n); await drain(h); return rowOf(h, n); };
const offAdd = async (h, n) => { await h.ev(`void addExercise(${JSON.stringify(n)}, 3, "8-12", "1-2")`); await until(h, `rows.some(x => x.added && x.plain === ${JSON.stringify(n)})`, 15000); await h.page.waitForTimeout(400); };
const show = async (h, n, r) => { await h.ev(`(x => { curEx = slideIx(dayRows(week, day), x); trMore.add(x.r); trTools.add(x.r); render(); return 1; })(rows.find(x => x.added && x.plain === ${JSON.stringify(n)} && (!${r || 0} || x.r === ${r || 0})))`); await h.page.waitForTimeout(400); };
const C = n => `.card:has(.h2btn:text-is("${n}")) `;
const remove = async (h, n, r) => { await show(h, n, r); const b = r ? `.card[data-r="${r}"] [data-a=remove]` : C(n) + "[data-a=remove]"; await h.page.click(b); await h.page.waitForTimeout(700); await h.page.click(b); await h.page.waitForTimeout(400); };
const logSet = async (h, n, kg, reps, k = 0) => { await show(h, n); const s = C(n) + `.set[data-k="${k}"] `; await h.page.fill(C(n) + "[data-a=load]", String(kg)); await h.page.fill(s + "[data-a=reps]", String(reps)); await h.page.click(s + '.rir button[data-v="2"]'); await h.page.click(s + "[data-a=save]"); await h.page.waitForTimeout(400); };
// the next write that holds txt never reaches the sheet ("before"), or reaches it and its answer is lost ("after"); then there is no signal
const lose = async (h, txt, how) => { let done = 0; await h.page.route("**/values:batchUpdate*", rt => { const q = rt.request(); if (done || !(q.postData() || "").includes(txt)) return rt.fallback(); done = 1; if (how === "after") h.sheet.handle("POST", q.url(), q.postData()); h.state.mode = "offline"; return rt.abort(); }); };
const back = async h => { h.state.mode = "ok"; await h.ev("void flush(), 1"); await drain(h); await h.page.waitForTimeout(1200); };
// phone A adds Hack squat with 80 x 6 and no signal; phone B has Leg curl with 40 x 11 in the same row
const clash = async on => { const a = await on(), b = await on(a.sheet); a.state.mode = "offline"; await offAdd(a, "Hack squat"); await logSet(a, "Hack squat", 80, 6); await addNow(b, "Leg curl"); await logSet(b, "Leg curl", 40, 11); await drain(b); return [a, b]; };
// what the added rows of the sheet hold: lift, reps and load of set 1
const added = h => (h.sheet.read("Log!A5:AV700") || []).filter(v => /\(added\)/.test(v[2] || "") || (!v[2] && v[8])).map(v => [v[26] || v[2] || "no name", v[8] || "", v[29] || "", ...(v[10] ? [v[10]] : [])].join()).sort().join(" ");
const end = async (name, hs) => { const e = hs.flatMap(h => h.errs).slice(0, 3); check(name + ": no error in the page", !e.length, e); for (const h of hs) await h.browser.close(); };
const job = async (name, f) => { const hs = []; try { await f(async s => { const h = await start(s); hs.push(h); return h; }); } catch (e) { check(name + ": the steps ran", false, String(e).slice(0, 400)); } await end(name, hs); };

(async () => {
  await Promise.all([
    job("remove, then add", async on => {
      const h = await on(), r = await addNow(h, "Hack squat"); h.sheet.write(`Log!AS${r}:AV${r}`, [TAIL], "USER_ENTERED"); await h.ev("refresh(false).then(() => 1)");
      check("start: the added lift has a machine, side reps, a variant and a time", (await h.ev(`rows.find(x => x.r === ${r}).vr`)) === "Old Machine X", tail(h, r));
      await remove(h, "Hack squat"); await drain(h); const left = cells(h, r).filter((v, i) => i !== 6 && String(v ?? "") !== ""); check("the removed lift leaves nothing in its row", !left.length, left);
      h.sheet.write(`Log!AS${r}:AV${r}`, [TAIL], "USER_ENTERED"); h.sheet.write(`Log!T${r}`, [["seat 4, knee sore"]], "USER_ENTERED");
      const r2 = await addNow(h, "Leg curl"); check("the next added lift takes the same row", r2 === r, [r, r2]);
      check("a row that an older app version left dirty is clean for the new lift", tail(h, r) === "|||" && !cells(h, r)[19], [cells(h, r)[19], tail(h, r)]);
      await h.ev("refresh(false).then(() => 1)"); await logSet(h, "Leg curl", 30, 9); await drain(h); const v = cells(h, r);
      check("its first set has no machine, side reps or variant of the old lift", v[8] === "9" && v[29] === "30" && !v[44].replace(/[,']/g, "") && !v[45] && !v[46].replace(/,/g, ""), [v[8], v[29], ...v.slice(44)]); }),
    job("two phones, one row", async on => {
      const a = await on(), b = await on(a.sheet); a.state.mode = "offline"; await offAdd(a, "Hack squat"); await logSet(a, "Hack squat", 80, 6); await offAdd(a, "Cable fly");
      const r = await addNow(b, "Leg curl"); await logSet(b, "Leg curl", 40, 11); await drain(b); check("start: both phones use the same row", r === await rowOf(a, "Hack squat"), r);
      a.state.mode = "ok"; await a.ev("flush().then(() => 1)"); await drain(a); check("each lift keeps its own row and set", added(a) === "Cable fly,, Hack squat,6,80 Leg curl,11,40", added(a));
      await a.page.waitForTimeout(1500); await logSet(a, "Cable fly", 12, 15); await drain(a); check("the next set on the first phone goes to its own lift", added(a) === "Cable fly,15,12 Hack squat,6,80 Leg curl,11,40", added(a)); }),
  ]);
  await Promise.all([
    job("lost answer", async on => {
      const a = await on(), b = await on(a.sheet); await a.ev(`window.__api = api; api = async (m, u, ...z) => { const o = await __api(m, u, ...z); if (window.__lose && m === "POST" && JSON.stringify(z[0]).includes("(added)")) throw { code: "offline" }; return o; }; window.__lose = 1; 1`);
      await offAdd(a, "Hack squat"); await until(a, "queue.length && !flushing", 15000); a.state.mode = "offline"; const r = await rowOf(a, "Hack squat"); check("start: the lift is in the sheet and still waits on the phone", /Hack squat/.test(cells(a, r)[2]) && await a.ev("queue.length") > 0, cells(a, r).slice(0, 4));
      await b.ev("refresh(false).then(() => 1)"); await logSet(b, "Hack squat", 30, 9); await drain(b); b.sheet.write(`Log!AS${r}:AV${r}`, [TAIL], "USER_ENTERED"); b.sheet.write(`Log!T${r}`, [["seat 4"]], "USER_ENTERED");
      a.state.mode = "ok"; await a.ev("window.__lose = 0; flush().then(() => 1)"); await drain(a); const v = cells(a, r);
      check("the same lift sent again leaves the other phone's set, note and machine", added(a) === "Hack squat,9,30" && v[19] === "seat 4" && v[45] === "Old Machine X", [added(a), v[19], v.slice(44)]); }),
    job("remove after a sort", async on => {
      const h = await on(), r1 = await addNow(h, "Hack squat"), r2 = await addNow(h, "Leg curl"); await logSet(h, "Leg curl", 40, 11); await drain(h);
      const v1 = cells(h, r1), v2 = cells(h, r2); h.sheet.write(`Log!A${r1}:AV${r1}`, [v2], "RAW"); h.sheet.write(`Log!A${r2}:AV${r2}`, [v1], "RAW");
      await remove(h, "Hack squat"); await drain(h); check("the removal follows its lift, and the other lift keeps its set", added(h) === "Leg curl,11,40", added(h)); }),
  ]);
  await job("removed on both phones", async on => {
    const a = await on(), r = await addNow(a, "Hack squat"), b = await on(a.sheet); a.state.mode = "offline"; await remove(a, "Hack squat");
    await remove(b, "Hack squat"); await drain(b); const r2 = await addNow(b, "Leg curl"); await logSet(b, "Leg curl", 40, 11); await drain(b); check("start: another lift has the row now", r2 === r, [r, r2]);
    a.state.mode = "ok"; await a.ev("flush().then(() => 1)"); await drain(a); check("a removal that waited does not erase the new lift", added(a) === "Leg curl,11,40", added(a)); });
  // from the attack reviews
  await Promise.all([
    job("the same lift twice", async on => {
      const h = await on(), r = await addNow(h, "Hack squat"); await logSet(h, "Hack squat", 80, 6); await drain(h); await addNow(h, "Hack squat"); await h.page.waitForTimeout(300); check("start: two rows of one lift", added(h) === "Hack squat,, Hack squat,6,80", added(h));
      await lose(h, '"values":[["","","","","",""]]', "after"); await remove(h, "Hack squat", r + 1); await h.page.waitForTimeout(600); await back(h); check("the empty one is removed, its answer is lost: the one with the set stays", added(h) === "Hack squat,6,80", added(h)); }),
    job("a superset whose partner is removed", async on => {
      const a = await on(), b = await on(a.sheet); a.state.mode = "offline"; await offAdd(a, "Hack squat"); await a.ev(`void addExercise("Cable fly", 3, "8-12", "1-2", [], ${await rowOf(a, "Hack squat")})`); await until(a, 'rows.some(x => x.added && x.plain === "Cable fly")', 15000); await a.page.waitForTimeout(400); await remove(a, "Cable fly"); await logSet(a, "Hack squat", 80, 6);
      await addNow(b, "Leg curl"); await logSet(b, "Leg curl", 40, 11); await drain(b); await back(a); check("two waiting lifts do not get into one row", added(a) === "Hack squat,6,80 Leg curl,11,40", added(a)); }),
    job("signal lost after the move", async on => {
      const [a] = await clash(on); await lose(a, "Hack squat", "before"); a.state.mode = "ok"; await a.ev("flush().then(() => 1)"); await logSet(a, "Hack squat", 80, 5, 1); await back(a); check("the next set goes to its own lift", added(a) === "Hack squat,6,80,5 Leg curl,11,40", added(a)); }),
  ]);
  await Promise.all([
    job("removed after the move", async on => { const [a] = await clash(on); await lose(a, "Hack squat", "before"); a.state.mode = "ok"; await a.ev("flush().then(() => 1)"); await remove(a, "Hack squat"); await back(a); check("the removal finds the moved lift", added(a) === "Leg curl,11,40", added(a)); }),
    job("a badge from the other phone", async on => { const a = await on(), r = await addNow(a, "Hack squat"); a.state.mode = "offline"; await remove(a, "Hack squat"); a.sheet.write(`Log!C${r}`, [["Hack squat [DS] (added)"]], "RAW"); await back(a); check("the lift is removed", added(a) === "", added(a)); }),
  ]);
  // from the second pair of reviewers
  const offRm = async a => { a.state.mode = "offline"; await offAdd(a, "Hack squat"); await remove(a, "Hack squat"); }, two = async (b, n, kg, r) => { await addNow(b, n); await logSet(b, n, kg, r); await drain(b); };
  await Promise.all([
    job("a set with no lift name", async on => { const h = await on(); h.sheet.write("Log!I399", [["9"]], "RAW"); h.sheet.write("Log!AD399", [["33"]], "RAW"); await h.ev("refresh(false).then(() => 1)"); await addNow(h, "Hack squat"); check("the lift does not take that row, and the set stays", added(h) === "Hack squat,, no name,9,33", added(h)); }),
    job("added and removed with no signal", async on => { const a = await on(), b = await on(a.sheet); await offRm(a); await two(b, "Hack squat", 100, 8); await back(a); check("the same lift of the other phone stays", added(a) === "Hack squat,8,100", added(a)); }),
    job("the same, on another row", async on => { const a = await on(), b = await on(a.sheet); await offRm(a); await two(b, "Leg curl", 40, 11); await two(b, "Hack squat", 100, 8); await back(a); check("both lifts of the other phone stay", added(a) === "Hack squat,8,100 Leg curl,11,40", added(a)); }),
  ]);
  await Promise.all([
    job("removed with a set of its own", async on => { const a = await on(), b = await on(a.sheet); a.state.mode = "offline"; await offAdd(a, "Hack squat"); await logSet(a, "Hack squat", 80, 6); await remove(a, "Hack squat"); await offAdd(a, "Pec deck"); await logSet(a, "Pec deck", 30, 12); await two(b, "Leg curl", 40, 11); await two(b, "Hack squat", 100, 8); await back(a); check("three lifts, each with its own set", added(a) === "Hack squat,8,100 Leg curl,11,40 Pec deck,12,30", added(a)); }),
    job("a removed superset lift", async on => { const a = await on(), r = await addNow(a, "Hack squat"); a.state.mode = "offline"; await a.ev(`void addExercise("Cable fly", 3, "8-12", "1-2", [], ${r})`); await until(a, 'rows.some(x => x.added && x.plain === "Cable fly")', 15000); await a.page.waitForTimeout(400); await remove(a, "Cable fly"); await logSet(a, "Hack squat", 80, 6); await back(a);
      check("the partner's name and set reach the sheet", added(a) === "Hack squat,6,80" && /\(SS-/.test(cells(a, r)[2]), [added(a), cells(a, r)[2]]); }),
    job("a removed set does not come back", async on => { const a = await on(), b = await on(a.sheet), put = async (h, n, kg, r) => { await h.ev(`(x => { x.load = "${kg}"; Object.assign(x.s[0], { reps: "${r}", rir: "2", load: "${kg}" }); void writeLog(x, "sets"); return 1; })(rows.find(x => x.added && x.plain === "${n}"))`); await h.page.waitForTimeout(250); };
      await addNow(a, "Hack squat"); await a.ev("(t => { const now = performance.now.bind(performance), later = setTimeout; performance.now = () => t + (now() - t) / 5; window.__chk = []; window.setTimeout = (f, ...z) => String(f).includes('logCheck') ? (__chk.push(f), 0) : later(f, ...z); return 1; })(performance.now())");   // the check after a saved set runs when this test says so, and inside its 20 s
      await put(a, "Hack squat", 80, 6); await drain(a); await remove(a, "Hack squat"); await drain(a); a.state.mode = "offline"; await offAdd(a, "Pec deck"); await put(a, "Pec deck", 30, 12); await b.ev("refresh(false).then(() => 1)"); await addNow(b, "Leg curl"); await put(b, "Leg curl", 40, 11); await drain(b); await back(a); await a.ev("(__chk.splice(0).forEach(f => f()), 1)"); await a.page.waitForTimeout(1500); await drain(a);
      check("the other phone's lift has only its own set", added(a) === "Leg curl,11,40 Pec deck,12,30", added(a)); }),
  ]);
  await Promise.all([
    job("a badge on the same lift", async on => { const a = await on(), b = await on(a.sheet); a.state.mode = "offline"; await offAdd(a, "Hack squat"); await logSet(a, "Hack squat", 80, 6); await addNow(b, "Leg curl"); const r = await addNow(b, "Hack squat"); await b.ev('void setMods(rows.find(x => x.added && x.plain === "Hack squat"), ["DS"]), 1'); await b.page.waitForTimeout(400); await logSet(b, "Hack squat", 100, 8); await drain(b); const was = cells(b, r)[2]; await back(a);
      check("the badge and both sets stay", /\[DS\]/.test(was) && cells(a, r)[2] === was && /^Hack squat,8,100,6 Leg curl,,$/.test(added(a)), [was, cells(a, r)[2], added(a)]); }),
    job("the order of the day", async on => { const [a] = await clash(on); const ord = () => a.ev("dayRows(week, day).map(x => x.plain).join()"); await a.ev('(() => { const h = rows.find(x => x.added && x.plain === "Hack squat").r, all = {}; all[week + "|" + day] = [h, ...dayRows(week, day).map(x => x.r).filter(r => r !== h)]; ls.set("gl.order", all); render(); return 1; })()'); const was = await ord(); await back(a); const now = await ord(); check("a lift that moves keeps its place in the day", /^Hack squat/.test(was) && /^Hack squat/.test(now), [was, now]); }),
  ]);
  await job("a removed superset lift and a second window", async on => { const a = await on(), r = await addNow(a, "Hack squat"), p2 = await a.page.context().newPage(); await p2.goto("http://gn.test/#train"); await p2.waitForTimeout(2500); a.state.mode = "offline"; await a.ev(`void addExercise("Cable fly", 3, "8-12", "1-2", [], ${r})`); await until(a, 'rows.some(x => x.added && x.plain === "Cable fly")', 15000); await p2.waitForTimeout(800); await remove(a, "Cable fly");
    a.state.mode = "ok"; await p2.evaluate(() => window.__ev("void flush(), 1")); await p2.waitForTimeout(1500); await back(a); check("the second window does not send the removed lift", added(a) === "Hack squat,," && /\(SS-/.test(cells(a, r)[2]), [added(a), cells(a, r)[2]]); });
  await job("two windows", async on => { const [a] = await clash(on), p2 = await a.page.context().newPage(); await p2.goto("http://gn.test/#train"); await p2.waitForTimeout(2500); const w = { page: p2, sheet: a.sheet, state: a.state, ev: s => p2.evaluate(x => window.__ev(x), s) };
    await lose(a, "Hack squat", "after"); a.state.mode = "ok"; await a.ev("flush().then(() => 1)"); a.state.mode = "ok"; await w.ev("void flush(), 1"); await drain(w); await p2.waitForTimeout(1200); await back(a); check("one window moved the lift, the other sends it: it is not doubled", added(a) === "Hack squat,6,80 Leg curl,11,40", added(a)); });
})();
