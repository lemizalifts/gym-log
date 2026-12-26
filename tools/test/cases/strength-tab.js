/* Train › Strength is a section of its own (Kyle 22 Dec, page SL2 = A): only the lifts the person adds, planned as % of max, kept in the
   sheet's "Strength" tab. Muscle numbers never see them; Progress › SBD does. For someone who does not use Strength, that page stays as it was. */
const { open, check, pass } = require("../lib.js"), { make } = require("../fakesheet.js"), fs = require("fs"), path = require("path");
const LS = { "gl.holdDone": 1, "gl.trHoldHint": 1, "gl.privacySeen": "2099-01-01" }, NOW = "2026-12-22T16:00:00";
// str: {} = a person who tapped Strength once, so Train opens on the section (#697: someone who never did opens on Muscle, train-goal-not-strength.js)
const SET = x => Object.assign({ styles: ["power"], goals: ["muscle"], exp: "3plus", trMode: "str", str: {}, gymSkip: "2099-01-01", pl: { date: "", name: "", goal: {}, start: { squat: 170, bench: 150, deadlift: 240 } } }, x);
const row = (d, l, p, m, f, ...s) => [d, l, p, String(m), f, "", "", ...s.map(String)];
const seed = () => JSON.parse(fs.readFileSync(path.join(__dirname, "..", "seed.json")));
const wait = (h, t = 500) => pass(h, t), txt = (h, q) => h.page.evaluate(q => (document.querySelector(q) || {}).innerText || "", q);
const add = async (h, l, w) => { await h.page.click(".stw [data-st=open]"); await h.page.click(`[data-st=pl][data-v="${l}"]`); if (w) await h.page.click("[data-st=pw][data-v=every]"); await h.page.click("[data-st=add]"); await wait(h, 150); };
const type = async (h, k, kg, rp) => { await h.page.fill(`[data-k="${k}"] [data-f=kg]`, kg); await h.page.fill(`[data-k="${k}"] [data-f=rp]`, rp); await h.page.click(`[data-k="${k}"] [data-st=save]`); await wait(h, 150); };
const ONLY = process.argv[2];
// four case files run this, because as one file it took over the runner's 300 s limit: the parts before "day", "day" to "same", "miss", "top" and later
const THIRD = +process.env.ST_PART || 0, STARTS = ["day", "miss", "top"]; let at3 = 0;
const part = async (n, f) => { if (n === STARTS[at3]) at3++; if (ONLY ? ONLY === n : THIRD === at3) await f(); };
(async () => {
  await part("own", async () => {
    const h = await open({ fast: true, now: NOW, hash: "#train", ls: LS, settings: SET() }); await wait(h, 900);
    check("Strength opens empty, with no exercise of the muscle plan", await h.page.evaluate(() => !document.querySelector("#deck, .card[data-i]")) && /No strength lifts today/i.test(await txt(h, "#view")), (await txt(h, "#view")).slice(0, 60));
    await add(h, "Bench press");
    const v = await h.page.evaluate(() => [...document.querySelectorAll(".st-se[data-k]")].map(r => [r.querySelector(".st-pt").textContent, ...[...r.querySelectorAll("input")].map(i => i.value)].join(" ")));
    check("week 1 of 4 at 85%, then 2 back-offs at 80%", JSON.stringify(v) === '["85% 127.5 5","80% 120 5","80% 120 5"]', v);
    await h.ev('(settings.trMode = "lift", render(), 1)'); await wait(h);
    check("Muscle shows the plan and no strength lift", await h.page.evaluate(() => !document.querySelector(".stw")) && await h.page.evaluate(() => !!document.querySelector("#deck, .sdone, .empty")));
    check("no page errors", !h.errs.length, h.errs); await h.browser.close();
  });
  await part("muscle", async () => {   // every muscle number is the same with and without strength rows
    const read = async str => { const h = await open({ fast: true, now: NOW, hash: "#today", ls: LS, settings: SET({ trMode: "lift" }), mut: D => { if (str) D.str = [row("2026-12-15", "Bench press", "yes", 150, "Hard", 140, 2, 150, 1), row("2026-12-22", "Squat", "", 170, "", 150, 3, 135, 5, 135, 5)]; } }); await wait(h, 700);
      const o = {}; for (const r of ["#today", "#train", "#plan/week", "#progress/overview", "#progress/strength", "#progress/review"]) { await h.ev(`(location.hash = "${r}", 1)`); await wait(h, 700); o[r] = await h.page.evaluate(() => document.querySelector("#view").innerText.replace(/\d+:\d\d/g, "")); }
      o.coach = await h.ev('JSON.stringify(rows.filter(x => x.week === 2).map(x => { const c = coach(x); return [c.load, c.reps, c.why]; }))'); await h.browser.close(); return o; };
    const [a, b] = [await read(false), await read(true)];
    for (const k in a) check(`${k}: same with and without strength sets`, a[k] === b[k], a[k] === b[k] ? undefined : [...a[k]].findIndex((c, i) => c !== b[k][i]) + " " + b[k].slice(Math.max(0, [...a[k]].findIndex((c, i) => c !== b[k][i]) - 40), [...a[k]].findIndex((c, i) => c !== b[k][i]) + 60));
  });
  await part("sheet", async () => {
    const sheet = make(seed()), h = await open({ fast: true, now: NOW, hash: "#train", ls: LS, token: true, settings: SET(), google: sheet.handler }); await wait(h, 1500);
    await add(h, "Bench press");
    await h.page.click('[data-k="0"] [data-st=save]'); await h.page.click('[data-k="1"] [data-st=save]'); await h.page.click('[data-k="2"] [data-st=save]'); await h.page.click('[data-st=feel][data-v="Hard"]'); await wait(h, 2500);
    const T = () => (sheet.tabs["Strength log"] || { rows: [] }).rows.filter(r => r.some(v => v !== ""));
    check("the first save makes the Strength tab with a header", (T()[0] || []).slice(0, 5).join() === "Date,Lift,Paused,Max kg,Felt", (T()[0] || []).slice(0, 9));
    check("3 fast saves and a feel tap are one row, nothing lost", T().length === 2 && T()[1].slice(0, 5).join() === "2026-12-22,Bench press,yes,150,Hard" && T()[1].slice(7, 13).join() === "127.5,5,120,5,120,5", T().slice(1));
    check("nothing was written to Log", !sheet.writes.flat().some(d => /^Log!/.test(d.range) && !/^Log!AT4/.test(d.range)), sheet.writes.flat().map(d => d.range).filter(r => /^Log/.test(r)));
    // a PC moves the row, a second phone adds one
    sheet.insertRows("Strength log", 2, 2); sheet.set("Strength log", 2, 0, "2026-12-21"); sheet.set("Strength log", 2, 1, "Squat"); sheet.set("Strength log", 2, 7, "100"); sheet.set("Strength log", 2, 8, "5");
    await add(h, "Squat"); await h.page.click('[data-k="0"] [data-st=save]'); await wait(h, 1500);
    await h.page.click('.st-strip [data-v="Bench press"]'); await type(h, 1, "117.5", "6"); await wait(h, 1500);
    const B = T().filter(r => r[1] === "Bench press"), Q = T().filter(r => r[1] === "Squat");
    check("a moved row is found again by its date and lift", B.length === 1 && B[0].slice(7, 13).join() === "127.5,5,117.5,6,120,5", B);
    check("the other phone's row stays", Q.length === 2 && Q.some(r => r[0] === "2026-12-21" && r[7] === "100"), Q);
    // no signal: stays on the phone over a reload, then goes
    sheet.mode = "offline"; await type(h, 2, "110", "8"); await wait(h, 600); await h.page.reload(); await wait(h, 1500);
    check("no signal: the set is still there after a reload", await h.page.inputValue('[data-k="2"] [data-f=kg]').catch(() => "") === "110" || /110/.test(await h.ev("JSON.stringify(D.str)")), await h.ev("JSON.stringify(D.str)"));
    sheet.mode = "ok"; await h.ev("(loadStr(), 1)"); await wait(h, 2500);
    check("and reaches the sheet when the signal is back", T().find(r => r[1] === "Bench press").slice(11, 13).join() === "110,8" && !(await h.ev("strPend().length")), T());
    await h.page.click('.st-strip [data-v="Squat"]'); await h.page.click("[data-st=off]"); await h.page.click("[data-st=off]"); await wait(h, 1500);
    check("take off today asks first, then clears that row only", T().filter(r => r[1] === "Squat").length === 1 && T().some(r => r[1] === "Bench press"), T().map(r => r.slice(0, 2)));
    check("no page errors", !h.errs.length, h.errs); await h.browser.close();
  });
  await part("sbd", async () => {
    const wk = async (now, str) => { const h = await open({ fast: true, now, hash: "#progress/pl", vp: [1280, 900], ls: LS, settings: SET(), mut: D => { D.str = str; } }); await wait(h, 1300); const t = [await txt(h, ".plhome .plnow"), await txt(h, ".plstr")]; check("no page errors", !h.errs.length, h.errs); await h.browser.close(); return t.map(x => x.replace(/\s+/g, " ")); };
    const B = d => row(d, "Bench press", "yes", 150, "As planned", 127.5, 5, 120, 5);
    const w1 = await wk("2026-12-22T16:00:00", []), w3 = await wk("2027-01-05T16:00:00", [B("2026-12-22"), B("2026-12-29")]), w5 = await wk("2027-01-19T16:00:00", ["2026-12-22", "2026-12-29", "2027-01-05", "2027-01-12"].map(B)), gap = await wk("2027-02-16T16:00:00", [B("2026-12-22"), B("2026-12-29")]);
    check("SBD: week 1 of 4 before any set", /week 1 of 4/i.test(w1[0]) && /127\.5 × 5/.test(w1[0]), w1);
    check("SBD: the week moves on with no meet date", /week 3 of 4/i.test(w3[0]) && /140 × 2/.test(w3[0]), w3);
    check("SBD: week 4 is followed by week 1", /week 1 of 4/i.test(w5[0]), w5);
    check("SBD: more than 3 weeks away starts again", /week 1 of 4/i.test(gap[0]), gap);
    const up = await wk(NOW, [row("2026-12-22", "Bench press", "yes", 150, "Easy", 155, 1)]), tng = await wk(NOW, [row("2026-12-22", "Bench press", "no", 150, "Easy", 170, 1)]);
    check("a paused single over the max raises the SBD max", /went from 150 to 155/.test(up[1]) && /1 of 3/.test(up[1]), up);
    check("bench that was not paused does not", /not paused/.test(tng[1]), tng);
    const e = await wk("2026-12-29T16:00:00", [row("2026-12-22", "Bench press", "yes", 150, "Easy", 127.5, 5)]), m = await wk("2026-12-29T16:00:00", [row("2026-12-22", "Bench press", "yes", 150, "Missed", 145, 1, 155, 0)]);
    check("Easy: 2.5 kg more next week", /137\.5 × 3/.test(e[0]), e); check("a missed lift does not lower the max: 120 is 80% of 150", /120 × 5 80%/.test(m[0]), m);
    const h = await open({ fast: true, now: NOW, hash: "#progress/pl", ls: LS, settings: SET({ trMode: "lift" }) }); await wait(h, 1300); await h.page.click("[data-strgo]"); await wait(h, 900);
    check("Train on Strength opens that lift with the same set", /bench press/i.test(await txt(h, ".st-c h2")) && await h.page.inputValue('[data-k="0"] [data-f=kg]') === "127.5"); await h.browser.close();
  });
  await part("who", async () => {
    let h = await open({ fast: true, now: NOW, hash: "#train", ls: LS, settings: SET({ dob: "2011-05-05", ageOk: { band: "teen", guardian: true, at: "2026-12-18" } }) }); await wait(h, 900); await add(h, "Squat");
    check("under 18: 3 sets of 8 at about 70%, no heavy single", (await h.page.evaluate(() => [...document.querySelectorAll(".st-se[data-k] [data-f=rp]")].map(i => i.value).join())) === "8,8,8" && /70%|69%|71%/.test(await txt(h, ".st-pt")), await txt(h, ".st-c")); await h.browser.close();
    h = await open({ fast: true, now: NOW, hash: "#train", ls: LS, settings: SET({ goals: ["strength"], str: undefined }) }); await wait(h, 900);
    check("a strength plan from setup stays on Strength", await h.page.evaluate(() => !document.querySelector(".stw") && !!document.querySelector("#deck, .sdone, .empty"))); await h.browser.close();
    const sheet = make(seed()); h = await open({ fast: true, now: NOW, hash: "#train", ls: LS, token: true, settings: SET({ styles: ["pump"] }), google: sheet.handler }); await wait(h, 1500);
    check("someone without Strength: the add card, and no read of a Strength tab", /not in your plan/i.test(await txt(h, "#top")) && !sheet.reads.flat().some(r => /Strength/.test(r)));
    await h.page.click("[data-act=tradd]"); await wait(h, 900); check("adding Strength opens the empty section, not a copy of the plan", /No strength lifts today/i.test(await txt(h, "#view"))); check("no page errors", !h.errs.length, h.errs); await h.browser.close();
  });
  await part("silly", async () => {
    const h = await open({ fast: true, now: NOW, hash: "#train", vp: [320, 640], ls: LS, settings: SET() }); await wait(h, 900); await add(h, "Snatch", true);
    check("an Olympic lift with no max asks for a best and has empty sets", await h.page.isVisible("#stMax") && await h.page.inputValue('[data-k="0"] [data-f=kg]') === "");
    for (const [kg, rp] of [["", ""], ["abc", "3"], ["-50", "3"], ["99999", "3"], ["1e9", "3"], ["100", "abc"], ["100", "-1"], ["100", "2.5"], ["100", "999"], ["<img src=x onerror=alert(1)>", "1"], ["=1+1", "1"]]) { await type(h, 0, kg, rp); check(`refused: ${kg || "empty"} × ${rp || "empty"}`, !(await h.ev("strLive().length")) && !!(await txt(h, "#stmsg"))); }
    for (const v of ["", "0", "-5", "9999", "abc"]) { await h.page.fill("#stMax", v); await h.page.click("[data-st=max]"); await wait(h, 80); check(`best refused: ${v || "empty"}`, await h.page.isVisible("#stMax")); }
    await h.page.fill("#stMax", "82,5"); await h.page.click("[data-st=max]"); await wait(h, 150); await type(h, 0, "80,5", "1");
    check("a decimal comma is read", /80\.5/.test(await h.ev("JSON.stringify(D.str)")) && /98%/.test(await txt(h, ".st-pt")), await txt(h, ".st-pt"));
    await type(h, 1, "85", "0"); check("0 reps is a missed lift, saved", /85/.test(await h.ev("JSON.stringify(D.str)")));
    await h.page.fill('[data-k="1"] [data-f=rp]', ""); await h.page.fill('[data-k="1"] [data-f=kg]', ""); await h.page.click('[data-k="1"] [data-st=save]'); await wait(h, 150); check("both boxes empty clears a saved set", !/,85,0/.test(await h.ev("JSON.stringify(D.str)")), await h.ev("JSON.stringify(D.str)"));
    for (let i = 0; i < 9; i++) if (await h.page.$("[data-st=more]")) await h.page.click("[data-st=more]"); check("8 sets at most", await h.page.evaluate(() => document.querySelectorAll(".st-se[data-k]").length) === 8);
    await h.page.click("[data-st=never]"); await wait(h, 100); check("stop the weekly lift: still there today, no weekly entry", /snatch/i.test(await txt(h, ".st-c h2")) && !/Snatch/.test(await h.ev("JSON.stringify(settings.str.every)")));
    for (const bad of ['{"every":[1],"today":"x"}', '"x"', '{"today":{"d":"2026-12-22","l":"Squat"},"max":7,"every":{"2":["<b>",null]}}']) { await h.ev(`(settings.str = ${bad}, render(), 1)`); await wait(h, 100); }
    await h.ev('(D.str = [null, [], ["junk","Squat"], ["2026-12-22",""], ["2026-12-22","Squat","","x","?","","","a","b"]], render(), 1)'); await wait(h, 200);
    check("a damaged setting or sheet row does not stop the page", !h.errs.length && !!(await txt(h, ".stw")), h.errs); await h.browser.close();
  });
  await part("fit", async () => {
    for (const vp of [[320, 568], [330, 700], [390, 844], [1280, 800]]) { const h = await open({ fast: true, now: NOW, hash: "#train", vp, ls: LS, settings: SET(), mut: D => { D.str = [row("2026-12-15", "Bench press", "yes", 150, "", 150, 1)]; } }); await wait(h, 900);
      const fit = async n => check(`${vp[0]} px ${n}: nothing runs off the side`, await h.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll(".stw *")].every(e => { const r = e.getBoundingClientRect(); return !r.width || r.right <= innerWidth + 1; }))); await fit("empty");
      await h.page.click(".stw [data-st=open]"); await fit("picker"); await h.page.click('[data-st=pl][data-v="Clean and jerk"]'); await h.page.click("[data-st=add]"); await wait(h, 100); await fit("no max"); await add(h, "Bench press"); await h.page.click('[data-k="0"] [data-st=save]'); await wait(h, 200); await fit("card with feel");
      check(`${vp[0]} px: the Save button is not cut by its card`, await h.page.evaluate(() => [...document.querySelectorAll(".st-se[data-k]")].every(r => r.scrollWidth <= r.clientWidth + 1)));
      const small = await h.page.evaluate(() => [...document.querySelectorAll(".stw .st-b, .stw .st-fe button, .stw .st-v, .st-pz")].filter(e => { const r = e.getBoundingClientRect(); return r.height < 44; }).length); check(`${vp[0]} px: buttons and boxes are 44 px high or more`, small === 0, small);
      check("no page errors", !h.errs.length, h.errs); await h.browser.close(); }
  });
  // found by review, 22 Dec: how a save can be lost or land on the wrong row, and what the plan says near a meet and in a deload
  const HEAD = ["Date", "Lift", "Paused", "Max kg", "Felt", "Notes", "Done at", ...[1, 2, 3, 4, 5, 6, 7, 8].flatMap(k => [`S${k} kg`, `S${k} reps`])], TAB = "Strength log", DAY = { str: { every: { 2: ["Bench press"], 3: ["Bench press"] } } };
  const rowsIn = s => (s.tabs[TAB] || { rows: [] }).rows.slice(1).filter(r => r.some(v => v !== "")).map(r => r.join("|").replace(/\|+$/, ""));
  const live = async (rows, x = {}, wrap = g => g, more = {}, on = () => {}) => { const s = make(seed()); on(s); if (rows) s.tabs[TAB] = { r0: 1, rows: [HEAD, ...rows] }; const h = await open(Object.assign({ fast: true, now: NOW, hash: "#train", ls: LS, token: true, settings: SET(Object.assign({}, DAY, x)), google: wrap(s.handler) }, more)); await wait(h, 1800); return [s, h]; };
  const tap = (h, k) => h.page.click(`[data-k="${k}"] [data-st=save]`), ban = h => txt(h, "#banner"), slowRead = on => g => async (r, u) => { if (on.v && /Strength/.test(decodeURIComponent(u.search))) await new Promise(z => setTimeout(z, 1200)); return g(r, u); };
  await part("reopen", async () => {
    const [s, h] = await live([]); s.mode = "offline"; await tap(h, 0); await wait(h, 700);
    check("no signal: the banner counts the waiting set", /1\s+change is waiting for a signal/i.test(await ban(h)), await ban(h));
    await h.ev('(location.hash = "#today", 1)'); let q = ""; h.page.on("dialog", d => { q = d.message(); d.dismiss(); }); await h.ev("(signOutAll(), 1)"); await wait(h, 900);
    check("sign out says that a set is not in the sheet yet", /1 change is not in your sheet/i.test(q), q);
    s.mode = "ok"; await h.page.reload(); await wait(h, 2500);
    check("opened again on Today: the set goes to the sheet", rowsIn(s).length === 1 && !(await h.ev("strPend().length")), rowsIn(s)); check("no page errors", !h.errs.length, h.errs); await h.browser.close();
  });
  await part("auth", async () => {
    const [s, h] = await live([]); await h.page.evaluate(() => localStorage.setItem("gl.auth", JSON.stringify({ token: "t", exp: Date.now() - 1000 }))); await tap(h, 0); await wait(h, 700);
    check("a sign-in that ran out shows the sign-in button", /Sign in again and save/i.test(await ban(h)), await ban(h)); await h.browser.close();
    const [f, g] = await live([]); await g.page.evaluate(() => { Storage.prototype.setItem = () => { throw new Error("quota"); }; }); await tap(g, 0); await wait(g, 900);
    check("a phone with no storage left still sends the set", rowsIn(f).length === 1, rowsIn(f)); await g.browser.close();
  });
  await part("row", async () => {
    const no = { v: false }, [s, h] = await live([], {}, g => (r, u) => no.v && r.request().method() === "POST" && /values:batchUpdate|:append$/.test(u.pathname) ? r.fulfill({ status: 503, contentType: "application/json", body: '{"error":{"message":"busy"}}' }) : g(r, u));
    no.v = true; await tap(h, 0); await wait(h, 700); [[0, "2026-12-22"], [1, "Squat"], [7, "140"], [8, "5"]].forEach(([c, v]) => s.set(TAB, 2, c, v)); no.v = false; await h.ev("(flush(), 1)"); await wait(h, 1200);
    check("a row another phone added meanwhile is not written over", rowsIn(s).length === 2 && rowsIn(s).some(r => /Squat/.test(r)) && rowsIn(s).some(r => /Bench/.test(r)), rowsIn(s)); await h.browser.close();
    const [o, b] = await live(null, {}, g => g); o.tabs[TAB] = { r0: 1, rows: [["Week", "My lift", "Sets"], ["1", "Squat", "5"]] }; await tap(b, 0); await wait(b, 900);
    check("a tab of that name that the person made is never written", o.tabs[TAB].rows.length === 2 && o.tabs[TAB].rows[0][0] === "Week" && /rename that tab/.test(await ban(b)), await ban(b)); await b.browser.close();
  });
  await part("switch", async () => {
    for (const [n, js] of [["coach view", 'ls.set("gl.cview", { id: "other", name: "L", who: "L", at: 1 })'], ["another sheet", 'settings.sheetId = "y"']]) { const on = { v: false }, [s, h] = await live([], {}, slowRead(on)); on.v = true; await tap(h, 0); await h.page.waitForTimeout(200); await h.ev(`(${js}, 1)`); await wait(h, 1700);
      check(`${n} opened while a set saves: the set waits, nothing is written`, !rowsIn(s).length && /Bench/.test(await h.page.evaluate(() => localStorage.getItem("gl.strPend"))), rowsIn(s)); await h.browser.close(); }
    const [x, c] = await live([["2026-12-15", "Bench press", "yes", "150", "", "", "", "100", '5<img id=pwn src=x> <a href=https://evil.test>x</a>']]);
    check("text in a reps cell is never drawn as a page element", await c.page.evaluate(() => !document.querySelector("#view #pwn, #view a[href*=evil]"))); await c.browser.close();
  });
  await part("day", async () => {
    const [s, h] = await live([], {}, g => g, { now: "2026-12-22T23:50:00" }); await tap(h, 0); await wait(h, 700); await h.page.clock.setSystemTime(new Date("2026-12-23T00:00:20")); await h.page.click('[data-st=feel][data-v="Hard"]'); await wait(h, 900);
    check("a tap just after midnight goes to the day on the screen", rowsIn(s).length === 1 && /^2026-12-22\|Bench press\|yes\|150\|Hard/.test(rowsIn(s)[0]), rowsIn(s)); await h.browser.close();
    const [, d] = await live([]); await d.page.fill('[data-k="0"] [data-f=kg]', "131"); check("a typed set holds the page", await d.ev("typedUnsaved()")); await d.ev('(location.hash = "#today", 1)'); await wait(d, 500); check("but not after leaving Strength", !(await d.ev("typedUnsaved()")));
    await d.page.clock.setSystemTime(new Date("2026-12-23T09:00:00")); await d.ev('(location.hash = "#train", render(), 1)'); await wait(d, 500); check("the next day starts with the plan, not with yesterday's typing", await d.page.inputValue('[data-k="0"] [data-f=kg]') !== "131"); await d.browser.close();
  });
  const both = async (now, x, str, k = "bench") => { const l = { bench: "Bench press", squat: "Squat" }[k], h = await open({ fast: true, now, hash: "#train", ls: LS, settings: SET(Object.assign({ str: { today: { d: now.slice(0, 10), l: [l] } } }, x)), mut: D => { D.str = str; } }); await wait(h, 900);
    const o = { sets: await h.page.evaluate(() => [...document.querySelectorAll(".st-se[data-k]")].map(r => [...r.querySelectorAll("input")].map(i => i.value).join("×")).filter(v => v !== "×")), wk: (await txt(h, ".st-wk")).replace(/\s+/g, " "), all: await txt(h, ".stw") };
    await h.ev(`(plLift = "${k}", location.hash = "#progress/pl", 1)`); await wait(h, 1100);
    o.cell = await h.page.evaluate(() => [...document.querySelectorAll(".pltri tr")].filter(r => /Top set/.test(r.cells[0].textContent)).map(r => (r.querySelector("td.on") || {}).innerText || "")[0] || ""); check("phone table on SBD: the same top set as Strength", o.cell === "" || (o.sets[0] ? o.cell.replace(/ × /, "×").startsWith(o.sets[0]) : /rest/.test(o.cell)), [o.cell, o.sets]);
    await h.page.setViewportSize({ width: 1280, height: 900 }); await h.ev("(render(), 1)"); await wait(h, 700); o.sbd = (await txt(h, ".plhome .plnow")).replace(/\s+/g, " "); o.card = (await txt(h, ".plstr")).replace(/\s+/g, " "); o.fat = await h.page.evaluate(() => (document.querySelector(".pltab") || {}).innerText || ""); o.view = await txt(h, "#view"); check("no page errors", !h.errs.length, h.errs); await h.browser.close(); return o; };
  await part("age", async () => {   // Rulebook G2 and OL10: under 18 and from 70 no heavy singles, no meet, no goal; no box for a 1-rep max
    for (const [n, x] of [["72 years", { age: 72, dob: "1954-01-01" }], ["16 years", { age: 16, dob: "2010-06-01", ageOk: { band: "teen", guardian: true, at: "2026-12-18" } }]]) {
      const h = await open({ fast: true, now: NOW, hash: "#train", ls: LS, settings: SET(Object.assign({ str: { today: { d: "2026-12-22", l: ["Bench press", "Snatch"] } } }, x)) }); await wait(h, 900); const t = await txt(h, ".stw");
      check(`${n}: 3 sets of 8 at 70%, no goal`, /3 sets of 6 to 8/.test(t) && !/goal/i.test(t), t.slice(0, 200)); await h.page.click('.st-strip [data-v="Snatch"]'); await wait(h, 200);
      check(`${n}: no 1-rep max box`, !(await h.page.$("#stMax"))); check("no page errors", !h.errs.length, h.errs); await h.browser.close(); }
  });
  await part("theirs", async () => {   // a tab of this name that is not in the app's shape: read by nobody, written by nobody
    const cut = r => r.filter((_, i) => i !== 5);
    for (const [n, rs] of [["the person's own table", [["Date", "Lift", "Weight", "Reps", "Sets", "RPE", "Mood"], ["2026-12-22", "Bench press", "100", "5", "3", "8", "good"]]], ["the Notes column deleted", [cut(HEAD), cut(row("2026-12-22", "Bench press", "yes", 150, "", 120, 5))]], ["an empty first row above data", [[], ["2026-12-22", "Bench press", "100", "5"]]]]) {
      const s = make(seed()); s.tabs[TAB] = { r0: 1, rows: rs.map(r => r.slice()) }; const was = JSON.stringify(rs), h = await open({ fast: true, now: NOW, hash: "#train", ls: LS, token: true, settings: SET(DAY), google: s.handler }); await wait(h, 1500);
      const v = await h.page.inputValue('[data-k="0"] [data-f=kg]'); await tap(h, 0); await wait(h, 900); await h.page.click("[data-st=off]"); await h.page.click("[data-st=off]").catch(() => {}); await wait(h, 900);
      check(`${n}: not read, not written, and the app says so`, v === "127.5" && JSON.stringify(s.tabs[TAB].rows) === was && /does not have the columns/.test(await ban(h)) && !/refused|Skip/.test(await ban(h)), [v, await ban(h), JSON.stringify(s.tabs[TAB].rows).slice(0, 200)]); check("no page errors", !h.errs.length, h.errs); await h.browser.close(); }
  });
  await part("others", async () => {   // Progress > SBD for someone who does not use Strength stays as it was: the 12-week plan, no waves, no link to Strength
    const see = async (x, vp, mut) => { const h = await open({ fast: true, now: NOW, hash: "#progress/pl", ls: LS, settings: SET(Object.assign({ styles: ["pump"], trMode: "lift" }, x)), mut, vp }); await wait(h, 1300); const t = (await txt(h, "#view")).replace(/\s+/g, " "); check("no page errors", !h.errs.length, h.errs); await h.browser.close(); return t; };
    const old = t => /With no date it plans a 12-week run-in/.test(t) && /105 × 5/.test(t) && !/4-week|Heavy week|Train bench|Strength tab/i.test(t);
    for (const [n, x] of [["muscle plan", {}], ["new lifter", { exp: "lt1" }], ["plan itself on Strength", { styles: ["power"], goals: ["strength"], str: undefined }]]) { const pc = await see(x, [1280, 900]), ph = await see(x, [390, 844]); check(`${n}: SBD keeps its own 12-week plan`, old(pc) && old(ph), [pc.slice(0, 500), ph.slice(0, 500)]); }
    const near = await see({ pl: { date: "2026-12-26", name: "", goal: {}, start: { squat: 170, bench: 150, deadlift: 240 } } }, [1280, 900]); check("a meet in 4 days: one single at the opener, not two near the max", /This week · Taper Bench 137\.5 × 1 1 set/i.test(near), near.slice(0, 500));
  });
  await part("coach", async () => {   // a lifter's page in coach view never adds a lift to the coach's own settings
    const h = await open({ fast: true, now: NOW, hash: "#progress/pl", ls: LS, settings: SET({ str: undefined }) }); await wait(h, 1300); check("the Train button is on your own SBD page", !!(await h.page.$("[data-strgo]")));
    await h.ev('(ls.set("gl.cview", { id: "x", name: "A lifter", who: "", at: Date.now() }), render(), 1)'); await wait(h, 300);
    const r = await h.page.evaluate(() => { const gone = !document.querySelector("[data-strgo]"), b = document.createElement("button"); b.dataset.strgo = "bench"; document.body.append(b); b.click(); return gone; }); await wait(h, 600); check("coach view: no Train button, and a tap does nothing", r && !(await h.ev("!!settings.str")) && await h.ev("route") === "progress", [r, await h.ev("JSON.stringify(settings.str || 0)")]); await h.browser.close();
  });
  await part("small", async () => {   // 320 px with the largest text
    const h = await open({ fast: true, now: NOW, hash: "#train", ls: LS, vp: [320, 640], settings: SET(Object.assign({ ts: "xl", units: { w: "lb" } }, DAY)) }); await wait(h, 900);
    const c = await h.page.evaluate(() => { const card = document.querySelector(".st-c").getBoundingClientRect(); return [...document.querySelectorAll(".st-se .st-b,.st-ft .linkbtn")].map(b => { const r = b.getBoundingClientRect(); return [b.textContent, b.scrollWidth <= b.clientWidth + 1, r.right <= card.right, Math.round(r.height)]; }); });
    check("Save and Add a set fit and are at least 44 px high", c.length >= 5 && c.every(x => x[1] && x[2] && x[3] >= 44), c); await h.browser.close();
    const g = await open({ fast: true, now: NOW, hash: "#train", ls: LS, vp: [320, 640], settings: SET(DAY) }); await wait(g, 900); const m = await g.page.evaluate(() => [...document.querySelectorAll(".st-ft .linkbtn")].map(b => Math.round(b.getBoundingClientRect().height))); check("Add a set at 320 px is at least 44 px high", m.length && m.every(v => v >= 44), m); await g.browser.close();
  });
  await part("lb", async () => {   // Kyle 24 Dec: a person who picked pounds sees and types pounds. The sheet stays in kg
    const boxes = h => h.page.evaluate(() => [...document.querySelectorAll(".st-se[data-k]")].map(r => [r.querySelector(".st-pt").textContent, ...[...r.querySelectorAll("input")].map(i => i.value)].join(" ")).join());
    const S = make(seed()), T = () => ((S.tabs["Strength log"] || {}).rows || [])[1] || [], LB = x => SET(Object.assign({ units: { w: "lb" } }, x)), h = await open({ fast: true, now: NOW, hash: "#train", token: true, google: S.handler, ls: LS, settings: LB() }); await wait(h, 1200);
    await add(h, "Bench press"); let v = await boxes(h), t = await txt(h, ".stw");
    check("pounds: the plan is in loads that pound plates make", v === "85% 280 5,80% 265 5,80% 265 5", v); check("pounds: max, warm-up and SBD line in lb, no kg", /Max 331 lb/.test(t) && /Warm-up 125 lb × 5, 195 lb × 3, 240 lb × 2/.test(t) && /SBD: 331 lb now, goal \d+ lb/i.test(t) && !/kg/i.test(t), t.slice(0, 500));
    await h.page.click('[data-k="0"] [data-st=save]'); await wait(h, 900); check("pounds: 280 lb goes to the sheet as 127.01 kg", String(T()[7]) === "127.01" && String(T()[8]) === "5", T().slice(0, 9));
    await type(h, 1, "267.5 lb", "5"); await type(h, 2, "120 kg", "5"); check("pounds: a kg weight is refused, not saved as pounds", /Type the pounds/.test(await txt(h, "#stmsg")), await txt(h, "#stmsg")); await wait(h, 700);
    check("pounds: 267.5 lb is saved as 121.34 kg", String(T()[9]) === "121.34" && !T()[11], T().slice(0, 13));
    await h.ev("(location.hash = '#today', 1)"); await wait(h, 300); await h.ev("(location.hash = '#train', 1)"); await wait(h, 500); v = await boxes(h); check("pounds: saved sets read as typed", /^85% 280 5,81% 267\.5 5/.test(v), v);
    await h.ev('(plLift = "bench", location.hash = "#progress/pl", 1)'); await wait(h, 1000); check("pounds: Progress shows the Strength sets in lb", /280 lb × 5/.test(await txt(h, ".plstr")) && !/kg/.test(await txt(h, ".plstr")), await txt(h, ".plstr")); check("no page errors", !h.errs.length, h.errs); await h.browser.close();
    // a set saved in kg keeps its exact number when only its reps change; a lift the Machines tab has in kg stays in kg
    const [S2, g] = await live([row("2026-12-22", "Bench press", "yes", 150, "", 127.5, 5)], { units: { w: "lb" }, str: { today: { d: "2026-12-22", l: ["Bench press", "Snatch"] } } });
    v = await boxes(g); await g.page.fill('[data-k="0"] [data-f=rp]', "4"); await g.page.click('[data-k="0"] [data-st=save]'); await wait(g, 900); const r2 = S2.tabs["Strength log"].rows[1]; check("pounds: an old 127.5 kg set reads 281 and stays 127.5", /^85% 281 5/.test(v) && String(r2[7]) === "127.5" && String(r2[8]) === "4", [v, r2.slice(0, 9)]);
    await g.page.click('.st-strip [data-v="Snatch"]'); await wait(g, 200); await g.page.fill("#stMax", "225"); await g.page.click("[data-st=max]"); await wait(g, 300); check("pounds: a typed best of 225 lb is kept as 102.06 kg", await g.ev("settings.str.max.Snatch") === 102.06 && /Max 225 lb/.test(await txt(g, ".st-c")), await txt(g, ".st-c"));
    await g.ev('(D.mach = (D.mach || []).concat([["Snatch", "1", "0", "2.5", "20", "", "", "", "", "kg"]]), render(), 1)'); check("a lift set to kg stays in kg", /Max 102( |$|\n)/m.test(await txt(g, ".st-c")) && !/lb/.test(await txt(g, ".st-c")), await txt(g, ".st-c")); check("no page errors", !g.errs.length, g.errs); await g.browser.close();
    // after a miss the next top set is at least 5% lighter, in pounds too
    const m = await open({ fast: true, now: "2026-12-29T16:00:00", hash: "#train", ls: LS, settings: LB({ str: { today: { d: "2026-12-29", l: ["Bench press"] } } }), mut: D => { D.str = [row("2026-12-22", "Bench press", "yes", 150, "Missed", 127.01, 0)]; } }); await wait(m, 900); const mk = +(await m.page.inputValue('[data-k="0"] [data-f=kg]')); check("pounds: after a miss at 280 the next top set is 265 or less", mk > 200 && mk <= 266 && mk % 5 === 0, mk); await m.browser.close();
  });
  const meet = d => ({ pl: { date: d, name: "", goal: {}, start: { squat: 170, bench: 150, deadlift: 240 } } }), DL = { deloadW: [0, 1, 2, 3, 4, 5, 6, 7, 8] };
  await part("meet", async () => {
    const a = await both(NOW, meet("2026-12-28"), []), b = await both(NOW, meet("2026-12-23"), []), c = await both(NOW, meet("2026-12-22"), []);
    check("meet week: one single at the opener, not near-max singles", a.sets.length === 1 && /×1$/.test(a.sets[0]) && parseFloat(a.sets[0]) < 150 * 0.96 && /taper/i.test(a.wk) && /taper/i.test(a.sbd), a);
    check("the day before a meet: no sets on both pages", !b.sets.length && /rest/i.test(b.wk) && /no sets/i.test(b.sbd), b); check("meet day: no sets on both pages", !c.sets.length && /meet day/i.test(c.wk) && /meet day/i.test(c.sbd), c);
  });
  await part("deload", async () => {
    const a = await both(NOW, DL, []), b = await both(NOW, Object.assign({ exp: "lt1" }, DL), []), c = await both(NOW, Object.assign({}, meet("2027-03-13"), DL), []), n = await both(NOW, meet("2027-03-13"), []);
    check("deload: one set at 80% or less, the same on both pages", a.sets.join() === "120×5" && /120 × 5/.test(a.sbd) && /1 set/.test(a.sbd) && /deload/i.test(a.sbd), a);
    check("deload for a new lifter keeps 8 reps at the lighter load", b.sets.length === 1 && /×8$/.test(b.sets[0]) && parseFloat(b.sets[0]) <= 105, b.sets); check("deload far from a meet is not heavier than the week itself", c.sets.length === 1 && parseFloat(c.sets[0]) <= parseFloat(n.sets[0]), [c.sets, n.sets]);
  });
  await part("same", async () => {
    const a = await both(NOW, {}, [row("2026-12-22", "Bench press", "yes", 150, "Hard", 127.5, 5)]); check("after Hard both pages give the lighter back-offs", a.sets.slice(1).join() === "115×5,115×5" && /2 × 5 at 115/.test(a.sbd), a);
    const e = await both("2026-12-29T16:00:00", { exp: "lt1" }, [row("2026-12-22", "Squat", "", 170, "Easy", 120, 8)], "squat"); check("Easy adds 2.5 kg for a new lifter too", /^122\.5×8/.test(e.sets[0]) && /122\.5 × 8/.test(e.sbd), e.sets); check("a new lifter is not told about 4-week waves or a single to beat", !/4-week waves/.test(e.view.slice(0, 900)));
    const t = await both("2026-12-29T16:00:00", {}, [row("2026-12-28", "Bench press", "no", 150, "", 140, 3), row("2026-12-29", "Paused bench", "yes", 150, "", 155, 1, 157.5, 0)]); check("two bench days in a week: the paused one counts", /from 150 to 155/.test(t.card) && /155 × 1/.test(t.card) && !/not paused/.test(t.card), t.card);
    const m = await both("2027-01-05T16:00:00", {}, [row("2026-12-22", "Bench press", "yes", 150, "Missed", 145, 0, 120, 5), row("2026-12-29", "Bench press", "yes", 150, "Missed", 145, 0, 120, 5)]); check("two weeks of missed top sets show in the fatigue check", (m.fat.match(/Missed/g) || []).length === 2 && (m.fat.match(/Harder/gi) || []).length === 2, m.fat);
  });
  await part("miss", async () => {   // Kyle, 22 Dec: 160 x 0, and the next week still asked for 160
    const at = "2026-12-29T16:00:00", b = (d, f, ...s) => row(d, "Bench press", "yes", 150, f, ...s), top = async (rows, x = {}, now = at) => { const o = await both(now, x, rows); return [o.sets[0], o.sbd, o.all, o.sets]; };
    const a = await top([b("2026-12-22", "Missed", 127.5, 0)]); check("0 reps at 127.5: the same week again, 5% lighter, on both pages", a[0] === "120×5" && /week 1 of 4/i.test(a[1]) && /120 × 5/.test(a[1]) && /did not go up/i.test(a[2]), a);
    const c = await top([b("2026-12-15", "", 127.5, 5), b("2026-12-22", "Missed", 135, 0)]); check("0 reps at 135 in week 2: 127.5, not 140", c[0] === "127.5×3", c);
    const d = await top([b("2026-12-15", "", 127.5, 5), b("2026-12-22", "", 135, 1)]); check("1 of 3 reps at 135 with no feel tapped: 127.5, not 140", d[0] === "127.5×3", d);
    const ok = await top([b("2026-12-15", "", 127.5, 5), b("2026-12-22", "", 147.5, 1)]); check("a heavier single by choice is not a miss", ok[0] === "140×2", ok);
    const np = [["2026-12-12", 140, 1], ["2026-12-15", 150, 1], ["2026-12-22", 140, 1, 140, 1]].map(([d, ...z]) => row(d, "Bench press", "yes", "", "", ...z)), own = await top(np, {}, "2026-12-25T16:00:00"); check("a day with no Max kg was not planned by the app: 140 x 1 in the 140 x 2 week is no miss", own[0] === "140×2" && !/did not go up/i.test(own[2]), [own[0], own[2]]);
    const om = [["2026-12-15", "150", "", 127.5, 5], ["2026-12-21", "150", "Missed", 135, 0]].map(([d, m, f, ...z]) => row(d, "Bench press", "yes", m, f, ...z)), m1 = await top(om, {}, "2026-12-29T16:00:00"), m2 = await top([...om, row("2026-12-24", "Bench press", "yes", "", "", 125, 1)], {}, "2026-12-29T16:00:00"); check("an unplanned day with few reps does not end an older miss", m2[0] === m1[0] && /did not go up/i.test(m2[2]), [m1[0], m2[0]]);
    const bo = await top([b("2026-12-22", "", 127.5, 5, 120, 0)]); check("a missed back-off does not cut the top set", bo[0] === "135×3", bo);
    const back = await top([b("2026-12-15", "Missed", 127.5, 0), b("2026-12-22", "", 120, 5)]); check("made at the lighter load: the weeks go on", back[0] === "135×3", back);
    const same = await top([b("2026-12-28", "Missed", 127.5, 0)]); check("a second day in the same week is lighter too", same[0] === "120×5", same);
    const lt = await top([b("2026-12-01", "", 127.5, 5), b("2026-12-08", "", 135, 3), b("2026-12-22", "Missed", 140, 0)]); check("a miss before the light week: the light week comes", lt[0] === "120×3", lt);
    for (const [n, want, ...rows] of [["warm-up sets logged first", "135×3", b("2026-12-22", "", 60, 3, 127.5, 5)], ["a light day after a good one", "135×3", b("2026-12-21", "", 127.5, 5), b("2026-12-24", "", 100, 3)], ["a light day after a miss", "120×5", b("2026-12-21", "Missed", 127.5, 0), b("2026-12-24", "", 100, 5)],
      ["a second lift on the day of a miss", "120×5", b("2026-12-22", "Missed", 127.5, 0), row("2026-12-22", "Paused bench", "yes", 150, "", 100, 5)], ["0 reps, then 1 rep at the same load", "120×5", b("2026-12-22", "", 127.5, 0, 127.5, 1)], ["two misses, then made: up about 7.5%", "120×5", b("2026-12-08", "", 127.5, 0), b("2026-12-15", "", 120, 0), b("2026-12-22", "", 112.5, 5)]]) { const v = await top(rows); check(n, v[0] === want, v[0]); }
    for (const [n, want, ...rows] of [["a miss, then a much heavier miss in the same week", "127.5×3", b("2026-12-15", "", 127.5, 5), b("2026-12-21", "Missed", 135, 0), b("2026-12-24", "", 150, 0)], ["the same on the way back up", "120×5", b("2026-12-08", "", 127.5, 0), b("2026-12-15", "", 120, 0), b("2026-12-21", "", 112.5, 5), b("2026-12-24", "", 150, 0)], ["a miss, a heavier miss, then 1 rep between them", "120×5", ...[["2026-12-08", 127.5, 3], ["2026-12-15", 145, 0], ["2026-12-22", 135, 1]].map(([d, ...z]) => row(d, "Bench press", "yes", 150, "", ...z))]]) { const v = await top(rows); check(`${n}: the plan stays under the first one`, v[0] === want, v[0]); }
    // a miss ends when the lighter load goes up for all its reps: a back-off set close below it is not that
    const M = max => (d, f, ...s) => row(d, "Bench press", "yes", max, f, ...s), at105 = { pl: { date: "", name: "", goal: {}, start: { squat: 170, bench: 105, deadlift: 240 } } }, c1 = M(105), miss = c1("2026-12-15", "Missed", 87.5, 0);
    const sg = await top([miss, c1("2026-12-22", "", 87.5, 1, 80, 5, 80, 5)], at105); check("after a miss, 1 rep at 87.5 and back-offs of 80 × 5: 82.5 × 5 again, not 95 × 3", sg[0] === "82.5×5", sg);
    check("and the text does not say that the last top set did not go up", /earlier top set did not go up/.test(sg[2]) && !/last top set/.test(sg[2]), sg[2].slice(0, 400));
    const bk = await top([miss, c1("2026-12-22", "", "", "", 80, 5, 80, 5)], at105); check("back-offs alone, with the top set left empty, do not end it", bk[0] === "82.5×5", bk);
    // a top set a little under the asked load ends the miss when all its reps are done
    const pt = await top([miss, c1("2026-12-22", "", 80, 5, 80, 5, 80, 5)], at105); check("no 1.25 kg plates: 80 × 5 as the top set when 82.5 is asked ends the miss", pt[0] === "95×3", pt[0]);
    const pw = await top([b("2026-12-15", "Missed", 127.5, 0), b("2026-12-22", "", 117.5, 5, 115, 5, 115, 5)]); check("117.5 × 5 when 120 is asked ends the miss", pw[0] === "135×3" && !/did not go up/.test(pw[2]), pw[0]);
    const pe = await top([b("2026-12-15", "Missed", 127.5, 0), b("2026-12-22", "", 115, 5, 110, 5, 110, 5)], { pl: { date: "", name: "", goal: {}, start: { squat: 170, bench: 150, deadlift: 240 }, ease: { bench: { pick: "y", wk: 1 } } } }, "2027-01-05T16:00:00"); check("a week that the fatigue card made lighter ends the miss too", parseFloat(pe[0]) > 120 && !/did not go up/.test(pe[2]), pe[0]);
    const pn = await top([b("2026-12-15", "", 105, 5), b("2026-12-22", "", 95, 8, 95, 8, 95, 8)], { exp: "lt1" }); check("a new lifter: 95 × 8 when 97.5 is asked ends the miss", pn[0] === "105×8", pn[0]);
    const md = await top([miss, c1("2026-12-22", "", 82.5, 5, 80, 5, 80, 5)], at105); check("the lighter load made for all its reps: the weeks go on", md[0] === "95×3" && !/did not go up/.test(md[2]), md);
    const hv = await top([b("2026-12-15", "Missed", 127.5, 0), b("2026-12-22", "", 130, 1, 115, 5, 115, 5)]); check("the same at a max of 150: 120 × 5 again", hv[0] === "120×5", hv);
    const wu = await top([b("2026-12-08", "", 127.5, 0), b("2026-12-15", "", 120, 0), b("2026-12-22", "", 120, 1, 107.5, 5)]); check("on the way back up a heavy single does not set the next step", parseFloat(wu[0]) <= 115, wu);
    const mw = [await top([b("2026-12-24", "", 132.5, 1)], meet("2027-01-27")), await top([], meet("2027-01-27"), "2026-12-24T16:00:00")]; check("a meet on a Wednesday: 1 rep short on Thursday goes lighter", mw[1][0] === "132.5×2" && parseFloat(mw[0][0]) <= 125, mw.map(v => v[0]));
    const mt = await top([b("2026-12-22", "Missed", 102.5, 0)], meet("2027-03-20")), m0 = await top([], meet("2027-03-20")); check("with a meet date too", parseFloat(mt[0]) <= 97.5 && parseFloat(m0[0]) > 97.5 && mt[1].includes(mt[0].replace("×", " × ")), [mt, m0]);
    const nw = await top([b("2026-12-22", "", 105, 5)], { exp: "lt1" }); check("a new lifter who gets 5 of 8 reps goes lighter", nw[0] === "97.5×8", nw);
  });
  await part("top", async () => {   // no planned load is above the max, in kg and in pounds
    const at = "2026-12-29T16:00:00", b = (d, m, f, ...s) => row(d, "Bench press", "yes", m, f, ...s), pl = (max, date = "", goal = {}) => ({ pl: { date, name: "", goal, start: { squat: 170, bench: max, deadlift: 240 } } }), kg = o => o.sets.map(parseFloat);
    const e = await both(at, pl(100, "2027-01-11"), [b("2026-12-22", 100, "Easy", 95, 1)]); check("max 100, last week Easy, a meet in 13 days: 95% and 2.5 kg, on both pages", kg(e)[0] === 97.5 && kg(e).every(x => x <= 100) && /97\.5 × 1/.test(e.sbd), [e.sets, e.sbd]);
    const g = await both(at, pl(100, "2027-01-11", { bench: 115 }), []); check("a goal of 115 does not put 110 on the bar at a max of 100", kg(g)[0] === 95 && kg(g).every(x => x <= 100), g.sets);
    const s = await both(at, pl(39), [b("2026-12-15", 39, "", 32.5, 5), b("2026-12-22", 39, "Easy", 35, 3)]); check("Easy at a max of 39 stays at 37.5", kg(s)[0] === 37.5 && kg(s).every(x => x <= 37.5), s.sets);
    for (const [n, x, rows] of [["a meet and a goal", pl(100, "2027-01-11", { bench: 115 }), []], ["a small max after Easy", pl(39), [b("2026-12-15", 39, "", 32.5, 5), b("2026-12-22", 39, "Easy", 35, 3)]]]) { const h = await open({ fast: true, now: at, hash: "#train", ls: LS, settings: SET(Object.assign({ units: { w: "lb" }, str: { today: { d: "2026-12-29", l: ["Bench press"] } } }, x)), mut: D => { D.str = rows; } }); await wait(h, 900); const o = { sets: await h.page.evaluate(() => [...document.querySelectorAll(".st-se[data-k] [data-f=kg]")].map(i => i.value)) }; await h.browser.close(); const mx = (n[2] === "m" ? 100 : 39) / 0.45359237; check(`pounds, ${n}: a multiple of 5 and not above the max`, kg(o).length > 0 && kg(o).every(v => v <= mx && v % 5 === 0) && kg(o)[0] > 80, [o.sets, mx]); }
  });
  await part("missed", async () => {   // after Missed the bar never goes up
    const at = "2026-12-29T16:00:00", b = (d, f, ...s) => row(d, "Bench press", "yes", 150, f, ...s), top = async (rows, x = {}) => { const o = await both(at, x, rows); return parseFloat(o.sets[0]); };
    const l = await top([b("2026-12-22", "Missed", 110, 2)]); check("planned 127.5 × 5, did 110 × 2, Missed: next week 102.5, not 135", l === 102.5, l);
    const m = await top([b("2026-12-22", "Missed", 127.5, 5)]); check("all reps made but Missed tapped: not heavier", m <= 127.5, m);
    const h = await top([b("2026-12-22", "Missed", 140, 3)]); check("a heavier set than planned, Missed: not heavier than the plan was", h <= 127.5, h);
    const d = await top([b("2026-12-22", "Missed", 90, 2)], meet("2027-03-20")); check("with a meet date too", d <= 85, d);
    const n = await top([b("2026-12-22", "", 110, 2)]); check("a light day with no Missed still says nothing", n === 135, n);
  });
  await part("phones", async () => {   // two phones and one tab
    const other = ["2026-12-22", "Squat", "", "170", "", "", "", "140", "5"], post = r => r.request().method() === "POST", bad = (r, m) => r.fulfill({ status: 400, contentType: "application/json", body: JSON.stringify({ error: { message: m } }) });
    { let s; const [t, h] = await live(null, {}, g => (r, u) => { if (post(r) && /spreadsheets\/[^/]+:batchUpdate$/.test(u.pathname) && !s.tabs[TAB] && /addSheet/.test(r.request().postData() || "")) s.tabs[TAB] = { r0: 1, rows: [HEAD, other] }; return g(r, u); }, {}, x => { s = x; });
      await tap(h, 0); await wait(h, 1500); check("another phone makes the tab first: its squat stays, the bench goes below", rowsIn(t).length === 2 && /Squat/.test(rowsIn(t)[0]) && /Bench/.test(rowsIn(t)[1]), rowsIn(t)); await h.browser.close(); }
    { const [s, h] = await live([other.map(v => v.replace("22", "21"))]); s.onAppend = () => { s.onAppend = null; s.tabs[TAB].rows.push(other); }; await tap(h, 0); await wait(h, 1200);
      check("a row that another phone adds between the read and the write stays", rowsIn(s).length === 3 && rowsIn(s).filter(r => /Squat/.test(r)).length === 2 && rowsIn(s).some(r => /Bench/.test(r)), rowsIn(s));
      await tap(h, 1); await wait(h, 1200); check("the next set goes to the same row", rowsIn(s).length === 3 && rowsIn(s).filter(r => /Bench/.test(r)).length === 1 && /127.5\|5\|120\|5/.test(rowsIn(s).find(r => /Bench/.test(r))), rowsIn(s)); await h.browser.close(); }
    for (const [n, f] of [["a 400 that is not about a missing tab", r => bad(r, "Request had invalid authentication")], ["an answer with no ranges", r => r.fulfill({ status: 200, contentType: "application/json", body: "{}" })]]) { const on = { v: false }, [s, h] = await live([other], {}, g => (r, u) => on.v && r.request().method() === "GET" && /Strength/.test(decodeURIComponent(u.search)) ? f(r) : g(r, u)); on.v = true; const w = s.writes.length; await tap(h, 0); await wait(h, 1200);
      check(`${n}: nothing is written, the set waits`, s.writes.length === w && rowsIn(s).length === 1 && await h.ev("strPend().length") === 1, rowsIn(s)); on.v = false; await h.ev("(loadStr(), 1)"); await wait(h, 1500); check(`${n}: and goes when Google answers well`, rowsIn(s).length === 2 && await h.ev("strPend().length") === 0, rowsIn(s)); await h.browser.close(); }
    { const [s, h] = await live([other]); s.mode = "elevator"; await tap(h, 0); await wait(h, 900); s.mode = "ok"; await h.ev("(loadStr(), 1)"); await wait(h, 1500); check("the answer to an added row is lost: the row is there once", rowsIn(s).length === 2 && await h.ev("strPend().length") === 0, rowsIn(s)); await h.browser.close(); }
  });
  await part("climb", async () => {   // after several misses the load goes back up in small steps
    const D = ["2026-12-01", "2026-12-08", "2026-12-15", "2026-12-22", "2026-12-29", "2027-01-05", "2027-01-12", "2027-01-19"], b = (i, f, ...s) => row(D[i], "Bench press", "yes", 150, f, ...s), M = [b(0, "Missed", 127.5, 2), b(1, "Missed", 120, 2), b(2, "Missed", 112.5, 2)];
    const at = async (i, rows, x = {}) => { const o = await both(D[i] + "T16:00:00", x, rows); return [o.sets[0], o.all, o.sbd]; }, want = async (n, i, rows, w) => { const v = await at(i, rows); check(n, v[0] === w, v[0]); return v; };
    const a = await want("three misses, then 105 × 5: next 112.5, not 135", 4, [...M, b(3, "", 105, 5)], "112.5×5"); check("and both pages say why", /small steps/.test(a[1]) && /112\.5 × 5/.test(a[2]), [a[1].slice(0, 300), a[2]]);
    const U = [...M, b(3, "", 105, 5), b(4, "", 112.5, 5)]; await want("then 120", 5, U, "120×5"); U.push(b(5, "", 120, 5)); await want("then the plan's own 127.5", 6, U, "127.5×5"); U.push(b(6, "", 127.5, 5)); await want("then the next week of the wave", 7, U, "135×3");
    await want("a miss on the way up goes 5% down again", 5, [...M, b(3, "", 105, 5), b(4, "Missed", 112.5, 2)], "105×5"); await want("Easy on the way up does not pass the step", 4, [...M, b(3, "Easy", 105, 5)], "112.5×5");
    await want("one Missed at a far lighter load, then made: small steps too", 5, [b(3, "Missed", 110, 2), b(4, "", 102.5, 5)], "110×5"); await want("one plain miss climbs back as before", 5, [b(3, "Missed", 127.5, 0), b(4, "", 120, 5)], "135×3");
    await want("a heavy single on the way up does not set the next step", 5, [...M, b(3, "", 105, 5), b(4, "", 120, 1, 105, 5)], "112.5×5");
    const m = meet("2027-04-10"), p = await at(5, [], m), q = await at(5, [b(2, "Missed", 105, 0), b(3, "Missed", 97.5, 0), b(4, "", 90, 5)], m); check("with a meet date too", parseFloat(p[0]) > 97.5 && parseFloat(q[0]) <= 97.5 && parseFloat(q[0]) > 90, [p[0], q[0]]);
  });
  await part("gaps", async () => {   // Google adds a row from the first column of the table it finds: empty columns and rows make several tables
    const gap = [["2026-12-08", "Squat", "", "170", "", "", "", "140", "5"], ["", "", "", "", "", "", "", "", ""], ["2026-12-15", "Squat", "", "170", "", "", "", "140", "5"]], raw = s => s.tabs[TAB].rows.map(r => r.join("|").replace(/\|+$/, ""));
    { const [s, h] = await live(gap); await tap(h, 0); await wait(h, 1200); const r = s.tabs[TAB].rows.find(r => r.includes("Bench press")); check("a blank row above and empty columns: the new row starts in column A", !!r && r[0] === "2026-12-22" && r[7] === "127.5", raw(s));
      await h.page.reload(); await wait(h, 1800); check("the set is there after a reload", await h.page.inputValue('[data-k="0"] [data-f=kg]') === "127.5" && (await txt(h, ".st-k")).startsWith("1/"), await txt(h, ".st-k")); await h.browser.close(); }
    { const on = { v: true }, [s, h] = await live(gap, {}, g => async (r, u) => { if (!on.v || !/:append$/.test(u.pathname)) return g(r, u); const b = JSON.parse(r.request().postData()); s.tabs[TAB].rows.push([...Array(6).fill(""), ...b.values[0]]); return r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ updates: { updatedRange: "'Strength log'!G5:AC5" } }) }); }, {}, x => { on.s = x; });
      await tap(h, 0); await wait(h, 1500); check("Google puts it in other columns: not counted as saved, the text says so, no stray cells stay", await h.ev("strPend().length") === 1 && /wrong columns/.test(await ban(h)) && !raw(s).some(r => /Bench/.test(r)), [await ban(h), raw(s)]);
      on.v = false; await h.ev("(loadStr(), 1)"); await wait(h, 1800); check("and it is saved at the next good try, once", await h.ev("strPend().length") === 0 && raw(s).filter(r => /^2026-12-22\|Bench/.test(r)).length === 1, raw(s)); await h.browser.close(); }
  });
  await part("road", async () => {   // Strength user: "Road to" names no load above the max
    const h = await open({ fast: true, now: NOW, hash: "#progress/pl", ls: LS, settings: SET({ str: { today: { d: "2026-12-22", l: ["Bench press"] } }, pl: { date: "2027-01-20", name: "", goal: { bench: 115 }, start: { squat: 170, bench: 100, deadlift: 240 } } }) }); await wait(h, 1300); await h.ev('(plLift = "bench", render(), 1)'); await wait(h, 500);
    const v = []; for (let i = 0; i < await h.page.evaluate(() => document.querySelectorAll(".plroad [data-pl=wk]").length); i++) { await h.page.evaluate(i => document.querySelectorAll(".plroad [data-pl=wk]")[i].click(), i); await wait(h, 200); v.push(await h.page.evaluate(() => document.querySelector(".plroad .plbox .plmid").textContent)); } check("Road to: no week above the max of 100", v.length > 2 && v.every(t => parseFloat(t) <= 100), v); await h.browser.close();
  });
  await part("lbclimb", async () => {   // pounds: the way back is the larger of 7.5% and 5 lb
    { const kg = v => Math.round(v * 45.359237) / 100, h = await open({ fast: true, now: "2026-12-29T16:00:00", hash: "#train", ls: LS, settings: SET({ units: { w: "lb" }, str: { today: { d: "2026-12-29", l: ["Bench press"] } }, pl: { date: "", name: "", goal: {}, start: { squat: 170, bench: 105, deadlift: 240 } } }), mut: D => { D.str = [row("2026-12-15", "Bench press", "yes", 105, "Missed", kg(200), 0), row("2026-12-22", "Bench press", "yes", 105, "", kg(180), 5, kg(175), 5, kg(175), 5)]; } }); await wait(h, 900); const v = await h.page.inputValue('[data-k="0"] [data-f=kg]'); await h.browser.close(); check("pounds: 180 × 5 when 185 is asked ends the miss, next is the 90% week", +v >= 205, v); }
    const k = 0.45359237, r2 = v => Math.round(v * k * 100) / 100, D = ["2026-12-08", "2026-12-15", "2026-12-22"], next = async (max, a, b, c, l = "Bench press") => { const h = await open({ fast: true, now: "2026-12-29T16:00:00", hash: "#train", ls: LS, settings: SET({ units: { w: "lb" }, str: { today: { d: "2026-12-29", l: [l] } }, pl: { date: "", name: "", goal: {}, start: { squat: 170, bench: r2(max), deadlift: 240 } } }), mut: D0 => { D0.str = [row(D[0], l, "yes", r2(max), "Missed", r2(a), 0), row(D[1], l, "yes", r2(max), "Missed", r2(b), 0), row(D[2], l, "yes", r2(max), "", r2(c), 5)]; } }); await wait(h, 900); const v = parseFloat(await h.page.inputValue('[data-k="0"] [data-f=kg]')); await h.browser.close(); return v; };
    for (const [m, a, b, c, w] of [[80, 65, 50, 45, 50], [80, 65, 60, 50, 55], [225, 190, 180, 160, 170], [330, 280, 265, 225, 240]]) { const v = await next(m, a, b, c); check(`${c} lb done: next ${w} lb`, v === w, v); }
  });
})();
