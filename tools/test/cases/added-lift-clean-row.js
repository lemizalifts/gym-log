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
const show = async (h, n) => { await h.ev(`(x => { curEx = slideIx(dayRows(week, day), x); trMore.add(x.r); trTools.add(x.r); render(); return 1; })(rows.find(x => x.added && x.plain === ${JSON.stringify(n)}))`); await h.page.waitForTimeout(400); };
const C = n => `.card:has(.h2btn:text-is("${n}")) `;
const remove = async (h, n) => { await show(h, n); const b = C(n) + "[data-a=remove]"; await h.page.click(b); await h.page.waitForTimeout(700); await h.page.click(b); await h.page.waitForTimeout(400); };
const logSet = async (h, n, kg, reps) => { await show(h, n); const s = C(n) + '.set[data-k="0"] '; await h.page.fill(C(n) + "[data-a=load]", String(kg)); await h.page.fill(s + "[data-a=reps]", String(reps)); await h.page.click(s + '.rir button[data-v="2"]'); await h.page.click(s + "[data-a=save]"); await h.page.waitForTimeout(400); };
// what the added rows of the sheet hold: lift, reps and load of set 1
const added = h => (h.sheet.read("Log!A5:AV700") || []).filter(v => /\(added\)/.test(v[2] || "") || (!v[2] && v[8])).map(v => [v[26] || v[2] || "no name", v[8] || "", v[29] || ""].join()).sort().join(" ");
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
})();
