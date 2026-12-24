/* R10: "I feel ill" on Today. Training changes only: cap, pause, and steps back in. Ill days leave the baselines. */
const { open, check } = require("../lib.js");
const today = h => h.page.evaluate(() => { const c = document.querySelector(".plancard"); return c ? c.innerText.replace(/\s+/g, " ") : ""; });
const click = (h, sel) => h.page.evaluate(sel => document.querySelector(sel).click(), sel);
const sess = h => h.ev(`(() => { week = planFor(today0()).week; day = planFor(today0()).code; applyMode(); return dayRows(week, day).map(x => ({ sets: x.sets, base: x.setsBase, rir: x.rir, note: x.modeNote })); })()`);
(async () => {
  // Mon 21 Dec 2026 is a training day in the seed
  let h = await open({ now: "2026-12-21T09:00:00", hash: "#today", token: true });
  let t = await today(h); check("Today has the row", /Not up to it today/.test(t) && !/\bill\b/i.test(t), t.slice(0, 160));
  await click(h, "[data-act=illask]"); await h.page.waitForTimeout(150); t = await today(h); check("three choices", /Blocked nose or sore throat/i.test(t) && /Fever or aches all over/i.test(t) && /Just run down/i.test(t), t.slice(0, 200));
  await click(h, "[data-act=illset][data-v=body]"); await h.page.waitForTimeout(300); t = await today(h);
  check("whole body: no training today, plan kept", /No training today\. The session stays in your plan\./.test(t) && /I feel better/i.test(t), t.slice(0, 220));
  check("no health words", !/doctor|GP\b|medical|infect|fever|symptom/i.test(t), t.slice(0, 220));
  check("ill days leave the baseline", await h.ev("illOut(dailyIndexFor(today0())) && !illOut(dailyIndexFor(today0()) - 1)"));
  { const h2 = await open({ now: "2026-12-21T09:00:00", hash: "#today", token: true }); await click(h2, "[data-act=illask]"); await h2.page.waitForTimeout(150); await click(h2, "[data-act=shrink][data-v='1']"); await h2.page.waitForTimeout(300);
    check("Just run down turns on the low-priority day, not the illness steps", await h2.ev("!settings.ill && Object.values(ls.get('gl.mode', {})).some(m => m.lpd)"), await h2.ev("JSON.stringify(ls.get('gl.mode', {}))")); await h2.browser.close(); }
  await click(h, "[data-act=illclear]"); await h.page.waitForTimeout(300); t = await today(h); check("undo removes it", /Not up to it today/.test(t) && !/No training today/.test(t) && await h.ev("!settings.ill"), t.slice(0, 160));
  await click(h, "[data-act=illask]"); await h.page.waitForTimeout(100); await click(h, "[data-act=illset][data-v=head]"); await h.page.waitForTimeout(300); t = await today(h);
  check("head cold: train with the effort cap", /Head cold: train if you want to/.test(t) && await h.ev("capToday(planFor(today0()).week, planFor(today0()).code)"), t.slice(0, 200));
  const s0 = await sess(h); check("head cold: sets stay, 2+ in reserve", s0.every(x => x.sets === x.base && +String(x.rir).match(/\d+/)[0] >= 2), s0.slice(0, 3));
  check("no page errors", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
  // a short head cold skips the steps
  h = await open({ now: "2026-12-23T09:00:00", hash: "#today", token: true, settings: { ill: { from: "2026-12-21", kind: "head", better: "2026-12-22" } } });
  check("head cold of 1 day: straight back to the plan", await h.ev("illState() === null")); await h.browser.close();
  // whole body, better on Tue 22 Dec: steps over the next sessions
  const ill = { from: "2026-12-19", kind: "body", better: "2026-12-22" }, logd = [["2026-12-19", "2026-12-22"]];
  h = await open({ now: "2026-12-22T09:00:00", hash: "#today", token: true, settings: { ill, illLog: logd } });
  t = await today(h); check("day of feeling better: easy movement, no lifting", /First day back: a walk or easy cardio, 30 min or less\. No lifting today\./.test(t), t.slice(0, 220)); await h.browser.close();
  const step = async (now, st) => { const hh = await open({ now, hash: "#today", token: true, settings: st }); const plan = await hh.ev("(p => p && p.code ? p.week + '|' + p.code : '')(planFor(today0()))"); const tt = await today(hh); const ss = plan ? await sess(hh) : []; const out = { plan, tt, ss, ill: await hh.ev("settings.ill"), errs: hh.errs.slice(0, 2) }; await hh.browser.close(); return out; };
  let st = { ill: { ...ill }, illLog: logd }, n = 0, a = null, d = new Date("2026-12-23T09:00:00");
  for (; n < 8; n++, d = new Date(d.getTime() + 864e5)) { a = await step(d.toISOString().slice(0, 10) + "T09:00:00", st); if (a.plan) break; }
  check("next session: half of the sets, 4+ in reserve", /Second step back: half of the sets, 4\+ reps in reserve/.test(a.tt) && a.ss.every(x => x.sets === Math.max(1, Math.ceil(x.base * 0.5)) && +String(x.rir).match(/\d+/)[0] >= 4) && !a.errs.length, { tt: a.tt.slice(0, 160), ss: a.ss.slice(0, 3) });
  st = { ill: a.ill, illLog: logd };
  for (n = 0, d = new Date(d.getTime() + 864e5); n < 8; n++, d = new Date(d.getTime() + 864e5)) { a = await step(d.toISOString().slice(0, 10) + "T09:00:00", st); if (a.plan) break; }
  check("session after: three quarters, 2+ in reserve", /Third step back/.test(a.tt) && a.ss.every(x => x.sets === Math.max(1, Math.ceil(x.base * 0.75)) && +String(x.rir).match(/\d+/)[0] >= 2), { tt: a.tt.slice(0, 160), ss: a.ss.slice(0, 3) });
  st = { ill: a.ill, illLog: logd };
  for (n = 0, d = new Date(d.getTime() + 864e5); n < 8; n++, d = new Date(d.getTime() + 864e5)) { a = await step(d.toISOString().slice(0, 10) + "T09:00:00", st); if (a.plan) break; }
  check("then the normal plan", /Not up to it today/.test(a.tt) && !/step back/.test(a.tt) && a.ss.every(x => x.sets === x.base), { tt: a.tt.slice(0, 160), ss: a.ss.slice(0, 3) });
  h = await open({ now: "2026-12-28T09:00:00", hash: "#today", token: true, settings: { illLog: logd } });
  check("ill days + 7 leave the baseline, day 8 is back", await h.ev(`(() => { const ix = s => dailyIndexFor(new Date(s + "T00:00:00")); return illOut(ix("2026-12-19")) && illOut(ix("2026-12-29")) && !illOut(ix("2026-12-30")) && !illOut(ix("2026-12-18")); })()`)); await h.browser.close();
})();
