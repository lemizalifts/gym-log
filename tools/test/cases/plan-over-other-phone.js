/* 28 Dec: a plan saved on one phone, while another phone has just logged a set in the same block. The first phone did not know the set, so
   the new lifts were written over the old ones and the set was on another lift. */
const { open, check, until, rested } = require("../lib.js");
const O = { now: "2026-12-21T09:00:00", hash: "#train", token: true, sheet: true, mut: D => D.log.forEach(v => { for (let c = 7; c < v.length; c++) if (c < 20 || c >= 29) v[c] = ""; }) };
const drain = h => until(h, "!saving.size && !queue.length", 15000);
const PLAN = { weeks: Array.from({ length: 9 }, (_, i) => ({ w: i + 1, deload: false, sessions: [0, 1, 2].map(s => ({ name: "Day " + (s + 1), ex: ["Zercher squat", "Kroc row", "Larsen press"].map(x => ({ name: x + (s ? " " + "BC"[s - 1] : ""), sets: 3, reps: "8-12", rir: "1-2" })) })) })) };
const save = async h => { const w = await h.plan(`writePlan(${JSON.stringify(PLAN)}, {}).then(() => "written", e => e.code + ": " + e.msg)`); await drain(h); return w; };
const sets = h => (h.sheet.read("Log!A5:AV700") || []).filter(v => v[8]).map(v => [v[2], v[7], v[8]].join());
const LOG = r => /ranges=Log!A5:R700&value/.test(decodeURIComponent(r.request().url()));   // the read just before the write
const other = h => h.sheet.write("Log!H30:I30", [["60", "11"]], "RAW");   // a set of the other phone
const build = async (h, first) => { await h.plan("(location.hash = '#plan/build', 1)"); await h.page.waitForTimeout(500); await h.ev(`(pb = { o: Object.assign(pbDefaults(), { exp: "new", days: 3, mins: 60, kit: "full", pri: [] }), ${first ? "first" : "edit"}: true }, pb.plan = pbBuild(pb.o), render(), 1)`); await h.page.waitForTimeout(500); };
const press = h => h.page.evaluate(() => document.querySelector("[data-act=pbuse]").click()), said = h => h.page.evaluate(() => (document.querySelector("#pbmsg") || {}).textContent);
const OWN = { sheetMode: "own", sheetReady: true, planDays: 6, days_w3: "2026-12-14|213456-" };
const job = async (name, o, f) => { const h = await open({ ...O, ...o }); try { await rested(h); await h.page.waitForTimeout(2500); await drain(h); await f(h); } catch (e) { check(name + ": the steps ran", false, String(e).slice(0, 300)); } check(name + ": no error in the page", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close(); };
const two = async () => {
  const a = await open(O); await rested(a); const b = await open({ ...O, sheet: a.sheet }); await rested(b);
  const nm = await b.ev("dayRows(week, day)[0].name"), days = await a.ev("settings.planDays || 0");
  await b.ev('(x => { x.load = "60"; Object.assign(x.s[0], { reps: "11", rir: "2", load: "60" }); void writeLog(x, "sets"); return 1; })(dayRows(week, day)[0])'); await drain(b);
  const w = await save(a); check("the set of the other phone stays on its lift", sets(a).join("|") === `${nm},60,11`, [w, sets(a)]);
  check("the app says why the plan was not saved", /^plan: This block already has a logged set/.test(w), w); check("the settings of the running plan stay", (await a.ev("settings.planDays || 0")) === days);
  check("the phone knows the set a moment later", await until(a, "rows.some(x => x.s[0].reps === '11')", 10000)); check("the next try offers a new block", /starts a new block/.test(await save(a)));
  a.sheet.write("Log!H5:R398", Array.from({ length: 394 }, () => Array(11).fill("")), "RAW"); await a.ev("loadAll().then(() => 1)"); const ok = await save(a);
  check("with no set in the block, the plan is saved", ok === "written" && /Zercher squat/.test(JSON.stringify(a.sheet.read("Log!C5:C20"))), ok);
  const e = [a, b].flatMap(h => h.errs); check("no error in the page", !e.length, e.slice(0, 3)); for (const h of [a, b]) await h.browser.close();
};
// the read is held. The phone still has the settings of the plan that runs, and a set logged on this phone in that time stops the plan
const held = async h => { let on = 1, free; const gone = new Promise(r => { free = r; }), at = new Promise(r => h.page.route(/sheets\.googleapis/, async rt => { if (!on || !LOG(rt)) return rt.fallback(); on = 0; const v = h.sheet.handle("GET", rt.request().url()); r(); await gone; return rt.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(v.body) }); }));
  const w = save(h); await at; return { w, free }; };
