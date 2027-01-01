/* #450: pin 7 logged on a machine, then a swap with "It was ... already", became 7 kg on the new lift with no word about it. Now the question
   says so, and says where to correct it. How sets are saved does not change. Real taps; read back from the sheet. */
const { open, check, until, rested } = require("../lib.js");
const N = "Pendulum squat", B = "Leg press (feet low)", U = (n, u) => `saveMach(${JSON.stringify(n)}, { 9: "${u}" });`;
const job = async (name, pre, f, want) => { let r, h; try {
  h = await open({ now: "2026-12-21T09:00:00", hash: "#train", token: true, sheet: true }); const p = h.page; p.setDefaultTimeout(8000); await rested(h);
  const n = await h.ev(`rows.find(x => x.week === 2 && x.day === "D1" && x.plain === "${N}").r`), C = `.card[data-r="${n}"] `, S = k => C + `.set[data-k="${k}"] `;
  await h.ev(`${pre} curEx = slideIx(dayRows(week, day), rows.find(x => x.r === ${n})); render(); 1`);
  const idle = async () => { await p.waitForTimeout(1200); await until(h, "!saving.size && !queue.length"); }, type = async (q, v) => { await p.click(q); await p.keyboard.press("Control+A"); await p.keyboard.type(String(v)); };
  const t = { h, p, idle, box: () => p.inputValue(C + "[data-a=load]"), load: v => type(C + "[data-a=load]", v), tick: k => p.click(S(k) + "[data-a=save]"), tap: async b => { await p.waitForTimeout(500); await p.locator(C + ".oddask button", { hasText: b }).click(); await idle(); },
    set: async (k, load, reps) => { await t.load(load); await type(S(k) + "[data-a=reps]", reps); await p.click(S(k) + '.rir button[data-v="2"]'); await t.tick(k); await idle(); },
    note: () => p.locator(".swapask").first().textContent(), ask: async b => { await h.ev(`swapTo(rows.find(x => x.r === ${n}), ${JSON.stringify(b)}); 1`); await p.waitForTimeout(300); return (await p.locator(".swapask button").allTextContents()).filter(l => /already/.test(l)).join(" | "); },
    swap: async (b, l) => { await t.ask(b); await t.tap(l || "already"); },
    // lift, load of the lift, then load x reps of sets 1 and 2, then the machine
    row: () => { const v = ((h.sheet.read(`Log!A${n}:AV${n}`) || [])[0] || []).map(String), g = i => v[i] || ""; return `${g(26)} H${g(7)} ${g(29)}x${g(8)} ${g(30)}x${g(10)} ${g(45)}`.trim(); } };
  r = await f(t); if (h.errs.length) r += h.errs.slice(0, 2);
  } catch (e) { r = String(e).slice(0, 700); } if (h) await h.browser.close(); check(name, r === want, r); };
(async () => {
  await Promise.all([
    job("a pin number: the question says that it counts as kg, and nothing changes before the answer", U(N, "pin"), async t => { await t.set(0, 7, 8); const q = await t.ask(B); return [q, /saved load counts as 7 kg\. If that is wrong, correct it on the set after the swap/.test(await t.note()), t.row()].join(" / "); }, `It was ${B} already, with 7 kg / true / ${N} H7 7x8 x`),
    job("a level number too, and two sets name both loads", U(N, "num"), async t => { await t.set(0, 7, 8); await t.set(1, 9, 6); return t.ask(B); }, `They were ${B} already, with 7 kg, 9 kg`),
    job("a saved machine with pins", `${U(N + " @ Stack", "pin")} setVariant(rows.find(x => x.week === 2 && x.day === "D1" && x.plain === "${N}"), "Stack");`, async t => { await t.set(0, 7, 8); return t.ask(B); }, `It was ${B} already, with 7 kg`),
    job("the answer keeps the set, and a wrong load is corrected on the set as the question says", U(N, "pin"), async t => { await t.set(0, 7, 8); await t.swap(B); const a = t.row(); await t.load(60); await t.tick(0); await t.tap("Change to 60"); return a + " / " + t.row(); }, `${B} H7 7x8 x / ${B} H60 60x8 x`),
  ]);
  await Promise.all([
    job("two sets: each is corrected on its own", U(N, "pin"), async t => { await t.set(0, 7, 8); await t.set(1, 9, 6); await t.swap(B); await t.load(60); await t.tick(0); await t.tap("Change to 60"); await t.tap("Yes, save it"); await t.load(65); await t.tick(1); await t.tap("Change to 65"); return t.row(); }, `${B} H65 60x8 65x6`),
    job("from one pin machine to another: the old question", U(N, "pin") + U(B, "pin"), async t => { await t.set(0, 7, 8); return [await t.ask(B), /counts as/.test(await t.note())].join(" "); }, `It was ${B} already false`),
    job("kg to kg: the old question", "", async t => { await t.set(0, 60, 8); return [await t.ask(B), /counts as/.test(await t.note())].join(" "); }, `It was ${B} already false`),
    job("the load of the set changes while the question is open: the question closes", U(N, "pin"), async t => { await t.set(0, 7, 8); await t.ask(B); await t.load(9); await t.tick(0); await t.tap("Change to pin 9"); return t.row() + " " + await t.p.locator(".swapask").count(); }, `${N} H9 9x8 x 0`),
  ]);
})();
