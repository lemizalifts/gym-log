/* 28 Dec: each block has its own body measurements (Kyle 13:10). The checkpoints of a new block held the readings of the last block, so the
   first new reading went over an old one. The Tape tab is now copied to "Block n Tape" and its readings are emptied with the Log. */
const { open, check, until, rested } = require("../lib.js");
const O = { now: "2026-12-21T09:00:00", hash: "#train", token: true, sheet: true };
const drain = h => until(h, "!saving.size && !queue.length", 20000);
const PLAN = { weeks: Array.from({ length: 9 }, (_, i) => ({ w: i + 1, deload: false, sessions: [0, 1, 2].map(s => ({ name: "Day " + (s + 1), ex: ["Zercher squat", "Kroc row", "Larsen press"].map(x => ({ name: x + (s ? " " + "BC"[s - 1] : ""), sets: 3, reps: "8-12", rir: "1-2" })) })) })) };
const newBlock = async a => { await a.ev("location.hash = '#plan/build', 1"); await a.page.waitForTimeout(800);
  await a.plan(`(async p => { await nbReady(planClean(p), (await nbMeta()).last); nb.date = "2026-12-21"; await nbGo(); return 1; })(${JSON.stringify(PLAN)})`); await until(a, "nb.st === 'done' || (nb.st === '' && nb.msg)", 60000); await drain(a); return a.ev("nb.st + nb.msg"); };
const put = (h, v) => h.ev(`(openTape(), (() => { const i = document.querySelector("#tapesheet .tape input"), had = i.value; i.value = "${v}"; i.dispatchEvent(new Event("input", { bubbles: true })); document.querySelector("#tapesheet [data-act=tapesave]").click(); return [tapeWeek, had].join(); })())`);
const readings = (h, tab) => (h.sheet.read(`${tab}!A5:H200`) || []).filter(v => +v[3]).map(v => [v[0], v[2], v[3]].join());
const start = async () => { const h = await open(O); await rested(h); h.sheet.write("Daily!A6", [["10 Dec 26"]], "USER_ENTERED"); return h; };
const job = async (name, f) => { const hs = []; try { hs.push(await start()); await f(hs[0], hs); } catch (e) { check(name + ": the steps ran", false, String(e).slice(0, 400)); } const e = hs.flatMap(h => h.errs).slice(0, 3); check(name + ": no error in the page", !e.length, e); for (const h of hs) await h.browser.close(); };

(async () => {
  await Promise.all([
    job("one phone", async a => {
      const wk = (await a.ev("openTape(), tapeWeek")); await put(a, 85); await drain(a); const old = readings(a, "Tape"), names = a.sheet.read("Tape!A5:C200").map(v => [v[0], v[2]].join());
      check("the block starts", /^done/.test(await newBlock(a)));
      check("the old readings are in the tab of the last block", old.length && readings(a, "'Block 1 Tape'").join("|") === old.join("|"), [old, readings(a, "'Block 1 Tape'")]);
      check("the new block has no readings", !readings(a, "Tape").length, readings(a, "Tape"));
      check("the checkpoints and the sites stay", a.sheet.read("Tape!A5:C200").map(v => [v[0], v[2]].join()).join("|") === names.join("|"));
      const two = await put(a, 80); await drain(a); check("the first box of the new block is empty and takes the new reading", /,$/.test(two) && /,80$/.test(readings(a, "Tape").join("|")) && readings(a, "'Block 1 Tape'").join("|") === old.join("|"), [wk, two, readings(a, "Tape")]); }),
    job("two phones", async (a, hs) => {
      const b = await open({ ...O, sheet: a.sheet }); hs.push(b); await rested(b); b.state.mode = "offline"; await put(b, 91); await b.page.waitForTimeout(500);
      await newBlock(a); b.state.mode = "ok"; await b.ev("void flush(), 1"); await drain(b); await b.page.waitForTimeout(2000);
      const p = await b.ev("parked().map(p => p.data.map(d => d.range).join(' ')).join(' | ')"); check("a reading that waited for the last block stays out of the new one and is kept", !readings(a, "Tape").length && /Tape!D\d/.test(p), [readings(a, "Tape"), p]); }),
  ]);
  const failWrite = h => { let n = 1; return h.page.route("**/values:batchUpdate*", rt => n && (rt.request().postData() || "").includes("Program!A5:AM45") ? (n = 0, rt.fulfill({ status: 403, contentType: "application/json", body: '{"error":{"code":403,"message":"x"}}' })) : rt.fallback()); };
  const weights = (h, tab) => (h.sheet.read(`${tab}!I6:I177`) || []).map(v => v[0]).filter(Boolean).join(), tabs = h => [...h.sheet.tabs.keys()].filter(t => /Block/.test(t));
  await Promise.all([
    job("a second press", async a => {
      await failWrite(a); await put(a, 85); await drain(a); const one = await newBlock(a); await put(a, 88); await a.ev("(setTodayWeight(84.4), 1)"); await drain(a); check("start: the first press stopped after the copies", !/^done/.test(one) && a.sheet.tabs.has("Block 1 Tape"), one);
      const two = await newBlock(a); check("the second press starts the block", /^done/.test(two), two); check("what was saved between the two is in the last block", /,88$/.test(readings(a, "'Block 1 Tape'").join("|")) && weights(a, "'Block 1 Daily'") === "84.4" && !readings(a, "Tape").length && !weights(a, "Daily"), [readings(a, "'Block 1 Tape'"), weights(a, "'Block 1 Daily'")]);
      check("the older copies are kept, and the block is not copied twice", tabs(a).filter(t => /^Block 1 (Tape|Daily) \(old/.test(t)).length === 2 && !a.sheet.tabs.has("Block 2 Log"), tabs(a)); }),
    job("the copies of an older version", async a => { await failWrite(a); await put(a, 85); await drain(a); await newBlock(a); a.sheet.tabs.delete("Block 1 Tape"); const n = await newBlock(a); check("a copy that is missing is made", /^done/.test(n) && readings(a, "'Block 1 Tape'").some(v => /,85$/.test(v)) && !readings(a, "Tape").length && !a.sheet.tabs.has("Block 2 Log"), [n, tabs(a)]); }),
    job("another phone saves while the copies are made", async (a, hs) => { const b = await open({ ...O, sheet: a.sheet }); hs.push(b); await rested(b); let d = 0; await a.page.route("**:batchUpdate*", async rt => { if (!d && (rt.request().postData() || "").includes("deleteDimension")) { d = 1; await put(b, 91); await b.ev("(setTodayWeight(84), 1)"); await drain(b); } return rt.fallback(); });
      const one = await newBlock(a); check("nothing is cleared, and the app says so", !/^done/.test(one) && readings(a, "Tape").length === 1 && weights(a, "Daily") === "84", [one, readings(a, "Tape"), weights(a, "Daily")]); const two = await newBlock(a); check("the next press takes it along", /^done/.test(two) && readings(a, "'Block 1 Tape'").length === 1 && weights(a, "'Block 1 Daily'") === "84", [two, tabs(a)]); }),
  ]);
})();
