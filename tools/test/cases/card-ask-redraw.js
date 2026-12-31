/* 31 Dec, the same fault as the swap and load questions (PR 834, 835): "Are you sure?", the pain boxes and the fatigue
   box are drawn into the card, so the next draw of the card took them away: the write of a set coming back, a new read. */
const { open, check, until, rested, moreAll } = require("../lib.js");
const N = "Pendulum squat";
const job = async (name, f, want) => { let r, h; try {
  h = await open({ now: "2026-12-21T09:00:00", hash: "#train", token: true, sheet: true }); const p = h.page; p.setDefaultTimeout(8000); await rested(h);
  const n = await h.ev(`rows.find(x => x.week === 2 && x.day === "D1" && x.plain === ${JSON.stringify(N)}).r`), C = `.card[data-r="${n}"] `, S = k => C + `.set[data-k="${k}"] `;
  await h.ev(`curEx = slideIx(dayRows(week, day), rows.find(x => x.r === ${n})); render(); 1`); await moreAll(h);
  let send, held = null; await p.context().route(/sheets\.googleapis/, async q => { if (held && q.request().method() !== "GET") await held; return q.fallback(); });
  const type = async (q, v) => { await p.click(q); await p.keyboard.press("Control+A"); await p.keyboard.type(String(v)); };
  const idle = async () => { await p.waitForTimeout(1200); await until(h, "!saving.size && !queue.length"); };
  const t = { h, p, C, n, idle, hold: () => { held = new Promise(z => { send = z; }); }, send: async () => { send(); await idle(); },
    set: async (k, load, reps) => { if (load != null) await type(C + "[data-a=load]", load); await type(S(k) + "[data-a=reps]", reps); await p.click(S(k) + '.rir button[data-v="2"]'); await p.click(S(k) + "[data-a=save]"); await p.waitForTimeout(1200); },
    draw: async () => { await h.ev("digest(); render(); 1"); await p.waitForTimeout(400); },
    tap: async q => { await p.locator(C + q).first().click(); await p.waitForTimeout(600); },
    seen: q => p.locator(C + q).first().isVisible(), count: q => p.locator(C + q).count(),
    sheet: c => String((((h.sheet.read(`Log!A${n}:AV${n}`) || [])[0] || [])[c]) ?? "") };
  r = await f(t); if (h.errs.length) r += h.errs.slice(0, 2);
  } catch (e) { r = String(e).slice(0, 700); } if (h) await h.browser.close(); check(name, r === want, r); };
