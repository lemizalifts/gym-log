/* Kyle 28 Dec (card, "Yes, ask first"): a swap after a done set moved that set to the new lift with no question. Now it asks:
   keep the set and do the rest as the new lift, it was the new lift already, or cancel. A swap before set 1 stays one tap. */
const { open, check, until, rested, logSet } = require("../lib.js");
const N = "Pendulum squat", B = "Leg press (feet low)";
const job = async (name, opt, f, want) => { let r, h; try {
  h = await open({ now: "2026-12-21T09:00:00", hash: "#train", token: true, sheet: true, ...opt }); const p = h.page; p.setDefaultTimeout(8000); await rested(h);
  const n = await h.ev(`rows.find(x => x.week === 2 && x.day === "D1" && x.plain === ${JSON.stringify(N)}).r`), C = `.card[data-r="${n}"] `, S = k => C + `.set[data-k="${k}"] `;
  await h.ev(`curEx = slideIx(dayRows(week, day), rows.find(x => x.r === ${n})); render(); 1`);
  const idle = async () => { await p.waitForTimeout(1200); await until(h, "!saving.size && !queue.length"); }, type = async (q, v) => { await p.click(q); await p.keyboard.press("Control+A"); await p.keyboard.type(String(v)); };
  const t = { h, p, C, n, idle, swap: async b => { await p.evaluate(([q, b]) => { const s = document.querySelector(q + "[data-a=swap]"); if (![...s.options].some(o => o.value === b || o.text === b)) s.add(new Option(b)); s.value = b; s.dispatchEvent(new Event("change", { bubbles: true })); }, [C, b]); await p.waitForTimeout(600); },
    ask: () => p.locator(".swapask").allTextContents().then(a => a.join()), tap: async b => { await p.locator(".swapask button", { hasText: b }).click(); await idle(); } };
  t.set = async (k, load, reps) => { await type(C + "[data-a=load]", load); await type(S(k) + "[data-a=reps]", reps); await p.click(S(k) + '.rir button[data-v="2"]'); await p.click(S(k) + "[data-a=save]"); await idle(); };
  // name, planned sets, load and reps of set 1 and 2, as the sheet has them
  t.row = r => { const v = ((h.sheet.read(`Log!A${r}:AV${r}`) || [])[0] || []).map(String); return [v[26], v[3], v[29], v[8], v[10]].map(z => z || "").join(); };
  t.added = async () => { const a = JSON.parse(await h.ev(`JSON.stringify(rows.filter(x => x.week === 2 && x.day === "D1" && x.added).map(x => x.r))`)); return a.map(t.row).join(";"); };
  t.plan = +((h.sheet.read(`Log!D${n}`) || [])[0] || [])[0];
  r = await f(t); if (h.errs.length) r += h.errs.slice(0, 2);
  } catch (e) { r = String(e).slice(0, 700); } if (h) await h.browser.close(); check(name, r === want, r); };
