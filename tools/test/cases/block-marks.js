// The marks on the phone (finished, short session, lift order, "Not today") belong to one block of one sheet. A new block, started here or on another phone, and another sheet start without them
const { open, check, until, rested } = require("../lib.js"), { FakeSheet } = require("../monkey-sheet.js"), fs = require("fs"), path = require("path");
const O = { now: "2026-12-21T09:00:00", hash: "#train", token: true, sheet: true };
const MARK = `(ls.set("gl.fin", { "1|D1": 1 }), ls.set("gl.mode", { "1|D1": { energy: 60, lpd: true } }), ls.set("gl.order", { "1|D1": [9, 8] }), ls.set("gl.skip.3", ["I"]), ls.set("gl.skip.40", ["AZ"]), 1)`;
const LEFT = `Object.keys(localStorage).filter(k => /^gl\\.(fin|mode|order|skip\\..*)$/.test(k)).sort().join()`, ALL = "gl.fin,gl.mode,gl.order,gl.skip.3,gl.skip.40";
const drain = h => until(h, "!saving.size && !queue.length", 15000), read = async h => { await h.ev("refresh(true).then(() => 1)"); await rested(h); };
const PLAN = { weeks: Array.from({ length: 9 }, (_, i) => ({ w: i + 1, deload: false, sessions: [0, 1, 2].map(s => ({ name: "Day " + (s + 1), ex: ["Zercher squat", "Kroc row", "Larsen press"].map(x => ({ name: x + (s ? " " + "BC"[s - 1] : ""), sets: 3, reps: "8-12", rir: "1-2" })) })) })) };
const newBlock = async h => { await h.ev("location.hash = '#plan/build', 1"); await h.page.waitForTimeout(600);
  await h.plan(`(async p => { nb.st = ""; await nbReady(planClean(p), (await nbMeta()).last); nb.date = "2026-12-21"; await nbGo(); return 1; })(${JSON.stringify(PLAN)})`); return until(h, "nb.st === 'done' && !saving.size && !queue.length", 60000); };
const twoPhones = async () => {
  const a = await open(O); await rested(a); const b = await open({ ...O, sheet: a.sheet }); await rested(b); await a.ev(MARK); await b.ev(MARK);
  await read(b); check("the same block: a read keeps the marks", await b.ev(LEFT) === ALL, await b.ev(LEFT));
  check("phone A starts a new block on the same date", await newBlock(a)); check("phone A: no mark is left", await a.ev(LEFT) === "", await a.ev(LEFT));
  await a.ev(MARK); await read(a); check("phone A: marks made in the new block stay", await a.ev(LEFT) === ALL, await a.ev(LEFT));
  await b.ev("refresh(true).then(() => 1)"); check("phone B reads the new block: no mark is left", await until(b, LEFT + ' === ""', 10000), await b.ev(LEFT));
  await b.ev("week = 1, day = 'D1', location.hash = '#train', render(), 1"); const sets = await b.ev("dayRows(1, 'D1').map(x => x.sets)"); check("phone B: day 1 has all its sets", sets + "" === "3,3,3", sets);
  await b.ev(`(x => { x.load = "60"; x.s[0] = { reps: "11", rir: "2", load: "60", split: "", part: "", side: "", v: "" }; return writeLog(x, "sets").then(() => 1); })(dayRows(1, "D1")[0])`); await drain(b);
  check("phone B: after one set the session is not finished", !await b.ev("sessFinished(1, 'D1')")); check("phone B: weight is asked again", !await b.ev("skippedF(3, 'I')"));
  await b.ev(MARK); await b.page.reload(); await until(b, "!!D && rows.length && setTab"); await b.ev("refresh(true).then(() => 1)"); check("phone B: marks made in the new block stay after a restart", await b.ev(LEFT) === ALL, await b.ev(LEFT));
  await b.ev("(settings.lastBlock = null, digest(), 1)"); check("an older window of the app does not clear the marks of the newer block", await b.ev(LEFT) === ALL, await b.ev(LEFT));
  check("no errors, two phones", !a.errs.length && !b.errs.length, [...a.errs, ...b.errs].slice(0, 3)); await a.browser.close(); await b.browser.close();
};
const otherSheet = async () => {
  const seed = () => new FakeSheet(JSON.parse(fs.readFileSync(path.join(__dirname, "../seed.json")))), ID = "1OTHERsheet_abcdefghijklmnopqrstuvwxyz012345", OWN = "1OWNsheet_abcdefghijklmnopqrstuvwxyz0123456", S = { [OWN]: seed(), [ID]: seed() };
  const h = await open({ ...O, sheet: false, settings: { sheetId: OWN }, google: async (route, u) => { const q = route.request(), s = S[(/(?:spreadsheets|files)\/([-\w]+)/.exec(q.url()) || [])[1]], r = s && s.handle(q.method(), q.url(), q.postData()); return r ? route.fulfill({ status: r.status, contentType: "application/json", body: JSON.stringify(r.body) }) : route.abort(); } });
  await rested(h); await h.ev(MARK); await h.ev("location.hash = '#me', meApiLoad().then(() => 1)"); await until(h, "!!document.querySelector('#pSheet')");
  const use = id => h.page.evaluate(v => { const i = document.querySelector("#pSheet"); i.value = v; i.dispatchEvent(new Event("change", { bubbles: true })); }, id);
  h.page.on("dialog", d => d.accept());
  await use(ID); check("the other sheet opens", await until(h, `D && D.sid === "${ID}"`)); check("another sheet: no mark is left", await until(h, LEFT + ' === ""', 5000), await h.ev(LEFT));
  await rested(h); await h.ev(MARK); await use("1NOSUCHsheet_abcdefghijklmnopqrstuvwxyz01234"); await until(h, "settings.sheetId.startsWith('1NO')"); await h.page.waitForTimeout(1500); await h.ev("(digest(), 1)"); check("a sheet that does not open: the marks stay", await h.ev(LEFT) === ALL, await h.ev(LEFT));
  await use(ID); await until(h, `settings.sheetId === "${ID}"`); await h.page.waitForTimeout(1500); check("back on the sheet that works: the marks stay", await h.ev(LEFT) === ALL, await h.ev(LEFT));
  check("no errors, two sheets", !h.errs.length, h.errs.slice(0, 3));
  await h.browser.close();
};
Promise.all([twoPhones(), otherSheet()]).catch(e => { check("the test ran", false, String(e).slice(0, 400)); process.exit(1); });
