/* Kyle 28 Dec (two cards, "Yes, ask first"): (1) a set with an empty Load asks before it is saved, never on bodyweight or band lifts;
   (2) the tick of a saved set asks when another load was typed: change it, keep it, or remove the set. Real taps; read back from the sheet. */
const { open, check, until, rested } = require("../lib.js");
const N = "Pendulum squat";
const job = async (name, opt, f, want) => { let r, h; try {
  h = await open({ now: "2026-12-21T09:00:00", hash: "#train", token: true, sheet: true, ...opt }); const p = h.page; p.setDefaultTimeout(8000); await rested(h);
  const n = await h.ev(`rows.find(x => x.week === 2 && x.day === "D1" && x.plain === ${JSON.stringify(N)}).r`), C = `.card[data-r="${n}"] `, S = k => C + `.set[data-k="${k}"] `;
  if (opt.pre) await h.ev(opt.pre); await h.ev("curEx = 0; render(); 1");
  const type = async (q, v) => { await p.click(q); await p.keyboard.press("Control+A"); await p.keyboard.press("Delete"); if (v !== "") await p.keyboard.type(String(v)); }, idle = async () => { await p.waitForTimeout(1200); await until(h, "!saving.size && !queue.length"); };
  const t = { h, p, C, S, type, idle, load: v => type(C + "[data-a=load]", v), rir: (k, v) => p.click(S(k) + `.rir button[data-v="${v}"]`), tick: async k => { await p.click(S(k) + "[data-a=save]"); await p.waitForTimeout(300); }, ask: () => p.locator(C + ".oddask").allTextContents().then(a => a.join()),
    tap: async b => { await p.waitForTimeout(250); await p.locator(C + ".oddask button", { hasText: b }).first().click(); await idle(); }, open: k => p.click(S(k) + ".fsl"), plates: async v => { for (const k of [0, 1, 2]) await type(C + `[data-a=horn][data-k="${k}"]`, v[k]); } };
  t.set = async (k, load, reps) => { if (load != null) await (Array.isArray(load) ? t.plates(load) : t.load(load)); await type(S(k) + "[data-a=reps]", reps); await t.rir(k, 2); await t.tick(k); await idle(); };
  t.sheet = () => { const v = ((h.sheet.read(`Log!A${n}:AV${n}`) || [])[0] || []).map(String); return [[v[29], v[8], v[9]], [v[30], v[10], v[11]]].map(a => a.map(z => z || "").join()).join(" | ") + " H" + (v[7] || ""); };
  r = await f(t); if (h.errs.length) r += h.errs.slice(0, 2);
  } catch (e) { r = String(e).slice(0, 700); } if (h) await h.browser.close(); check(name, r === want, r); };