(async () => {
  await Promise.all([
    job("a swap before set 1 is one tap, with no question", {}, async t => { await t.swap(B); await t.idle(); return await t.ask() + t.row(t.n).split(",")[0]; }, B),
    job("a swap after set 1 asks, and changes nothing until an answer; Cancel leaves all as it was", {}, async t => { await t.set(0, 60, 12); const a = t.row(t.n); await t.swap(B); const q = await t.ask(), b = t.row(t.n); await t.tap("Cancel"); return [/You saved 1 set of/.test(q), a === b, a === t.row(t.n), await t.ask(), await t.added()].join("/"); }, "true/true/true//"),
    job("Keep it: set 1 stays on its lift, the rest is a new lift with the sets that were left", {}, async t => { await t.set(0, 60, 12); await t.swap(B); await t.tap("Keep it"); const o = await t.h.ev(`dayRows(week, day)[curEx].plain`); return [t.row(t.n), await t.added(), o].join("/").replaceAll(`,${t.plan - 1},`, ",REST,"); }, `${N},1,60,12,/${B},REST,,,/${B}`),
  ]);
  await Promise.all([
    job("It was that lift already: the set goes with the swap, as before", {}, async t => { await t.set(0, 60, 12); await t.swap(B); await t.tap("It was"); return [t.row(t.n), await t.added()].join("/").replace(`,${t.plan},`, ",ALL,"); }, `${B},ALL,60,12,/`),
    job("two sets: the words are for two, both stay", {}, async t => { await t.set(0, 60, 12); await t.set(1, 55, 10); await t.swap(B); const q = await t.ask(); await t.tap("Keep them"); return [/2 sets/.test(q), /They were/.test(q), t.row(t.n)].join("/"); }, `true/true/${N},2,60,12,10`),
    job("no signal: Keep it holds both lifts on the phone and sends both later", {}, async t => { await t.set(0, 60, 12); t.h.state.mode = "offline"; await t.swap(B); await t.p.locator(".swapask button", { hasText: "Keep it" }).click(); await t.p.waitForTimeout(1500); const a = await t.h.ev(`rows.filter(x => x.week === 2 && x.day === "D1" && (x.r === ${t.n} || x.added)).map(x => x.plain + loggedSets(x)).join()`); t.h.state.mode = "ok"; await t.h.ev("flush()"); await t.idle(); return [a, t.row(t.n), (await t.added()).split(",")[0]].join("/"); }, `${N}1,${B}0/${N},1,60,12,/${B}`),
  ]);
  await Promise.all([
    job("an own lift that the Library does not have: Keep it puts it in the Library with the muscles of the first lift", {}, async t => { await t.set(0, 60, 12); await t.swap("Zed squat"); await t.tap("Keep it"); return [t.row(t.n), (await t.added()).split(",")[0], await t.h.ev(`(() => { const c = n => JSON.stringify(libList().find(e => e.name === n)?.cred); return c("Zed squat") === c("${N}"); })()`)].join("/"); }, `${N},1,60,12,/Zed squat/true`),
    job("the exercise list asks too, on a double tap nothing happens by accident", {}, async t => { await t.set(0, 60, 12); await t.h.ev(`openPicker("swap", rows.find(x => x.r === ${t.n})); choose(${JSON.stringify(B)}); 1`); await t.p.waitForTimeout(100); await t.p.evaluate(() => document.querySelector(".swapask button")?.click()); await t.p.waitForTimeout(600); return [/You saved 1 set/.test(await t.ask()), t.row(t.n), await t.added()].join("/").replace(`,${t.plan},`, ",ALL,"); }, `true/${N},ALL,60,12,/`),
  ]);
  await Promise.all([
    job("another lift is open: the question opens the lift that it is about", {}, async t => { await t.set(0, 60, 12); await t.h.ev(`curEx = 3; render(); openPicker("swap", rows.find(x => x.r === ${t.n})); choose(${JSON.stringify(B)}); 1`); await t.p.waitForTimeout(700); return [await t.p.locator(".swapask").isVisible(), await t.h.ev("dayRows(week, day)[curEx].plain")].join("/"); }, `true/${N}`),
    job("a short session: the rest of the sets is there", {}, async t => { await t.set(0, 60, 12); await t.h.ev(`(() => { ls.set("gl.mode", { "2|D1": { lpd: 1 } }); render(); })()`); await t.swap("Hack squat"); await t.tap("Keep it"); return await t.h.ev(`(() => { const x = rows.find(x => x.week === 2 && x.added); return x.plain + (x.sets > 0); })()`); }, "Hack squattrue"),
    job("Back to the first lift asks too", {}, async t => { await t.swap(B); await t.idle(); await t.set(0, 60, 12); await t.swap("__undo"); const q = await t.ask(); await t.tap("Keep it"); return [/of Leg press/.test(q), t.row(t.n), (await t.added()).split(",")[0]].join("/"); }, `true/${B},1,60,12,/${N}`),
  ]);
  const slow = async (t, then) => { await t.set(0, 60, 12); let go; const hold = new Promise(z => { go = z; }); await t.p.context().route(/googleapis/, async r => { await hold; return r.fallback(); }); await t.swap(B); await t.p.locator(".swapask button", { hasText: "Keep it" }).click(); await t.p.waitForTimeout(300); const a = await t.h.ev(`(() => { const x = rows.find(x => x.r === ${t.n}); return x.sets + "" + rows.some(y => y.week === 2 && y.added); })()`); await then(t); go(); await t.p.waitForTimeout(1500); await t.idle(); return a; };
  await Promise.all([
    job("a slow signal: the first lift keeps its sets until the new lift is there, and another day opened meanwhile gets nothing", {}, async t => { const a = await slow(t, t => t.h.ev(`day = "D2"; render(); 1`)); return [a, t.row(t.n), (await t.added()).split(",")[0], await t.h.ev(`rows.some(x => x.day === "D2" && x.added)`)].join("/").replace(t.plan + "false", "ALLfalse"); }, `ALLfalse/${N},1,60,12,/${B}/false`),
    job("no free row for an added lift: nothing changes", {}, async t => { await t.set(0, 60, 12); await t.h.ev(`(() => { freshRows = async () => {}; for (let r = ADD0; r <= ADDN; r++) { const v = D.log[r - 5] = D.log[r - 5] || []; if (!v[0]) v[0] = "99"; } })()`).catch(() => {}); await t.swap(B); await t.tap("Keep it"); return t.row(t.n).replace(`,${t.plan},`, ",ALL,") + "/" + /no free rows/.test(await t.p.locator("#banner").innerText()); }, `${N},ALL,60,12,/true`),
    job("the rest bar names the new lift", {}, async t => { await t.set(0, 60, 12); await t.swap(B); await t.tap("Keep it"); const s = await t.h.ev(`$("tX").textContent`); return [/Leg press/.test(s), /Pendulum/.test(s)].join(); }, "true,false"),
  ]);
  await job("the same lift twice on the day: Keep it takes the sets from the one that was swapped", {}, async t => { await t.set(0, 60, 12); await t.swap(B); await t.tap("Keep it");
    const p = await t.h.ev(`rows.find(x => x.week === 2 && x.day === "D1" && !x.added && x.plain === "${B}")?.r || 0`), a = await t.h.ev(`rows.find(x => x.week === 2 && x.added).r`); await logSet(t.h, await t.h.ev(`rows.findIndex(x => x.r === ${p})`), 0, 9, 2, 80); await t.idle(); await logSet(t.h, await t.h.ev(`rows.findIndex(x => x.r === ${a})`), 0, 8, 2, 80); await t.idle();
    const was = t.row(p); await t.h.ev(`swapTo(rows.find(x => x.r === ${a}), "Hack squat"); 1`); await t.p.waitForTimeout(600); await t.tap("Keep it"); return [p > 0, was === t.row(p), t.row(a)].join("/"); }, `true/true/${B},1,80,8,`);
})();