const YES = ".oddask [data-a=oddyes]", PAIN = ".painbox:not(.fatbox)", FAT = ".fatbox";
(async () => {
  await Promise.all([
    job("Are you sure (0 reps): the write of set 1 comes back and the question stays, and Yes saves", async t => { t.hold(); await t.set(0, 60, 12); await t.set(1, null, 0); const a = await t.count(".oddask"); await t.send(); const b = await t.seen(".oddask"); await t.tap(YES); await t.idle(); return [a, b, await t.count(".oddask"), t.sheet(10)].join("/"); }, "1/true/0/0"),
    job("Are you sure (big load): after a new draw, Use takes the offered load", async t => { await t.set(0, 60, 12); await t.set(1, 600, 10); const a = await t.count(".oddask"); await t.draw(); const b = await t.seen(".oddask"); await t.tap(".oddask [data-a=oddfix]"); await t.idle(); return [a, b, t.sheet(30), t.sheet(10)].join("/"); }, "1/true/60/10"),
    job("Are you sure: Change it stays an answer after a new draw", async t => { await t.set(0, 60, 0); await t.tap(".oddask [data-a=oddno]"); await t.draw(); return String(await t.count(".oddask")); }, "0"),
  ]);
  await Promise.all([
    job("pain: place and side are picked, the card is drawn again, the box stays with both, and the number saves them", async t => { await t.set(0, 60, 12); await t.tap("[data-a=fP]"); await t.tap(PAIN + " [data-a=ploc]"); await t.tap(PAIN + ' [data-a=pside][data-v="l"]'); const loc = await t.p.locator(t.C + PAIN + " [data-a=ploc]").first().getAttribute("data-v"); await t.draw(); const a = await t.seen(PAIN), b = await t.count(PAIN + " .chips button.on"); await t.tap(PAIN + ' [data-a=pv][data-v="2"]'); await t.idle(); const c = await t.seen(PAIN); await t.draw(); return [a, b, t.sheet(18).includes(`P2@${loc}-l`), c, await t.seen(PAIN)].join("/"); }, "true/2/true/false/false"),
    job("pain: the box stays when the write of a set comes back", async t => { t.hold(); await t.set(0, 60, 12); await t.tap("[data-a=fP]"); await t.send(); return String(await t.seen(PAIN)); }, "true"),
    job("pain: a box that the person closed stays closed", async t => { await t.tap("[data-a=fP]"); await t.tap("[data-a=fP]"); await t.draw(); return String(await t.seen(PAIN)); }, "false"),
  ]);
  await Promise.all([
    job("fatigue: the box stays over a new draw, an answer closes it", async t => { await t.set(0, 60, 12); await t.tap("[data-a=fF]"); await t.draw(); const a = await t.seen(FAT); await t.tap(FAT + " [data-a=fat]"); await t.idle(); const b = await t.seen(FAT); await t.draw(); return [a, b, await t.seen(FAT)].join("/"); }, "true/false/false"),
    job("another page is opened and Train again: no box and no question come back", async t => { await t.set(0, 60, 0); await t.tap("[data-a=fP]"); await t.h.ev(`location.hash = "#today"; 1`); await t.p.waitForTimeout(500); await t.h.ev(`location.hash = "#train"; 1`); await t.p.waitForTimeout(800); return [await t.seen(PAIN), await t.count(".oddask")].join("/"); }, "false/0"),
  ]);
  const swapTo = (t, b) => t.p.evaluate(([q, b]) => { const s = document.querySelector(q + "[data-a=swap]"); if (![...s.options].some(o => o.value === b)) s.add(new Option(b)); s.value = b; s.dispatchEvent(new Event("change", { bubbles: true })); }, [t.C, b]).then(() => t.p.waitForTimeout(900));
  // a new read of the sheet: new row objects
  const read = async t => { await t.h.ev("D = { ...D, log: D.log.slice() }; digest(); render(); 1"); await t.p.waitForTimeout(500); };
  await Promise.all([
    job("a swap takes the question and the pain box of the first lift away: its button can not save on the new lift", async t => { await t.set(0, 60, 60); await t.tap("[data-a=fP]"); const a = [await t.count(".oddask"), await t.seen(PAIN)]; await swapTo(t, "Leg press (feet low)"); return [...a, await t.count(".oddask"), await t.seen(PAIN), t.sheet(8)].join("/"); }, "1/true/0/false/"),
    job("pain: a side that was taken off stays off over a new draw", async t => { await t.set(0, 60, 12); await t.tap("[data-a=fP]"); const L = PAIN + ' [data-a=pside][data-v="l"]'; await t.tap(PAIN + " [data-a=ploc]"); await t.tap(L); await t.tap(PAIN + ' [data-a=pv][data-v="2"]'); await t.idle(); await t.tap("[data-a=fP]"); await t.tap(L); await t.draw(); return String(await t.count(L + ".on")); }, "0"),
  ]);
  await Promise.all([
    job("Use it in the later weeks too: the question stays over a new read of the sheet, and Just today answers it", async t => { await swapTo(t, "Leg press (feet low)"); const a = await t.count("[data-a=fwdno]"); await read(t); const b = await t.seen("[data-a=fwdno]"); await t.tap("[data-a=fwdno]"); await read(t); return [a, b, await t.count("[data-a=fwdno]")].join("/"); }, "1/true/0"),
    job("How many were left: the question stays over a new read of the sheet", async t => { await t.set(0, 60, 12); await t.h.ev(`rows.find(x => x.r === ${t.n})._fresh = 0; render(); 1`); const a = await t.count("[data-a=fresh]"); await read(t); return [a > 0, await t.count("[data-a=fresh]") === a].join("/"); }, "true/true"),
    job("the offer of another load stays over a new read of the sheet", async t => { await t.set(0, 60, 12); await t.tap("[data-a=fP]"); await t.tap(PAIN + ' [data-a=pv][data-v="4"]'); await t.idle(); const a = await t.count(".bump"); await read(t); return [a > 0, await t.count(".bump") === a].join("/"); }, "true/true"),
  ]);
})();