const tag = q => ({ pre: `setTag(mk(rows.find(x => x.week === 2 && x.day === "D1" && x.plain === "${N}")), "${q}"); 1` }), sw = n => ({ pre: `swapTo(rows.find(x => x.week === 2 && x.day === "D1" && x.plain === "${N}"), "${n}").then(() => 1)` }), TA = { pre: `D.lib[libRowOf("${N}")][20] = "TA"; 1` };
(async () => {
  await Promise.all([
    job("empty Load: it asks, Change it goes to the box, then the set saves with the load", {}, async t => { await t.set(0, "", 10); const q = await t.ask(), a = t.sheet(); await t.p.locator(t.C + ".oddask button", { hasText: "Change it" }).click(); const f = await t.p.evaluate(() => document.activeElement.dataset.a); await t.p.keyboard.type("25"); await t.tick(0); await t.idle(); return [/The Load box is empty/.test(q), a, f, t.sheet()].join(" / "); }, "true / ,, | ,, H / load / 25,10,2 | ,, H25"),
    job("empty Load: Yes, save it saves the set without a load, and set 2 does not ask again", {}, async t => { await t.set(0, "", 10); await t.tap("Yes, save it"); await t.set(1, null, 9); return t.sheet(); }, ",10,2 | ,9,2 H"),
    job("an assisted lift with an empty Load asks", sw("Assisted pull-up"), async t => { await t.set(0, "", 10); return /Load box is empty/.test(await t.ask()) + t.sheet(); }, "true,, | ,, H"),
    job("a band lift with an empty Load saves with no question", tag("band"), async t => { await t.set(0, "", 10); return t.sheet() + await t.ask(); }, ",10,2 | ,, H"),
  ]);
  await Promise.all([
    job("a bodyweight lift with an empty Load saves with no question", sw("Push-up"), async t => { await t.set(0, "", 10); return t.sheet() + await t.ask(); }, ",10,2 | ,, H"),
    job("another load is typed, the tick asks, more taps on the tick remove nothing, Change puts it in", {}, async t => { await t.set(0, 15, 12); await t.load(8); await t.tick(0); const q = await t.ask(); await t.p.waitForTimeout(600); await t.tick(0); await t.p.waitForTimeout(600); await t.tick(0); await t.idle(); const a = t.sheet(); await t.tap("Change to 8"); return [/Set 1 is saved with 15 kg. Change it to 8 kg\?/.test(q), a, t.sheet(), await t.ask()].join(" / "); }, "true / 15,12,2 | ,, H15 / 8,12,2 | ,, H8 / "),
    job("Keep closes the question: set 1 and the typed load stay, and set 2 gets the typed load", {}, async t => { await t.set(0, 60, 12); await t.load(50); await t.tick(0); await t.tap("Keep 60"); const b = await t.p.inputValue(t.C + "[data-a=load]"); await t.set(1, null, 10); return b + " " + t.sheet(); }, "50 60,12,2 | 50,10,2 H50"),
  ]);
  await Promise.all([
    job("the load for set 2 is typed, then the reps of set 1 are corrected: Keep saves the reps with the old load, the box keeps the typed load", {}, async t => { await t.set(0, 60, 12); await t.load(50); await t.open(0); await t.type(t.S(0) + "[data-a=reps]", 11); await t.tick(0); await t.tap("Keep 60"); return await t.p.inputValue(t.C + "[data-a=load]") + " " + t.sheet(); }, "50 60,11,2 | ,, H60"),
    job("Remove set 1 removes only that set", {}, async t => { await t.set(0, 60, 12); await t.set(1, 50, 10); await t.load(70); await t.tick(0); await t.tap("Remove set 1"); return t.sheet(); }, ",, | 50,10,2 H50"),
    job("set 1 changes, set 2 stays: the lift keeps the load of its last set (Log H)", {}, async t => { await t.set(0, 60, 12); await t.set(1, 50, 10); await t.load(65); await t.tick(0); await t.tap("Change to 65"); return t.sheet() + " " + await t.p.inputValue(t.C + "[data-a=load]"); }, "65,12,2 | 50,10,2 H50 50"),
  ]);
  await Promise.all([
    job("a set saved without a load gets one", {}, async t => { await t.set(0, "", 10); await t.tap("Yes, save it"); await t.load(25); await t.tick(0); const q = await t.ask(); await t.tap("Add 25"); return /saved without a load/.test(q) + " " + t.sheet(); }, "true 25,10,2 | ,, H25"),
    job("a load that is much bigger asks once more, and then goes in", {}, async t => { await t.set(0, 60, 12); await t.set(1, 60, 10); await t.load(650); await t.tick(0); await t.tap("Change to 650"); const q = await t.ask(); await t.tap("Yes, save it"); return /Are you sure/.test(q) + " " + t.sheet(); }, "true 650,12,2 | 60,10,2 H60"),
    job("torque arm: other plates with the same total ask, and go in; empty plate boxes ask too", TA, async t => { await t.set(0, [0, 0, 0], 12); const e = await t.ask(); await t.p.locator(t.C + ".oddask button", { hasText: "Change it" }).click(); await t.plates([20, 20, 20]); await t.tick(0); await t.idle(); await t.plates([10, 20, 30]); await t.tick(0); const q = await t.ask(); await t.tap("Change to 10 / 20 / 30"); return [/plate boxes are empty/.test(e), /saved with 20 \/ 20 \/ 20/.test(q), t.sheet(), await t.h.ev(`rows.find(x => x.week === 2 && x.day === "D1" && x.plain === "${N}").s[0].split`)].join(" "); }, "true true 60,12,2 | ,, H60 10/20/30"),
  ]);
  await Promise.all([
    job("a fast double tap on the tick, with a button of the question under the finger, removes and changes nothing", {}, async t => { await t.set(0, 60, 12); await t.load(50); await t.p.click(t.S(0) + "[data-a=save]"); for (const b of ["Remove set 1", "Change to 50"]) await t.p.evaluate(b => [...document.querySelectorAll(".oddask button")].find(e => e.textContent.startsWith(b))?.click(), b); await t.idle(); return t.sheet() + " " + /Change it to 50/.test(await t.ask()); }, "60,12,2 | ,, H60 true"),
    job("a change in the card closes the question: its buttons can not use an old answer", {}, async t => { const r = []; await t.set(0, 15, 12); await t.load(8); await t.tick(0); await t.type(t.C + "[data-a=load]", 9); r.push(await t.ask()); await t.tick(0); r.push(/Change it to 9/.test(await t.ask())); await t.type(t.S(0) + "[data-a=reps]", 11); r.push(await t.ask()); await t.rir(0, 1); await t.tick(0); r.push(/Remove/.test(await t.ask())); await t.p.click(t.C + "[data-a='ld+']"); r.push(await t.ask(), t.sheet()); return r.join("/"); }, "/true//false//15,12,2 | ,, H15"),
    job("Change to 8, then the Load is emptied: the set keeps its load and nothing stops", {}, async t => { await t.set(0, 15, 12); await t.load(8); await t.tick(0); await t.p.evaluate(q => { document.querySelector(q).value = ""; }, t.C + "[data-a=load]"); await t.tap("Change to 8"); await t.set(1, 20, 9); return t.sheet(); }, "15,12,2 | 20,9,2 H20"),
  ]);
  await Promise.all([
    job("a set saved without a load does not ask again when its reps are corrected", {}, async t => { await t.set(0, "", 10); await t.tap("Yes, save it"); await t.open(0); await t.type(t.S(0) + "[data-a=reps]", 9); await t.tick(0); await t.idle(); return await t.ask() + t.sheet(); }, ",9,2 | ,, H"),
    job("a new load keeps the stored RIR of 7", {}, async t => { await t.load(60); await t.type(t.S(0) + "[data-a=reps]", 12); await t.rir(0, 4); await t.tick(0); await t.idle(); await t.h.ev(`{ const x = rows.find(x => x.week === 2 && x.day === "D1" && x.plain === "${N}"); x.s[0].rir = "7"; writeLog(x, "sets").then(() => render()); }`); await t.idle(); await t.load(50); await t.tick(0); await t.tap("Change to 50"); return t.sheet(); }, "50,12,7 | ,, H50"),
    job("a cardio entry with an empty Load saves with no question", sw("12-3-30 treadmill workout"), async t => { await t.set(0, "", 10); return t.sheet() + await t.ask(); }, ",10,2 | ,, H"),
    job("a lift that never had a load in a past session does not ask", { pre: `{ const a = rows.filter(x => x.plain === "${N}"); a.forEach(x => { if (x.week < 2) { x.load = ""; x.s.forEach((z, i) => Object.assign(z, i ? {} : { reps: "10", rir: "2" }, { load: "" })); } }); a.some(x => x.week < 2) || 1 }` }, async t => { await t.set(0, "", 10); return t.sheet() + await t.ask(); }, ",10,2 | ,, H"),
  ]);
  const none = async t => { await t.set(0, "", 10); await t.tap("Yes, save it"); }, fix = async (t, k, reps) => { await t.open(k); await t.type(t.S(k) + "[data-a=reps]", reps); await t.tick(k); };
  await Promise.all([
    job("Leave it: the typed load does not go into the set, also not with a later tap or set", {}, async t => { await none(t); await t.load(25); await fix(t, 0, 9); await t.tap("Leave it"); const a = t.sheet(); await t.p.evaluate(q => document.querySelector(q)?.click(), t.S(0) + "[data-a=part]"); await t.idle(); const b = t.sheet(); return [a, b, await t.p.locator(t.S(0) + ".fsl").innerText().then(s => s.split("\n")[0])].join(" / "); }, ",9,2 | ,, H / ,9,2 | ,, H / 9 reps"),
  ]);
  await Promise.all([
    job("only the reps are corrected and the Load box is empty: the set keeps its own load", {}, async t => { await none(t); await t.set(1, 20, 9); await t.load(""); await fix(t, 1, 8); await t.idle(); return t.sheet() + await t.ask(); }, "20,10,2 | 20,8,2 H20"),
    job("the same on a bodyweight lift with 10 kg added", sw("Pull-up"), async t => { await t.set(0, 10, 8); await t.load(""); await fix(t, 0, 7); await t.idle(); return t.sheet() + await t.ask(); }, "10,7,2 | ,, H10"),
  ]);
  await Promise.all([
    job("torque arm: Keep leaves the plates of the next set in their boxes, also after a new read of the sheet", TA, async t => { await t.set(0, [20, 20, 20], 12); await t.plates([10, 10, 10]); await fix(t, 0, 11); await t.tap("Keep 60"); await t.h.ev("digest(); render(); 1"); const b = await t.p.locator(t.C + "[data-a=horn]").evaluateAll(e => e.map(z => z.value).join()); await t.set(1, null, 10); return b + " " + t.sheet(); }, "10,10,10 60,11,2 | 30,10,2 H30"),
    job("set 2 is saved without a load beside 60, then set 3 gets 50: set 2 does not change with it", {}, async t => { await t.set(0, 60, 12); await t.set(1, "", 9); await t.tap("Yes, save it"); const a = t.sheet(); await t.set(2, 50, 8); return a + " / " + t.sheet(); }, "60,12,2 | 60,9,2 H60 / 60,12,2 | 60,9,2 H50"),
    job("an old row with a load for the lift only: its set keeps that load when another set is added", { mut: D => { const v = D.log.find(v => v && String(v[0]) === "2" && v[1] === "D1" && String(v[26]) === N); v[7] = "60"; v[8] = "12"; v[9] = "2"; } }, async t => { const a = t.sheet(); await t.set(1, 50, 10); return a + " / " + t.sheet(); }, ",12,2 | ,, H60 / 60,12,2 | 50,10,2 H50"),
  ]);
})();
