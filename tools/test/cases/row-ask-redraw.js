/* 31 Dec, the last questions of a Train card: "later weeks too?", "how many were left?" and the offer of another load are
   held on the row object, so a new read of the sheet dropped them. They stay now, but only while the sheet, the lift, its
   sets and its flags are as they were: an old offer must not come back. */
const { open, check, until, rested } = require("../lib.js");
const N = "Pendulum squat", B = "Leg press (feet low)";
const job = async (name, f, want) => { let r, h; try {
  h = await open({ now: "2026-12-21T09:00:00", hash: "#train", token: true, sheet: true }); const p = h.page; p.setDefaultTimeout(8000); await rested(h);
  const n = await h.ev(`rows.find(x => x.week === 2 && x.day === "D1" && x.plain === ${JSON.stringify(N)}).r`), C = `.card[data-r="${n}"] `, S = k => C + `.set[data-k="${k}"] `;
  await h.ev(`curEx = slideIx(dayRows(week, day), rows.find(x => x.r === ${n})); render(); 1`);
  const type = async (q, v) => { await p.click(q); await p.keyboard.press("Control+A"); await p.keyboard.type(String(v)); };
  const idle = async () => { await p.waitForTimeout(1200); await until(h, "!saving.size && !queue.length"); };
  const tap = async q => { await p.locator(C + q).first().click(); await idle(); };
  const set = async () => { await type(C + "[data-a=load]", 60); await type(S(0) + "[data-a=reps]", 12); await tap('.set[data-k="0"] .rir button[data-v="2"]'); await tap('.set[data-k="0"] [data-a=save]'); };
  const t = { h, p, C, n, tap, set, count: q => p.locator(C + q).count(),
    // a new read of the sheet: new row objects. change = what another phone wrote to this row (v = its Log row)
    read: async (change = "") => { await h.ev(`(() => { const log = Array.from(D.log), v = log[${n} - 5] = log[${n} - 5].slice(); ${change}; D = { ...D, log }; digest(); render(); })()`); await p.waitForTimeout(500); },
    swap: async () => { await p.evaluate(([q, b]) => { const s = document.querySelector(q + "[data-a=swap]"); if (![...s.options].some(o => o.value === b)) s.add(new Option(b)); s.value = b; s.dispatchEvent(new Event("change", { bubbles: true })); }, [C, B]); await idle(); },
    fresh: async () => { await set(); await h.ev(`rows.find(x => x.r === ${n})._fresh = 0; render(); 1`); },
    offer: async () => { await set(); await tap("[data-a=fP]"); await tap('.painbox [data-a=pv][data-v="4"]'); } };
  r = await f(t); if (h.errs.length) r += h.errs.slice(0, 2);
  } catch (e) { r = String(e).slice(0, 700); } if (h) await h.browser.close(); check(name, r === want, r); };
// there before the read, and there after it
const over = async (t, q, change) => { const a = await t.count(q); await t.read(change); return `${a > 0}/${await t.count(q) === a}/${await t.count(q)}`.replace(/\/[1-9]\d*$/, "/some"); };
const stays = "true/true/some", goes = "true/false/0";
const FWD = "[data-a=fwdno]", FRESH = "[data-a=fresh]", BUMP = ".bump [data-a=bumpx]";
(async () => {
  await Promise.all([
    job("later weeks too: stays over a new read", async t => { await t.swap(); return over(t, FWD); }, stays),
    job("later weeks too: goes when the other phone swapped the lift again", async t => { await t.swap(); return over(t, FWD, `v[26] = "Hack squat"`); }, goes),
    job("later weeks too: goes when the sheet is another one", async t => { await t.swap(); const a = await t.count(FWD); await t.h.ev(`D = { ...D, sid: "other", log: D.log.slice() }; digest(); render(); 1`); await t.p.waitForTimeout(500); return `${a > 0}/${await t.count(FWD)}`; }, "true/0"),
    job("later weeks too: goes when the other phone changed a later week", async t => { await t.swap(); const r = await t.h.ev(`rows.find(x => x.week === 3 && x.day === "D1" && x.orig === "${N}").r`), a = await t.count(FWD); await t.h.ev(`(() => { const log = Array.from(D.log), v = log[${r} - 5] = log[${r} - 5].slice(); while (v.length < 27) v.push(""); v[26] = "Hack squat"; D = { ...D, log }; digest(); render(); })()`); await t.p.waitForTimeout(500); return `${a > 0}/${await t.count(FWD)}`; }, "true/0"),
    job("later weeks too: an answer stays an answer", async t => { await t.swap(); await t.tap(FWD); await t.read(); return String(await t.count(FWD)); }, "0"),
  ]);
  await Promise.all([
    job("how many were left: stays over a new read", async t => { await t.fresh(); return over(t, FRESH); }, stays),
    job("how many were left: goes when the RIR of the set was changed", async t => { await t.fresh(); return over(t, FRESH, `v[9] = "0"`); }, goes),
    job("how many were left: goes when the load of the set was changed", async t => { await t.fresh(); return over(t, FRESH, `v[29] = "70"; v[7] = "70"`); }, goes),
  ]);
  await Promise.all([
    job("load offer: stays over a new read, and Keep answers it", async t => { await t.offer(); const a = await over(t, BUMP); await t.tap(BUMP); await t.read(); return a + " " + await t.count(BUMP); }, stays + " 0"),
    job("load offer: goes when the pain flag was removed", async t => { await t.offer(); return over(t, BUMP, `v[18] = ""`); }, goes),
    job("load offer: goes when the reps of the set were changed", async t => { await t.offer(); return over(t, BUMP, `v[8] = "5"`); }, goes),
  ]);
})();
