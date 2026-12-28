/* 28 Dec: the Log rows change places in the sheet (sorted on a PC, a lift added above) while a set is typed on Train. The typed set and load
   went to the lift that now has the old row or place. Each must stay with its own lift. Real keys and taps; the sets are read back from the sheet. */
const { open, check, until, rested } = require("../lib.js");
const A = "Pendulum squat", B = "Leg press (feet low)", pad = v => { v = (v || []).slice(); while (v.length < 48) v.push(""); return v; };
const go = async (opt = {}) => {
  const h = await open({ now: "2026-12-21T09:00:00", hash: "#train", token: true, sheet: true, ...opt }), p = h.page; p.setDefaultTimeout(15000); if (!opt.hash) await rested(h);
  const R = await h.ev(`[${JSON.stringify(A)}, ${JSON.stringify(B)}].map(n => rows.find(x => x.week === 2 && x.day === "D1" && x.plain === n).r)`), C = n => `.card:has(.h2btn:text-is("${n}")) `;
  if (!opt.hash) await h.ev(`curEx = 0; render(); 1`);
  const row = r => pad((h.sheet.read(`Log!A${r}:AV${r}`) || [])[0]), put = (r, v) => h.sheet.write(`Log!A${r}:AV${r}`, [v], "RAW");
  const swap = () => { const [a, b] = R.map(row); put(R[0], b); put(R[1], a); };
  const type = async (n, a, v, k = 0) => { await p.click(C(n) + (a === "load" ? "[data-a=load]" : `.set[data-k="${k}"] [data-a=${a}]`)); await p.keyboard.press("Control+A"); await p.keyboard.type(String(v)); };
  const save = async (n, rir = 2, k = 0) => { await p.click(C(n) + `.set[data-k="${k}"] .rir button[data-v="${rir}"]`); await p.click(C(n) + `.set[data-k="${k}"] [data-a=save]`); };
  // what the sheet holds for each lift: load of set 1, reps of set 1 and 2
  const end = async () => { await p.waitForTimeout(400); await until(h, "!saving.size && !queue.length"); const out = {};
    for (const v of h.sheet.read("Log!A5:AV700").map(pad)) if (+v[0] === 2 && v[1] === "D1" || R.some(r => row(r)[2] === v[2] && row(r)[0] === v[0] && row(r)[1] === v[1])) if (v[8] || v[10]) out[v[26] || v[2]] = [v[29], v[8], v[10]].join(); out.errs = h.errs.slice(0, 2); await h.browser.close(); return out; };
  return { h, p, R, C, row, put, swap, type, save, end, read: () => h.ev("refresh(false).then(() => 1)") }; };
