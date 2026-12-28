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
    tap: async b => { await p.locator(C + ".oddask button", { hasText: b }).first().click(); await idle(); }, open: k => p.click(S(k) + ".fsl"), plates: async v => { for (const k of [0, 1, 2]) await type(C + `[data-a=horn][data-k="${k}"]`, v[k]); } };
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
    job("the load for set 2 is typed, then the reps of set 1 are corrected: Keep saves the reps with the old load, the box keeps the typed load", {}, async t => { await t.set(0, 60, 12); await t.load(50); await t.open(0); await t.type(t.S(0) + "[data-a=reps]", 11); await t.tick(0); await t.tap("Keep 60"); return await t.p.inputValue(t.C + "[data-a=load]") + " " + t.sheet().split(" H")[0]; }, "50 60,11,2 | ,,"),
    job("Remove set 1 removes only that set", {}, async t => { await t.set(0, 60, 12); await t.set(1, 50, 10); await t.load(70); await t.tick(0); await t.tap("Remove set 1"); return t.sheet().split(" H")[0]; }, ",, | 50,10,2"),
    job("set 1 changes, set 2 stays: the lift keeps the load of its last set (Log H)", {}, async t => { await t.set(0, 60, 12); await t.set(1, 50, 10); await t.load(65); await t.tick(0); await t.tap("Change to 65"); return t.sheet() + " " + await t.p.inputValue(t.C + "[data-a=load]"); }, "65,12,2 | 50,10,2 H50 50"),
  ]);
  await Promise.all([
    job("a set saved without a load gets one", {}, async t => { await t.set(0, "", 10); await t.tap("Yes, save it"); await t.load(25); await t.tick(0); const q = await t.ask(); await t.tap("Add 25"); return /saved without a load/.test(q) + " " + t.sheet(); }, "true 25,10,2 | ,, H25"),
    job("a load that is much bigger asks once more, and then goes in", {}, async t => { await t.set(0, 60, 12); await t.set(1, 60, 10); await t.load(650); await t.tick(0); await t.tap("Change to 650"); const q = await t.ask(); await t.tap("Yes, save it"); return /Are you sure/.test(q) + " " + t.sheet().split(" H")[0]; }, "true 650,12,2 | 60,10,2"),
    job("torque arm: other plates with the same total ask, and go in; empty plate boxes ask too", TA, async t => { await t.set(0, [0, 0, 0], 12); const e = await t.ask(); await t.p.locator(t.C + ".oddask button", { hasText: "Change it" }).click(); await t.plates([20, 20, 20]); await t.tick(0); await t.idle(); await t.plates([10, 20, 30]); await t.tick(0); const q = await t.ask(); await t.tap("Change to 10 / 20 / 30"); return [/plate boxes are empty/.test(e), /saved with 20 \/ 20 \/ 20/.test(q), t.sheet(), await t.h.ev(`rows.find(x => x.week === 2 && x.day === "D1" && x.plain === "${N}").s[0].split`)].join(" "); }, "true true 60,12,2 | ,, H60 10/20/30"),
  ]);
})();