Promise.all([two(),
  job("a set of this phone during the read", { settings: OWN }, async h => { const nm = await h.ev("rows.find(x => x.r === 30).name"), set = () => h.ev("JSON.stringify([settings.planDays, settings.days_w3, ls.get('gl.settings', {}).planDays])"), was = await set(), { w, free } = await held(h), mid = await set();
    await h.ev('(x => { x.load = "60"; Object.assign(x.s[0], { reps: "11", rir: "2", load: "60" }); void writeLog(x, "sets"); return 1; })(rows.find(x => x.r === 30))'); await h.page.waitForTimeout(3000); free(); const m = await w;
    check("the settings of the plan that runs stay during the read", mid === was && was.startsWith("[6,"), [was, mid]); check("the set stays on its lift", /^plan: /.test(m) && sets(h).join("|") === `${nm},60,11`, [nm, m, sets(h)]); check("and the settings stay after it", (await set()) === was, await set()); }),
  job("a change that waits, with no reps", { settings: OWN }, async h => { const { w, free } = await held(h), C = () => JSON.stringify(h.sheet.read("Log!C30:C30")), was = C(); await h.page.route(/values:batchUpdate/, rt => /Log!AB30/.test(rt.request().postData() || "") ? rt.abort() : rt.fallback()); await h.ev('(void enqueue([{ range: "Log!AB30", values: [["5"]] }]), 1)'); free(); const m = await Promise.race([w, h.page.waitForTimeout(20000).then(() => "")]);
    check("a change for a row of the Log that waits stops the plan", /^plan: .*still saving/.test(m) && C() === was, [m, was, C()]); }),
  job("a setting during the read", { settings: OWN }, async h => { const { w, free } = await held(h); h.state.mode = "ok"; await h.ev(`(void enqueue([{ range: "'App settings'!A40:C40", values: [["z40", "1", "1"]] }]), 1)`); free(); check("a setting that waits does not stop the plan", (await w) === "written", await w); }),
  ...[1, 0].map(first => job(first ? "the first plan page" : "Plan, Build", { settings: OWN }, async h => { await build(h, first); other(h); await press(h); await h.page.waitForTimeout(4000); const t = await said(h); check((first ? "the first plan page" : "Plan, Build") + ": the reason stays on the page", /This block already has a logged set/.test(t || ""), t); })),
  job("a new block after the refusal", { settings: OWN }, async h => { h.sheet.write("Daily!A6", [["10 Dec 26"]], "USER_ENTERED"); h.page.on("dialog", d => d.accept().catch(() => {})); await build(h); other(h); await press(h); await until(h, "rows.some(x => x.s[0].reps === '11')", 10000); await h.page.waitForTimeout(1500); const t = await said(h);
    const m = await h.plan(`(async p => { try { await nbReady(planClean(p), (await nbMeta()).last); } catch (e) { return String(e.msg || e.code || e); } nb.date = "2026-12-28"; await nbGo(); return nb.st + nb.msg; })(${JSON.stringify(PLAN)})`); await drain(h); await h.ev("(render(), 1)"); await h.page.waitForTimeout(500);
    const u = await h.page.evaluate(() => !!document.querySelector("[data-act=pbuse]")), z = await said(h); check("the reason goes with the block", /logged set/.test(t || "") && /^done/.test(m) && u && z === "", [t, m, u, z]); }),
  job("the reload gets no answer", { settings: OWN }, async h => { await build(h, 1); other(h); let seen = 0; await h.page.route(/googleapis/, rt => { if (seen) return; if (LOG(rt)) seen = 1; return rt.fallback(); }); await press(h); await h.page.waitForTimeout(3000);
    const b = await h.page.evaluate(() => { const b = document.querySelector("[data-act=pbuse]"); return [b.textContent, b.disabled]; }); check("the button is free and the reason shows", b.join() === "Try again,false" && /logged set/.test(await said(h)), [b, await said(h)]); }),
]).then(() => process.exit());