const is = (o, want) => JSON.stringify(o) === JSON.stringify({ ...want, errs: [] });
const job = async (name, opt, f, want) => { let r; try { const t = await go(opt); r = await f(t) || await t.end(); } catch (e) { r = String(e).slice(0, 900); } check(name, is(r, want), r); };
(async () => {
  await Promise.all([
    job("two lifts change places while reps are typed: the set goes to the lift it was typed on", {}, async t => { await t.type(A, "load", 60); await t.type(A, "reps", 1); t.swap(); await t.read(); await t.p.keyboard.type("1"); await t.save(A); }, { [A]: "60,11," }),
    job("PC layout: the same", { vp: [1440, 900], ls: { "gl.phonelay": false } }, async t => { await t.type(A, "load", 60); await t.type(A, "reps", 1); t.swap(); await t.read(); await t.p.keyboard.type("1"); await t.save(A); }, { [A]: "60,11," }),
    job("they change places with nothing in the cursor: the same lift stays open and keeps its typed load and reps", {}, async t => { await t.type(A, "load", 60); await t.type(A, "reps", 11); await t.p.evaluate(() => document.activeElement.blur()); t.swap(); await t.read(); await t.save(A); }, { [A]: "60,11," }),
  ]);
  await Promise.all([
    job("the app is closed with a typed set, the lifts change places, the app opens again", {}, async t => { await t.type(A, "load", 60); await t.type(A, "reps", 11); await t.p.waitForTimeout(500); t.swap(); await t.p.reload(); await rested(t.h); await t.h.ev("sessLoad().then(() => 1)"); await t.p.waitForTimeout(300); await t.save(A); }, { [A]: "60,11," }),
    job("the lift that is typed on goes away in the sheet: its set goes to no other lift", {}, async t => { await t.type(A, "load", 60); await t.type(A, "reps", 11); t.put(t.R[0], t.row(t.R[1])); t.put(t.R[1], pad([])); await t.read(); await t.p.waitForTimeout(400);
      const left = await t.p.evaluate(() => [...document.querySelectorAll("#view .card[data-i] :is([data-a=reps],[data-a=load])")].filter(e => /^(11|60)$/.test(e.value)).length); if (left) return { left }; }, {}),
    job("another device swaps the lift that is typed on: the set does not go to the new lift", {}, async t => { await t.type(A, "load", 60); await t.type(A, "reps", 11); const v = t.row(t.R[0]); v[26] = "Hack squat"; t.put(t.R[0], v); await t.read(); await t.p.waitForTimeout(400);
      const s = await t.p.evaluate(() => { const c = [...document.querySelectorAll("#view .card[data-i]")].find(c => c.querySelector(".h2btn").textContent === "Hack squat"); return c && [c.querySelector("[data-a=load]").value, c.querySelector("[data-a=reps]").value]; }); if (!s || s.includes("11") || s.includes("60")) return { s }; }, {}),
    job("a badge of the lift changes in the sheet: the typed set stays", {}, async t => { await t.type(A, "load", 60); await t.type(A, "reps", 1); const v = t.row(t.R[0]); v[2] += " [LP]"; t.put(t.R[0], v); await t.read(); await t.p.keyboard.type("1"); await t.save(A); }, { [A]: "60,11," }),
  ]);
  // from the review: set 1 waits on the phone (no signal) when the rows change places. It lay on the other lift's row, and saving set 2 wiped it
  await job("set 1 waits for a signal, the lifts change places, set 2 is saved at once", {}, async t => { await t.type(A, "load", 60); await t.type(A, "reps", 12); t.h.state.mode = "offline"; await t.save(A); await t.p.waitForTimeout(600); await t.type(A, "reps", 1, 1); t.swap(); t.h.state.mode = "ok"; await t.read();
    await t.p.keyboard.type("0"); await t.save(A, 2, 1); await t.p.waitForTimeout(2500); }, { [A]: "60,12,10" });
  await job("Today: a box that is being typed in keeps the cursor when another device swaps a lift", { hash: "#today" }, async t => { await t.p.evaluate(() => document.querySelectorAll("#view details").forEach(d => { d.open = true; })); await t.p.locator('#view input[data-hm="m"]').first().click(); await t.p.keyboard.press("Control+A"); await t.p.keyboard.type("4");
    const v = t.row(t.R[0]); v[26] = "Hack squat"; t.put(t.R[0], v); await t.read(); await t.p.waitForTimeout(400); await t.p.keyboard.type("5"); const m = await t.p.evaluate(() => document.activeElement.value); if (m !== "45") return { m }; }, {});
  // the set before it is still on its way when the rows change places
  await job("set 1 is saved, set 2 is typed, then the lifts change places", {}, async t => { await t.type(A, "load", 60); await t.type(A, "reps", 12); await t.save(A); await t.type(A, "reps", 1, 1); t.swap(); await t.read(); await t.p.keyboard.type("0"); await t.save(A, 1, 1); }, { [A]: "60,12,10" });
  // from the second review: the typed load and set are kept by the name of the lift, and a swap or a rename changes that name
  const re = async t => { await t.p.evaluate(() => document.activeElement.blur()); await t.p.waitForTimeout(400); await t.p.reload(); await rested(t.h); await t.h.ev("sessLoad().then(() => 1)"); await t.p.waitForTimeout(300); };
  const typed = async t => { await t.type(A, "load", 60); await t.type(A, "reps", 11); await re(t); }, swapTo = (t, a, b) => t.h.ev(`swapTo(rows.find(x => x.week === 2 && x.day === "D1" && x.plain === ${JSON.stringify(a)}), ${JSON.stringify(b)}).then(() => 1)`);
  await Promise.all([
    job("typed, app opened again, then the lift is swapped: load and reps go with the card", {}, async t => { await typed(t); await swapTo(t, A, "Hack squat"); await t.p.waitForTimeout(400); await t.save("Hack squat"); }, { "Hack squat": "60,11," }),
    job("typed, swapped and saved, then another lift is swapped to the first name: that card is empty", {}, async t => { await typed(t); await swapTo(t, A, "Hack squat"); await t.p.waitForTimeout(400); await t.save("Hack squat"); await t.p.waitForTimeout(1200); await swapTo(t, B, A); await t.p.waitForTimeout(400);
      const s = await t.p.evaluate(n => { const c = [...document.querySelectorAll("#view .card[data-i]")].find(c => c.querySelector(".h2btn").textContent === n); return c && [c.querySelector("[data-a=load]").value, c.querySelector("[data-a=reps]").value]; }, A); if (!s || s.includes("11") || s.includes("60")) return { s }; }, { "Hack squat": "60,11," }),
    job("typed, then the lift gets a new name in the library: load and reps stay", {}, async t => { await typed(t); await t.h.ev('location.hash = "#plan/machines"; 1'); await t.p.waitForTimeout(600); await t.h.plan(`renameLift(${JSON.stringify(A)}, "Pendulum XL", libList().find(e => e.name === ${JSON.stringify(A)}).cred).then(() => 1)`);
      await t.h.ev('location.hash = "#train"; 1'); await t.p.waitForTimeout(600); await t.save("Pendulum XL"); }, { "Pendulum XL": "60,11," }),
    job("typed on the own sheet, then the coach swaps that lift for a client: the own card keeps its set", {}, async t => { await typed(t); await t.h.ev('ls.set("gl.cview", { id: "y", name: "L", at: 1 }); cvReload().then(() => 1)'); await t.h.ev('location.hash = "#train"; 1'); await t.p.waitForTimeout(600); await swapTo(t, A, "Hack squat"); await t.p.waitForTimeout(300);
      const s = await t.h.ev('Object.keys(ls.get("gl.loaddraft", {})).join()'); if (s !== "2|D1|" + A) return { s }; }, {}),
    job("typed, then the plan editor puts another lift in its place: load and reps stay on the card", {}, async t => { const r = await t.h.ev('rows.find(x => x.week === 1 && x.day === "D2").r'), v = t.row(r); v[7] = "40"; v[8] = "8"; v[9] = "2"; t.put(r, v); await t.read(); await typed(t); await t.h.ev('location.hash = "#plan/program"; 1'); await until(t.h, '!!document.querySelector("[data-act=pled]")'); await t.p.evaluate(() => document.querySelector("[data-act=pled]").click()); await until(t.h, "ped && ped.locked");
      await t.h.ev(`(() => { const x = ped.sessions.find(S => S.code === "D1").ex.find(e => stripTags(e.name) === ${JSON.stringify(A)}); x.was = x.name; x.name = "Hack squat"; return 1; })()`); await t.p.evaluate(() => document.querySelector("[data-act=pedsave]").click()); await until(t.h, "!ped && !queue.length", 25000);
      await t.h.ev('location.hash = "#train"; 1'); await t.p.waitForTimeout(600); await t.save("Hack squat"); }, { "Hack squat": "60,11," }),
  ]);
})();
