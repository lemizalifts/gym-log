// The marks on the phone (finished, short session, lift order, "Not today") belong to one block of one sheet: a new block or another sheet starts without them, and nothing else takes them away
const { open, check, until, rested } = require("../lib.js"), { FakeSheet } = require("../monkey-sheet.js"), fs = require("fs"), path = require("path");
const O = { now: "2026-12-14T09:00:00", hash: "#train", token: true, sheet: true };
const MARK = `(ls.set("gl.fin", { "1|D1": 1 }), ls.set("gl.mode", { "1|D1": { energy: 60, lpd: true } }), ls.set("gl.order", { "1|D1": [9, 8] }), ls.set("gl.skip.3", ["I"]), ls.set("gl.skip.40", ["AZ"]), 1)`;
const LEFT = `Object.keys(localStorage).filter(k => /^gl\\.(fin|mode|order|skip\\..*)$/.test(k)).sort().join()`, ALL = "gl.fin,gl.mode,gl.order,gl.skip.3,gl.skip.40";
const drain = h => until(h, "!saving.size && !queue.length", 15000), read = async h => { await h.ev("refresh(true).then(() => 1)"); await rested(h); };
const PLAN = { weeks: Array.from({ length: 9 }, (_, i) => ({ w: i + 1, deload: false, sessions: [0, 1, 2].map(s => ({ name: "Day " + (s + 1), ex: ["Zercher squat", "Kroc row", "Larsen press"].map(x => ({ name: x + (s ? " " + "BC"[s - 1] : ""), sets: 3, reps: "8-12", rir: "1-2" })) })) })) };
const newBlock = async h => { await h.ev("location.hash = '#plan/build', 1"); await h.page.waitForTimeout(600);
  await h.plan(`(async p => { nb.st = ""; await nbReady(planClean(p), (await nbMeta()).last); nb.date = "${await h.ev("isoOf(start)")}"; await nbGo(); return 1; })(${JSON.stringify(PLAN)})`); return until(h, "nb.st === 'done' && !saving.size && !queue.length", 20000); };
const YDAY = "2026-12-13T18:00", set = (h, k, i = 0, at = "") => h.ev(`(x => { x.at = x.at || "${at}"; x.load = "60"; x.s[${k}] = { reps: "11", rir: "2", load: "60", split: "", part: "", side: "", v: "" }; return writeLog(x, "sets").then(() => 1); })(dayRows(1, "D1")[${i}])`);
const stays = async (h, name) => check(name + ": the marks stay", await h.ev(LEFT) === ALL, await h.ev(LEFT)), gone = async (h, name) => check(name + ": no mark is left", await h.ev(LEFT) === "", await h.ev(LEFT));
const twoPhones = async () => {
  const a = await open(O); await rested(a); const b = await open({ ...O, sheet: a.sheet }); await rested(b); await a.ev(MARK); await b.ev(MARK);
  await Promise.all([set(b, 0), b.ev("refresh(true).then(() => 1)")]); await drain(b); await read(b); await stays(b, "phone B reads while it saves the first set of the block");
  await a.page.clock.fastForward("00:05:00"); await set(a, 1); await drain(a); await read(b); await stays(b, "phone A, 5 minutes later, writes its own time over the only set of the session");
  await b.ev(`(x => { x.s.forEach(z => { z.reps = z.rir = ""; }); return writeLog(x, "sets").then(() => 1); })(dayRows(1, "D1")[0])`); await drain(b); await read(a); await stays(a, "phone B clears the only sets of the session");
  await set(a, 0, 1, YDAY); await drain(a); await read(b); await b.ev(`(x => { x.at = "2026-12-13T18:05"; return writeLog(x, "sets").then(() => 1); })(dayRows(1, "D1")[1])`); await drain(b); await read(a); await stays(a, "the only set of an earlier day has another time now");
  await set(b, 0, 2, YDAY); await drain(b); await read(a); await read(b); await stays(b, "two sets of an earlier day are in the block");
  check("phone A starts a new block on the same date", await newBlock(a)); await gone(a, "phone A"); await a.page.clock.fastForward("01:00:00"); await a.ev(MARK); await set(a, 0); await drain(a); await read(a); await stays(a, "phone A, marks made in the new block");
  await b.ev("refresh(true).then(() => 1)"); await gone(b, "phone B reads the new block, and phone A already has a set in it");
  await b.ev("week = 1, day = 'D1', location.hash = '#train', render(), 1"); const sets = await b.ev("dayRows(1, 'D1').map(x => x.sets)"); check("phone B: day 1 has all its sets", sets + "" === "3,3,3", sets);
  await set(b, 0, 1); await drain(b); check("phone B: after one set the session is not finished", !await b.ev("sessFinished(1, 'D1')")); check("phone B: weight is asked again", !await b.ev("skippedF(3, 'I')"));
  await b.ev(MARK); await b.page.reload(); await until(b, "!!D && rows.length && setTab"); await b.ev("refresh(true).then(() => 1)"); await stays(b, "phone B, marks made in the new block, after a restart");
  check("no errors, two phones", !a.errs.length && !b.errs.length, [...a.errs, ...b.errs].slice(0, 3)); await a.browser.close(); await b.browser.close();
};
const otherSheet = async () => {
  const seed = () => new FakeSheet(JSON.parse(fs.readFileSync(path.join(__dirname, "../seed.json")))), OWN = "1OWNsheet_abcdefghijklmnopqrstuvwxyz0123456", ID = "1OTHERsheet_abcdefghijklmnopqrstuvwxyz012345", S = { [OWN]: seed(), [ID]: seed() };
  const h = await open({ ...O, sheet: false, settings: { sheetId: OWN }, google: async (route, u) => { const q = route.request(), s = S[(/(?:spreadsheets|files)\/([-\w]+)/.exec(q.url()) || [])[1]], r = s && s.handle(q.method(), q.url(), q.postData()); return r ? route.fulfill({ status: r.status, contentType: "application/json", body: JSON.stringify(r.body) }) : route.abort(); } });
  h.page.on("dialog", d => d.accept()); await rested(h); await h.ev(MARK); await set(h, 0, 0, YDAY); await set(h, 0, 1, YDAY); await drain(h);
  await h.ev(`(ls.set("gl.cview", { id: "${ID}", name: "Lifter", who: "Lifter", at: Date.now() }), cvReload().then(() => 1))`); await h.ev("cvExit().then(() => 1)"); await stays(h, "a look at a lifter's sheet in coach view");
  await h.ev(`(ls.set("gl.cview", { id: "${ID}", name: "Lifter", who: "Lifter", at: Date.now() }), 1)`); await h.page.reload(); await until(h, `!!D && D.sid === "${ID}"`); await h.ev("cvExit().then(() => 1)"); await stays(h, "coach view with a restart in it"); await h.ev("refresh(true).then(() => 1)"); await stays(h, "the next read after coach view");
  await h.ev("location.hash = '#me', meApiLoad().then(() => 1)"); await until(h, "!!document.querySelector('#pSheet')"); await drain(h);
  await h.page.evaluate(v => { const i = document.querySelector("#pSheet"); i.value = v; i.dispatchEvent(new Event("change", { bubbles: true })); }, ID);
  check("the other sheet opens", await until(h, `D && D.sid === "${ID}"`)); await gone(h, "another sheet"); check("no errors, two sheets", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
};
Promise.all([twoPhones(), otherSheet()]).catch(e => { check("the test ran", false, String(e).slice(0, 400)); process.exit(1); });
