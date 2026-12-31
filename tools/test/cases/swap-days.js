// Change days for one week only (Kyle 22 Dec 17:17, from his friend: "today I'm doing legs instead of back").
// The rules: no Log row moves, other weeks and the plan stay, a logged session keeps its day, two phones agree, undo works.
const { open, check, logSet, lines } = require("../lib.js"), F = require("../fakesheet.js"), fs = require("fs"), path = require("path");
const seed = () => JSON.parse(fs.readFileSync(path.join(__dirname, "..", "seed.json")));
const TUE = "2026-12-22T10:00:00";   // Tue of week 2 of a block that starts Mon 14 Dec: D1 Mon ... D6 Sat, Sun rest
const wait = async (h, code, ms = 12000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await h.ev(code)) return true; await h.page.waitForTimeout(150); } return false; };
const wk = (h, w) => h.ev(`[0,1,2,3,4,5,6].map(k => (planFor(dateForIndex(${(w - 1) * 7 + 4} + k)) || {}).code || "-").map(c => c[1] || "-").join("")`);
const tap = (h, sel) => h.page.evaluate(q => { const b = document.querySelector(q); if (!b) throw new Error("no " + q); b.click(); }, sel);
const mv = (h, w, s, c, k) => h.ev(`swMove(${w}, "${s}", "${c}", ${k})`);
const phone = (S, now, x = {}) => open(Object.assign({ now, hash: "#train", token: true, google: S.handler }, x));
const show = async (h, w, d) => { await h.ev(`week = ${w}; day = "${d}"; curEx = 0; location.hash = "#train"; render(); 1`); await h.page.waitForTimeout(250); };
// Today: the Swap button, the list, one tap
const today = async h => { await h.ev(`location.hash = "#today"; tDay = null; render(); 1`); await h.page.waitForTimeout(300); };
const swap = async (h, c) => { await today(h); await tap(h, ".plancard .swgo"); await h.page.waitForTimeout(550); await tap(h, `#swsheet [data-act=swnow][data-c=${c}]`); await wait(h, "!queue.length"); await h.page.waitForTimeout(300); };
const list = async h => { await today(h); const b = await h.page.$(".plancard .swgo"); if (!b) return ""; await tap(h, ".plancard .swgo"); const t = await h.page.evaluate(() => document.querySelector("#swsheet .sheetbody").innerText.replace(/\s+/g, " ")); await tap(h, "#swsheet [data-act=swclose]"); return t; };
const idx = (h, w, d) => h.ev(`rows.indexOf(dayRows(${w}, "${d}")[0])`);
const F7 = S => S.tabs.Daily.rows.slice(11, 18).map(r => (r[5] || "")).join(" ");   // Daily F of week 2
(async () => {
  // 1. the friend's case: Thursday's legs today, on the phone and on a PC
  for (const [vp, tag] of [[[320, 640], "320"], [[1280, 800], "PC"]]) {
    const S = F.make(seed()), h = await phone(S, TUE, { vp }), log0 = JSON.stringify(S.tabs.Log.rows), prog0 = JSON.stringify(S.tabs.Program.rows);
    await wait(h, "setTab !== undefined && !queue.length"); await show(h, 2, "D4");
    check(`${tag}: Train has no swap button, box or line`, !(await h.page.$("#top [data-act^=sw], #view [data-act^=sw]")));
    await today(h); const cd = await h.page.evaluate(() => [...document.querySelectorAll(".plancard .plan>.btn")].map(b => { const r = b.getBoundingClientRect(); return [b.textContent.trim(), r.height >= 44, Math.round(r.top), b.scrollWidth <= b.clientWidth]; }));
    check(`${tag}: Today has Train and Swap side by side, 44 px or more, text inside`, cd.length === 2 && cd[0][0] === "Train" && cd[1][0] === "Swap" && cd.every(x => x[1] && x[3]) && cd[0][2] === cd[1][2], cd);
    const li = await list(h); check(`${tag}: the list asks, names today's plan, an open session and a planned one`, /TODAY'S PLAN/i.test(li) && /OPEN FROM MON/i.test(li) && /PLANNED THU/i.test(li) && /Only this week changes/.test(li) && !/missed|should|must/i.test(li), li);
    check(`${tag}: closing the list changes nothing`, (await wk(h, 2)) === "123456-");
    await swap(h, "D4"); check(`${tag}: nothing runs off the side`, await h.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    const say = await h.page.evaluate(() => document.querySelector("#swtoast").innerText); check(`${tag}: the message says what is today's and what moved, and Today shows it`, /Upper B is today's session/.test(say) && /Upper A moves to Thu/.test(say) && /Upper B/.test(await h.page.evaluate(() => document.querySelector(".plancard .plan b").innerText)), say);
    check(`${tag}: week 2 is D1 D4 D3 D2 D5 D6 rest`, (await wk(h, 2)) === "143256-", await wk(h, 2));
    check(`${tag}: weeks 1 and 3 keep the plan`, (await wk(h, 1)) === "123456-" && (await wk(h, 3)) === "123456-");
    await show(h, 2, "D4"); check(`${tag}: the day buttons on Train are in day order`, (await h.page.evaluate(() => [...document.querySelectorAll("[data-tday]")].map(b => b.dataset.tday + b.textContent.trim()).join())) === "D1Mon,D4Tue,D3Wed,D2Thu,D5Fri,D6Sat");
    await tap(h, "#swtoast [data-act=swnow]"); await wait(h, "!queue.length"); check(`${tag}: Undo in the message gives the plan's week back`, (await wk(h, 2)) === "123456-" && F7(S) === "D1 D2 D3 D4 D5 D6 Rest" && !(await h.page.$("#swtoast")), F7(S));
    await swap(h, "D4");
    check(`${tag}: no Log or Program cell changed`, JSON.stringify(S.tabs.Log.rows) === log0 && JSON.stringify(S.tabs.Program.rows) === prog0);
    check(`${tag}: Daily "Plan session" of the week follows`, F7(S) === "D1 D4 D3 D2 D5 D6 Rest", F7(S));
    const row = S.tabs["App settings"].rows.find(r => r[0] === "days_w2"); check(`${tag}: the setting is in the sheet`, !!row && /2026-12-14\|143256-/.test(row[1]), row);
    await show(h, 2, "D4"); await logSet(h, await idx(h, 2, "D4"), 0, 8, 2, 60); await wait(h, "!queue.length"); await h.page.waitForTimeout(400); check(`${tag}: the message with Undo goes when a set is saved`, !(await h.page.$("#swtoast")));
    const got = S.tabs.Log.rows.slice(1).filter(r => r[8]); check(`${tag}: a set goes to the row of week 2, D4`, got.length === 1 && got[0][0] === "2" && got[0][1] === "D4", got.map(r => r.slice(0, 3)));
    check(`${tag}: it is today's session: Today, cap and day mark`, await h.ev(`isTodays(2, "D4") && D.daily[dailyIndexFor(today0())][6] === "D4"`));
    // a second phone on the same sheet
    const b = await phone(S, "2026-12-22T11:00:00"); await b.ev("loadAll()"); await wait(b, `!!settings.days_w2`); check(`${tag}: a second phone shows the same week`, (await wk(b, 2)) === "143256-", await wk(b, 2));
    check(`${tag}: no page errors on the second phone`, !b.errs.length, b.errs.slice(0, 3)); await b.browser.close();
    // back to the plan later, from the sheet: the set is still there
    await h.ev("swSheet(2); 1"); await tap(h, "[data-act=swown]"); await tap(h, "[data-act=swsave]"); await wait(h, "!queue.length"); await h.page.waitForTimeout(300);
    check(`${tag}: Back to the plan's days later keeps the set`, (await wk(h, 2)) === "123456-" && F7(S) === "D1 D2 D3 D4 D5 D6 Rest" && S.tabs.Log.rows.slice(1).filter(r => r[8]).length === 1, F7(S));
    const c = await phone(S, "2026-12-22T11:30:00", { settings: { days_w2: "2026-12-14|143256-" }, ls: { "gl.setT": { days_w2: 5 }, "gl.setSnap": { days_w2: JSON.stringify("2026-12-14|143256-") } } }); await c.ev("loadAll()"); await wait(c, `settings.days_w2 === ""`);
    check(`${tag}: the undo reaches a phone that had the change`, (await wk(c, 2)) === "123456-", await wk(c, 2)); await c.browser.close();
    check(`${tag}: no page errors`, !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
  }
  // 2. the rules of a move, on week 2 (today = Tue = 1)
  let S = F.make(seed()), h = await phone(S, TUE); await wait(h, "setTab !== undefined && !queue.length");
  const P = "123456-", is = async (n, r, want) => check(n, (await r).s === want, await r);
  await is("future session to a rest day: a plain move", mv(h, 2, P, "D6", 6), "12345-6");
  await is("three-way: D2 to Wed, then D2's old day takes D4", (async () => mv(h, 2, (await mv(h, 2, P, "D2", 2)).s, "D4", 1))(), "142356-");
  await is("Monday's open session today: the rest keep their order, the last goes to Sunday", mv(h, 2, P, "D1", 1), "-123456");
  await is("Monday's open session today, no free day: the last one takes Monday and stays open", mv(h, 2, "1234-56", "D1", 1), "-123456");
  await is("a later week: a plain swap, also for its first day", mv(h, 3, P, "D1", 5), "623451-");
  check("no session goes to a day that is over", /is over/.test((await mv(h, 2, P, "D5", 0)).err || ""));
  await h.ev(`(() => { const x = dayRows(2, "D3")[0]; x.s[0].reps = "8"; x.s[0].rir = "2"; x.at = "2026-12-22T09:00:00"; return 1; })()`);
  check("a logged session moves only to the day it was trained", /only to the day/.test((await mv(h, 2, P, "D3", 4)).err || "") && (await mv(h, 2, P, "D3", 1)).s === "132456-", await mv(h, 2, P, "D3", 1));
  check("no session takes the day of a logged one", /already has logged sets/.test((await mv(h, 2, P, "D5", 2)).err || ""));
  check("the logged one kept its day", (await mv(h, 2, P, "D1", 1)).s[2] === "3", await mv(h, 2, P, "D1", 1));
  // a session count is never lost, whatever is tapped
  const bad = await h.ev(`(() => { let bad = 0, s = "123456-", seed = 7; const rnd = n => (seed = (seed * 1103515245 + 12345) % 2147483648) % n;
    for (let i = 0; i < 4000; i++) { const w = rnd(2) + 2, r = swMove(w, s, "D" + (1 + rnd(6)), rnd(7)); if (r.s) s = r.s; if ([...s].sort().join("") !== "-123456") bad++; } return bad; })()`);
  check("4,000 random moves: every week keeps its 6 sessions and 1 rest day", bad === 0, bad);
  // 3. junk and old values: the plan's days show
  for (const v of ["2026-12-14|143256", "2026-12-14|1432566", "2026-12-14|11-3456", "2026-12-07|143256-", "nonsense", 7, null, ["x"], "2026-12-14|14325--"]) { await h.ev(`settings.days_w2 = ${JSON.stringify(v)}; 1`); if ((await wk(h, 2)) !== P) check("a wrong value is not used: " + JSON.stringify(v), false, await wk(h, 2)); }
  check("9 wrong values: the plan's days show each time", (await wk(h, 2)) === P);
  check("no page errors (rules)", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();

  // 4. stars, end time and minutes follow their session; weeks on target, Sunday review and coach order
  S = F.make(seed()); h = await phone(S, TUE, { ls: { "gl.grid66": { x: 1 }, "gl.grid68": { x: 1 } } }); await wait(h, "setTab !== undefined && !queue.length");
  await show(h, 2, "D4"); await logSet(h, await idx(h, 2, "D4"), 0, 8, 2, 60); await h.page.waitForTimeout(400); await h.ev("render(); 1");
  const st = await list(h); check("one set of Thursday's session is saved first: the list says Started today", /STARTED TODAY/i.test(st), st);
  await h.ev(`enjoySet(2, "D4", 4); lastSetWrite(2, "D4", "11:05", 55); 1`); await swap(h, "D4");
  const bn = i => S.get("Daily", 6 + i).slice(65, 68).join("|"); check("the stars, end time and minutes moved from Thursday to Tuesday", bn(12) === "4|11:05|55" && !bn(14).replace(/\|/g, ""), [bn(12), bn(14)]);
  check("the session date is Tuesday", /Tue/.test(await h.ev(`sessDate(dayRows(2, "D4")[0])`)));
  check("the coach reads the days in their new order (D4 before D3 and D2)", await h.ev(`tkey(dayRows(2, "D4")[0]) < tkey(dayRows(2, "D3")[0]) && tkey(dayRows(2, "D3")[0]) < tkey(dayRows(2, "D2")[0])`));
  check("weeks on target still count 6 sessions, 1 done", JSON.stringify(await h.ev("weekTally(2)")) === '{"n":6,"done":1}', await h.ev("weekTally(2)"));
  // Edit plan: says that it changes every week, and past weeks keep the days they were trained on
  await h.ev(`location.hash = "#plan/program"; 1`); await h.page.waitForTimeout(400); await tap(h, "[data-act=pled]"); await h.page.waitForTimeout(300);
  const ed = await h.page.evaluate(() => document.querySelector("#pled").innerText); check("Edit plan says that a day change is for every week and offers this week only", /changes in every week/.test(ed) && /Change this week only/i.test(ed));
  await tap(h, "#pled [data-act=swopen]"); await h.page.waitForTimeout(300); check("its button opens the week's days and closes the editor", await h.page.evaluate(() => document.querySelector("#swsheet").classList.contains("on") && !document.querySelector("#pled").classList.contains("on")));
  await h.page.keyboard.press("Escape"); await h.page.waitForTimeout(300); check("Escape closes it, and nothing changed", (await wk(h, 2)) === "143256-" && await h.page.evaluate(() => !document.querySelector("#swsheet").classList.contains("on")));
  await h.ev(`openPlanEditor(); ped.sessions.find(x => x.code === "D1").day = 6; savePlanEditor().then(() => { ped = null; document.querySelector("#pled").classList.remove("on"); }); 1`); await wait(h, "!ped && !queue.length", 25000);
  check("Edit plan moves D1 to Sunday: week 3 follows, week 1 keeps Monday, week 2 keeps its own days", (await wk(h, 3)) === "-234561" && (await wk(h, 1)) === "123456-" && (await wk(h, 2)) === "143256-", [await wk(h, 1), await wk(h, 2), await wk(h, 3)]);
  check("no page errors (review, plan)", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();

  // 5. an open session today, then the week's sheet by taps, no signal, a reload
  S = F.make(seed()); h = await phone(S, TUE, { hash: "#today" }); await wait(h, "setTab !== undefined && !queue.length"); await h.page.waitForTimeout(300);
  S.mode = "offline"; await tap(h, ".plancard .swgo"); await h.page.waitForTimeout(550); await tap(h, "#swsheet [data-act=swnow][data-c=D1]"); await h.page.waitForTimeout(300); check("Monday's open session is today's, the others keep their order", (await wk(h, 2)) === "-123456", await wk(h, 2));
  await h.ev(`location.hash = "#plan/week"; 1`); await h.page.waitForTimeout(400); await tap(h, "#view [data-act=swopen]"); await h.page.waitForTimeout(300);
  const names = () => h.page.evaluate(() => [...document.querySelectorAll(".swrow b")].map(b => b.childNodes[0].textContent)); const n0 = await names();
  check("Plan › Week opens the 7 days, Monday is free", n0[0] === "Rest" && n0.length === 7, n0);
  await tap(h, "[data-swk='6']"); await tap(h, "[data-swk='5']"); check("two taps swap Saturday and Sunday", (await h.ev("sw.s")) === "-123465", await h.ev("sw.s"));
  await tap(h, "[data-act=swsave]"); await h.page.waitForTimeout(400); check("saved with no signal", (await wk(h, 2)) === "-123465" && await h.ev("queue.length > 0"));
  await h.page.reload(); await h.page.waitForTimeout(800); check("kept after a reload with no signal", (await wk(h, 2)) === "-123465", await wk(h, 2));
  S.mode = "ok"; await h.ev("flush()"); await wait(h, "!queue.length"); check("sent when the signal is back", F7(S) === "Rest D1 D2 D3 D4 D6 D5", F7(S));
  await h.ev(`swSheet(2); 1`); await tap(h, "[data-act=swown]"); await tap(h, "[data-act=swsave]"); await h.page.waitForTimeout(300); check("Back to the plan's days", (await wk(h, 2)) === P);
  await h.ev("tDay = dailyIndexFor(today0()) + 1; location.hash = '#today'; render(); 1"); await h.page.waitForTimeout(200); check("another day on Today has no Swap", !(await h.page.$(".swgo")));
  check("no page errors (sheet)", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();

  // 5b. double taps, a list or an Undo that is out of date, and the step back after illness
  S = F.make(seed()); h = await phone(S, TUE, { hash: "#today", vp: [390, 844] }); await wait(h, "setTab !== undefined && !queue.length"); await h.page.waitForTimeout(300);
  const openL = async () => { await today(h); await tap(h, ".plancard .swgo"); await h.page.waitForTimeout(600); }, pick = async c => { await tap(h, `#swsheet [data-act=swnow][data-c=${c}]`); await h.page.waitForTimeout(250); }, plan = v => h.ev(`settings.days_w2 = "${v ? "2026-12-14|" + v : ""}"; document.querySelector("#swtoast")?.remove(); render(); 1`);
  await today(h); await tap(h, ".plancard .swgo"); await h.page.waitForTimeout(150); await pick("D6"); check("a double tap on Swap picks nothing, and the list stays", (await wk(h, 2)) === P && await h.page.evaluate(() => document.querySelector("#swsheet").classList.contains("on")));
  await h.page.waitForTimeout(500); await h.ev(`settings.days_w2 = "2026-12-14|123465-"; 1`); await pick("D4"); check("another phone's change while the list is open is kept", (await wk(h, 2)) === "143265-", await wk(h, 2));
  await h.ev(`settings.days_w2 = "2026-12-14|153426-"; 1`); await tap(h, "#swtoast button"); check("Undo leaves a newer change alone, and the message goes", (await wk(h, 2)) === "153426-" && !(await h.page.$("#swtoast")), await wk(h, 2));
  await plan(""); await openL(); await tap(h, "#swsheet [data-c=D4]"); await h.ev(`document.querySelector("#swsheet [data-c=D5]").click(); 1`); check("two fast taps on two rows: the first counts", (await wk(h, 2)) === "143256-", await wk(h, 2));
  for (const [ill, n] of [[{}, 2], [{ s2: "1|D6", d2: "2026-12-19" }, 3]]) { await plan(""); await h.ev(`settings.ill = Object.assign({ from: "2026-12-16", kind: "body", better: "2026-12-18" }, ${JSON.stringify(ill)}); render(); 1`); const a = await h.ev("illState()"); await openL(); await pick("D4"); const b = await h.ev("illState()"), k = await h.ev(`illState(2, "D4")`);
    await tap(h, "#swtoast button"); await h.page.waitForTimeout(200); check(`step back ${n} after illness follows today's session, and Undo gives it back`, [a, b, k, await h.ev("illState()"), await h.ev(`illState(2, "D2")`)].every(x => x && x.stage === n), [a, b, k]); }
  await h.ev("delete settings.ill; 1"); await openL(); await h.ev(`(() => { const x = dayRows(2, "D2")[0]; x.s[0].reps = "8"; x.s[0].rir = "2"; x.at = "2026-12-22T09:00:00"; return 1; })()`); await pick("D4"); check("today's session started while the list was open: nothing moves", (await wk(h, 2)) === P && !(await h.page.evaluate(() => document.querySelector("#swsheet").classList.contains("on"))), await wk(h, 2));
  check("no page errors (stale list)", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();

  // 6. two phones: two weeks changed before either reads the other's change, and the same week changed twice
  S = F.make(seed()); const A = await phone(S, TUE), B = await phone(S, "2026-12-22T10:05:00"); for (const q of [A, B]) await wait(q, "setTab !== undefined && !queue.length");
  await A.ev(`swSet(2, "143256-"); 1`); await wait(A, "!queue.length"); await B.ev(`swSet(3, "213456-"); 1`); await wait(B, "!queue.length"); await B.ev("loadAll()"); await wait(B, "!queue.length"); await B.page.waitForTimeout(2500); await wait(B, "!queue.length"); await A.ev("loadAll()"); await A.page.waitForTimeout(1500); await wait(A, "!queue.length");
  const all = [await wk(A, 2), await wk(A, 3), await wk(B, 2), await wk(B, 3)]; check("two phones change two weeks: both see both", all.join() === "143256-,213456-,143256-,213456-", all);
  await B.ev(`swSet(2, "153426-"); 1`); await wait(B, "!queue.length"); await A.ev("loadAll()"); await A.page.waitForTimeout(1500); check("the same week changed again on the other phone: the newer change shows on both", (await wk(A, 2)) === "153426-", await wk(A, 2));
  await A.browser.close(); await B.browser.close();

  // 7. a 3-day plan (Mon, Wed, Fri): Monday's open session on Wednesday keeps rest days between sessions
  S = F.make((D => { D.prog = D.prog.filter(v => /^D[123]$/.test(v[0]) || !/^D/.test(v[0])).map(v => { const d = { D1: "Mon", D2: "Wed", D3: "Fri" }[v[0]]; if (d) v[1] = d; return v; }); D.log = D.log.filter(r => !/^D[456]$/.test(r[1])); return D; })(seed()));
  h = await phone(S, "2026-12-23T10:00:00", { mut: D => Object.assign(D, { prog: S.tabs.Program.rows, log: S.tabs.Log.rows.slice(1) }), settings: { wdays: [0, 2, 4], planDays: 3 } }); await h.page.waitForTimeout(600);
  const own = await wk(h, 2); check("3-day plan: Mon, Wed, Fri", own === "1-2-3--", own); check("Monday's session on Wednesday: then Fri and Sun", (await mv(h, 2, own, "D1", 2)).s === "--1-2-3", await mv(h, 2, own, "D1", 2));
  await h.browser.close();

  // 8. cases from the review: trained another day without the tap, a forgotten set, an old week cleared, a moved start, new session numbers
  const at = (h, w, c, t) => h.ev(`(() => { const x = dayRows(${w}, "${c}")[0]; x.s[0].reps = "8"; x.s[0].rir = "2"; x.at = "${t}"; return 1; })()`), G = (S, k) => S.tabs.Daily.rows[11 + k][6] || "";
  const go = async (now, x) => { const S = F.make(seed()), h = await phone(S, now, x); await wait(h, "setTab !== undefined && !queue.length"); return [S, h]; };
  [S, h] = await go("2026-12-24T10:00:00"); await at(h, 2, "D4", "2026-12-22T10:00:00");
  await is("Thursday's session was trained on Tuesday: Tuesday's open session can take today", mv(h, 2, P, "D2", 3), "143256-"); await is("and the trained one can go to its own day", mv(h, 2, P, "D4", 1), "143256-");
  const lt = await list(h); check("Today lists the open session of Tuesday, and does not offer the one that is logged", /OPEN FROM TUE/i.test(lt) && /Already logged: Upper B/.test(lt) === false, lt);
  await at(h, 2, "D2", "2026-12-24T09:00:00"); await is("both trained on each other's day: one move puts both right", mv(h, 2, P, "D2", 3), "143256-"); await h.browser.close();
  [S, h] = await go("2026-12-24T10:00:00"); await at(h, 2, "D1", "2026-12-22T10:00:00"); await is("a session goes to the day it was trained: no open session lands on a day that is over", mv(h, 2, P, "D1", 1), "-132456"); await h.browser.close();

  [S, h] = await go("2026-12-21T18:00:00"); await show(h, 2, "D1"); await logSet(h, await idx(h, 2, "D1"), 0, 8, 2, 60); await wait(h, "!queue.length"); check("Monday's session marks Monday", G(S, 0) === "D1", G(S, 0)); await h.browser.close();
  h = await phone(S, TUE, { mut: D => Object.assign(D, { log: S.tabs.Log.rows.slice(1) }) }); await h.ev("loadAll()"); await wait(h, `dayRows(2, "D1").some(loggedSets)`); await show(h, 2, "D1");
  await h.ev("sdOpen.add(sessKey()); curEx = 1; render(); 1"); await logSet(h, (await idx(h, 2, "D1")) + 1, 0, 8, 2, 60); await wait(h, "!queue.length"); check("a forgotten set on Tuesday leaves Tuesday's mark free", G(S, 1) === "", G(S, 1));
  await show(h, 2, "D2"); await logSet(h, await idx(h, 2, "D2"), 0, 8, 2, 60); await wait(h, "!queue.length"); check("then Tuesday's session gets Tuesday's mark", G(S, 1) === "D2", G(S, 1)); await h.browser.close();

  [S, h] = await go("2026-12-24T10:00:00"); await at(h, 1, "D2", "2026-12-15T10:00:00"); await show(h, 2, "D2"); await logSet(h, await idx(h, 2, "D2"), 0, 8, 2, 60); await wait(h, "!queue.length"); const g1 = G(S, 3);
  await h.ev(`week = 1; dayRows(1, "D2")[0].s[0].reps = ""; unmarkSessionDone(); 1`); await wait(h, "!queue.length"); check("a set of week 1 cleared: today's mark of week 2's session stays", g1 === "D2" && G(S, 3) === "D2", [g1, G(S, 3)]);
  await h.ev(`swSet(2, "143256-"); 1`); await wait(h, "!queue.length"); await h.ev(`location.hash = "#me"; 1`); await h.page.waitForTimeout(400);
  const mvStart = async v => { await h.ev(`(() => { const e = document.createElement("input"); e.dataset.act = "start"; e.value = "${v}"; document.querySelector("#view").append(e); e.dispatchEvent(new Event("change", { bubbles: true })); })(); 1`); await h.page.waitForTimeout(500); };
  await mvStart("2026-12-21"); check("Week 1 start moved by a week: the changed week moves with it", (await h.ev("settings.days_w2")) === "2026-12-21|143256-" && (await wk(h, 2)) === "143256-", await h.ev("settings.days_w2")); await h.browser.close();

  [S, h] = await go("2026-12-13T10:00:00"); await h.ev(`swSet(1, "213456-"); 1`); await wait(h, "!queue.length"); await h.ev(`location.hash = "#plan/program"; 1`); await wait(h, `sheetRoute === "#plan"`); await h.ev(`openPlanEditor(); 1`); const free = await h.ev("!ped.locked");
  await h.ev(`ped.sessions.find(x => x.code === "D1").day = 6; savePlanEditor().catch(() => {}); 1`); await wait(h, `settings.days_w1 === "" && !queue.length`, 25000); check("sessions with new numbers after Edit plan: the old day change is gone", free && (await h.ev("settings.days_w1")) === "" && (await wk(h, 1)) === (await wk(h, 2)), [free, await wk(h, 1), await wk(h, 2)]);
  await h.browser.close();   [S, h] = await go("2026-12-27T10:00:00"); for (const c of ["D1", "D2", "D3", "D4", "D5"]) await at(h, 2, c, "2026-12-2" + c[1] + "T10:00:00"); const rd = await list(h);
  check("rest day: Swap offers the one session left, and names the logged ones", /OPEN FROM SAT/i.test(rd) && /Already logged: Lower A, Upper A, Lower B, Upper B, Lower C/.test(rd), rd); await at(h, 2, "D6", "2026-12-26T10:00:00"); check("all six logged: no Swap button", (await list(h)) === "");
  // the plan card of next week, the calendar file and the export use the week's own days
  await h.browser.close();   [S, h] = await go("2026-12-27T10:00:00"); await at(h, 2, "D4", "2026-12-22T10:00:00"); await h.ev(`settings.days_w2 = "2026-12-14|143256-"; settings.days_w3 = "2026-12-14|143256-"; settings.attPlan = { 3: { D4: { t: "18:30" } } }; location.hash = "#progress/review"; 1`); await h.page.waitForTimeout(1200);
  await lines(h); const lb = await h.ev(`[...document.querySelectorAll('[data-ri="15"] .attrow input')].map(e => e.dataset.attt.slice(2) + e.getAttribute("aria-label").slice(-4)).join()`); check("Plan next week names each session by its changed day, in day order", lb === "D1 Mon,D4 Tue,D3 Wed,D2 Thu,D5 Fri,D6 Sat", lb);
  const [dl] = await Promise.all([h.page.waitForEvent("download"), h.page.click('[data-act="attics"]')]); check("the calendar file has the changed day", /DTSTART:20261229T183000/.test(fs.readFileSync(await dl.path(), "utf8")));
  const csv = (await h.imp("setsCsv()")).split("\n").filter(l => /W2 D4/.test(l)); check("the export dates the set on the changed day", csv.length === 1 && /^2026-12-22/.test(csv[0]), csv);
  await h.ev("exLoad().then(() => 1)"); const said = await h.ev(`exApi.ask("when did I last do " + dayRows(2, "D4")[0].plain)`); check("Ask your log names the changed day", /22 Dec/.test(said) && !/24 Dec/.test(said), said);
  await h.ev(`location.hash = "#plan/week"; planWeek = 2; render(); 1`); await h.page.waitForTimeout(300); check("Plan > Week shows the link for this week and the Hold progress card, one after the other", await h.page.evaluate(() => { const a = document.querySelector('#view [data-act^=sw]'), b = document.getElementById("holdcard"); return !!a && !!b && a.getBoundingClientRect().bottom <= b.getBoundingClientRect().top && document.documentElement.scrollWidth <= innerWidth; }));
  await h.ev("setHold(true); 1"); await wait(h, "!queue.length"); check("Hold progress keeps the changed week", (await wk(h, 2)) === "143256-" && (await wk(h, 3)) === "143256-"); await h.ev("setHold(false); 1");
  check("no page errors (review cases)", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})();
