/* Year run: a made-up lifter goes through 52 weeks of the real app. Setup, the block builder, "Use as my plan", every
   session of every week (the coach's own advice is read from the Train card, the lifter model answers it, the sets are
   saved with the app's own writeLog), check-ins, Sunday reviews, deloads, missed weeks, pain, illness, type changes,
   an imported plan and "Start the next block". The sheet is tools/test/year/sheet.js.
   Run: node tools/test/year/run.js [name ...]   Output: /tmp/year/<name>.json */
const { open } = require("../lib.js"), { fakeSheet } = require("./sheet.js"), fs = require("fs");
const FRIEND = { sheetMode: "own", sheetId: "friend-sheet", sheetReady: true, ageOk: null };
const iso = d => d.toISOString().slice(0, 10), addDays = (s, n) => { const d = new Date(s + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return iso(d); };

/* setup: the real onboarding with the lifter's answers, then the block builder and "Use as my plan" */
async function setup(h, S, P) {
  const p = h.page, ev = h.ev, wait = ms => p.waitForTimeout(ms || 300), out = { steps: [], notes: [] };
  await wait(500);
  const ans = { name: P.who.split(",")[0], gender: P.gender, age: P.age, goals: P.goals, exp: P.exp, wdays: P.wd, mins: P.mins, act: P.act, hu: "cm", wu: "kg", hcm: P.h, wkg: P.w, wTouched: true, guard: P.age < 18, wear: P.wear || "None", std: P.gender === "female" ? "f" : P.gender === "male" ? "m" : (P.std || "m") };
  if (P.styles) ans.styles = P.styles; if (P.cardio != null) ans.cardio = P.cardio;
  for (let i = 0; i < 45; i++) {
    const st = await ev("typeof ob !== 'undefined' && ob ? OB[ob.step] : null"); if (!st) break; out.steps.push(st);
    await ev(`Object.assign(ob, ${JSON.stringify(ans)}, { start: ob.start || (ob.wdays.length && obStarts()[0] ? isoDay(obStarts()[0]) : ""), split: ob.split || "" })`);
    if (st === "focus") await ev(`ob.focus = obFocusList()[0][0]; ob.prio = obFocusList()[0][3].slice()`);
    if (st === "split") await ev(`ob.split = ob.split || (splitRecs(ob.exp, ob.wdays.length, ob.mins, ob.prio)[0] || [])[0] || ""`);
    let go = await p.evaluate(() => { const b = document.getElementById("obGo"); if (!b) return "none"; if (b.disabled) return "disabled"; if (b.hidden) return "hidden"; b.click(); return "ok"; });
    if (go === "hidden") { await ev("obFoot(); obValid() && obGo(1)"); go = "ok"; }
    if (go !== "ok") { out.notes.push(`setup stuck on "${st}": Continue is ${go}`); break; }
    await wait(st === "done" ? 4000 : 380);
    if (i > 3 && out.steps.slice(-4).every(x => x === st)) { out.notes.push(`setup does not move past "${st}"`); break; }
  }
  await wait(1200);
  out.hash = await p.evaluate(() => location.hash);
  out.settings = await ev(`({ goals: settings.goals, styles: settings.styles, trMode: settings.trMode, split: settings.split, days: settings.days, wdays: settings.wdays, exp: settings.exp, age: settings.age, start: settings.startDate, priority: settings.priority, cardioPlan: settings.cardioPlan, nutri: settings.nutri })`);
  out.food = await ev(`(() => { try { const n = nutriPlan(); return n ? { kcal: n.kcal, p: n.p, adj: n.adj, mode: n.mode, tdee: n.tdee } : null; } catch (e) { return { err: e.message }; } })()`);
  return out;
}

/* helpers that run inside the app's own scope */
const INPAGE = `window.__yr = {
  day(w, d) { week = w; day = d; curEx = 0; render();
    return dayRows(w, d).map(x => { const i = rows.indexOf(x), el = document.createElement("div"); el.innerHTML = card(x, i);
      const q = s => { const e = el.querySelector(s); return e ? e.textContent.replace(/\\s+/g, " ").trim() : ""; }, co = coach(x), ld = el.querySelector("[data-a=load]");
      return { i, r: x.r, name: x.plain, sets: x.sets, setsBase: x.setsBase, reps: x.reps, rir: x.rir, rirT: rirT(x.rir), range: range(x.reps), rirNote: x.rirNote || "", modeNote: x.modeNote || "", gap: x.gap || 0, lpd: x.lpd || "",
        coach: q(".coach"), cv: q(".coach .cv"), why: q(".coach .why"), co: co.none ? null : { load: co.load, reps: co.reps, t: co.t }, box: ld ? ld.value : "", wu: q(".wu"), calib: !!el.querySelector(".calib"), r3: q(".r3"),
        group: exInfo(x).group, compound: exInfo(x).compound, unit: unitOf(mk(x)), uni: isUni(x), bw: !!bwLift(x), assist: !!assistK(x), dl: isDl(x.week), logged: loggedSets(x),
        gapTrue: (() => { const lib = v => (D.lib || []).find(e => e && e[0] === v.plain), a = lib(x); if (!a) return null; const ca = libCredOf(a), mine = ca.map((c, k) => c >= 1 ? k : -1).filter(k => k >= 0); let best = null;
          for (const y of rows) { if (y === x || (y.week === x.week && y.day === x.day)) continue; const t = atMs(y); if (t == null || t >= Date.now()) continue; const b = lib(y); if (!b) continue; const cb = libCredOf(b); if (!mine.some(k => cb[k] >= 1)) continue; if (best == null || t > best) best = t; }
          return best == null ? null : Math.round((Date.now() - best) / 864e5); })(),
        bad: [...new Set(el.textContent.match(/undefined|NaN|\\[object Object\\]|null kg|Infinity/g) || [])] }; }); },
  async log(i, sets, load, flag) { const x = rows[i]; x.load = String(load);
    sets.forEach(([reps, rir], k) => { x.s[k] = { reps: String(reps), rir: String(rir), load: String(load), part: "", side: isUni(x) ? reps + "/" + reps : "", v: "", split: "" }; });
    stampSession(); markSessionDone(); await writeLog(x, "sets"); if (flag) { x.flag = flag; await writeLog(x, "flag"); }
    x.hard = String(hardLocal(x)); cacheLog(x); return [x.r, x.hard]; },
  daily(col, v) { const i = dailyIndexFor(today0()); if (i < 0 || i >= D.daily.length) return null; const row = D.daily[i] || (D.daily[i] = []), c = colIdx(col); while (row.length <= c) row.push(""); row[c] = String(v); ls.set("gl.cache", D); return [D0 + i, col]; },
  text() { return document.body.innerText; },
  state() { const p = planFor(today0()); return { p, maxWeek: maxWeek(), start: start && isoOf(start), today: isoOf(today0()), bw: bwNow(), dlW: settings.deloadW || [], trMode: settings.trMode, ill: settings.ill || null }; }
}; 1`;
exports.setup = setup; exports.INPAGE = INPAGE; exports.FRIEND = FRIEND; exports.addDays = addDays;

const { Lifter } = require("./model.js");
const START = "2027-01-04";   // a Monday
const BAD = /undefined|NaN|\[object Object\]|null kg|Infinity/g;
/* one lifter, one year. P.blocks = block lengths the lifter picks; P.ev = events by year week (see lifters.js) */
async function runYear(P, o = {}) {
  const weeksMax = o.weeks || 52, t0 = Date.now();
  const h = await open({ now: START + "T08:00:00", token: true, settings: FRIEND, ls: { "gl.onboarded": false }, vp: P.vp || [390, 844] });
  const S = await fakeSheet(h), p = h.page, ev = h.ev, wait = ms => p.waitForTimeout(ms), L = new Lifter(P), E = P.ev || {};
  const R = { n: P.n, who: P.who, P, setup: null, blocks: [], weeks: [], notes: [], errs: [], text: [] };
  const clock = (date, hh) => p.clock.setSystemTime(new Date(date + "T" + String(hh).padStart(2, "0") + ":00:00"));
  const scan = async (where, yw) => { const t = await p.evaluate(() => document.body.innerText).catch(() => ""); const m = [...new Set(t.match(BAD) || [])]; if (m.length) R.text.push({ yw, where, bad: m, ctx: (t.match(new RegExp(".{0,60}(" + m[0].replace(/[[\]]/g, "\\$&") + ").{0,40}")) || [""])[0].replace(/\s+/g, " ") }); return t; };
  const go = async hash => { await p.evaluate(x => { location.hash = x; }, hash); await wait(150); };
  const click = sel => p.evaluate(s => { const b = document.querySelector(s); if (!b) return "none"; if (b.disabled) return "disabled"; b.click(); return "ok"; }, sel);
  const daily = async (col, v) => { const a = await ev(`__yr.daily(${JSON.stringify(col)}, ${JSON.stringify(v)})`); if (a) S.write(`Daily!${a[1]}${a[0]}`, [[String(v)]]); };
  try {
    R.setup = await setup(h, S, P); await ev(INPAGE);
    let yw = 1, blockNo = 0, blockStart = START;
    const buildBlock = async first => {   // the block builder with the lifter's picks
      await go("#plan/build"); await wait(200);
      const len = (P.blocks || [9])[Math.min(blockNo, (P.blocks || [9]).length - 1)];
      await ev(`pb.o.weeks = ${len}; ${P.kit ? `pb.o.kit = ${JSON.stringify(P.kit)};` : ""} ${E.injAt && yw >= E.injAt[0] ? `pb.o.inj = ${JSON.stringify(E.injAt[1])};` : ""} pb.plan = null; render(); 1`);
      const b = await click("[data-act=pbbuild]"); await wait(250);
      const plan = await ev(`pb && pb.plan ? { warn: pb.plan.warn, notes: pb.plan.notes || [], weeks: pb.plan.weeks.map(w => ({ w: w.w, dl: !!w.deload, sets: w.sessions.reduce((a, s) => a + s.ex.reduce((b, x) => b + x.sets, 0), 0) })), ses: pb.plan.ses.map(s => ({ n: s.name, code: s.code, mins: s.mins, ex: s.ex.map(x => [x.name, x.peak, x.reps, x.rir, x.group]) })), w1: pbWeekly(pb.plan, 1), peak: pbWeekly(pb.plan, Math.max(1, pb.plan.weeks.length - 1)), o: pb.o } : null`);
      if (!plan) { R.notes.push(`yw ${yw}: Build the block made no plan (${b})`); return null; }
      await scan("builder", yw);
      if (first) { const u = await click("[data-act=pbuse]"); await wait(1800); if (u !== "ok") R.notes.push(`yw ${yw}: Use as my plan is ${u}`); }
      else {
        const sv = await click("[data-act=pbsave]"); await wait(700);
        await p.reload(); await wait(500); await ev(INPAGE); await go("#plan/build"); await wait(250);   // weeks pass between two blocks: the app is opened again
        const ck = await click("[data-act=nbcheck]"); await wait(900);
        await ev(`nb.date = ${JSON.stringify(blockStart)}; render(); 1`);
        const msg0 = await p.evaluate(() => (document.querySelector("#nbmsg") || {}).textContent || "");
        const g = await click("[data-act=nbgo]"); await wait(3000);
        const st = await ev(`({ st: nb.st, msg: nb.msg, n: nb.n })`);
        if (sv !== "ok" || ck !== "ok" || g !== "ok" || st.st !== "done") R.notes.push(`yw ${yw}: Start the next block did not finish: save ${sv}, check ${ck}, go ${g}, state ${JSON.stringify(st)} ${msg0}`);
        await scan("next-block", yw);
      }
      const st = await ev("__yr.state()");
      R.blocks.push({ no: ++blockNo, yw, len, start: st.start, maxWeek: st.maxWeek, plan });
      return st;
    };
    await clock(START, 8);
    let st = await buildBlock(true);
    while (yw <= weeksMax && st) {
      const bw = Math.round((new Date(addDays(START, (yw - 1) * 7)) - new Date(blockStart)) / 864e5 / 7) + 1;   // week of the block by the calendar
      if (bw > st.maxWeek) {   // the block is over: Today says so, then the lifter builds the next one
        blockStart = addDays(START, (yw - 1) * 7); await clock(blockStart, 8); await go("#today"); await wait(200);
        const t = await scan("today-block-over", yw); R.blocks[R.blocks.length - 1].overText = (t.match(/[^\n]*block[^\n]*/i) || [""])[0].slice(0, 200);
        if (E.goal && E.goal[yw]) { }   // goals change with the week loop below
        st = await buildBlock(false); if (!st) break; continue;
      }
      const mon = addDays(START, (yw - 1) * 7), W = { yw, block: blockNo, bw, days: [], events: [], checks: {} };
      // events of this week
      if (E.goal && E.goal[yw]) { await ev(`settings.goals = ${JSON.stringify(E.goal[yw])}; saveSettings(); nutriApply(); 1`); W.events.push("goals: " + E.goal[yw].join(", ")); }
      if (E.mode && E.mode[yw]) { await clock(mon, 8); await go("#train"); await ev(`settings.trMode = ${JSON.stringify(E.mode[yw])}; if (${JSON.stringify(E.mode[yw])} !== "lift" && !(settings.styles || []).includes(({ str: "power", body: "body", iron: "iron", grind: "grind", cardio: "engine" })[${JSON.stringify(E.mode[yw])}])) settings.styles = [...(settings.styles || []), ({ str: "power", body: "body", iron: "iron", grind: "grind", cardio: "engine" })[${JSON.stringify(E.mode[yw])}]].slice(0, 3); saveSettings(); render(); 1`); W.events.push("type: " + E.mode[yw]); }
      const miss = (E.miss || []).includes(yw), ill = (E.ill || []).includes(yw), short = (E.sleepShort || []).includes(yw), lowReady = (E.lowReady || []).includes(yw);
      if (miss) W.events.push("missed week"); if (short) W.events.push("short sleep"); if (ill) W.events.push("ill");
      // food target at the start of the week
      await clock(mon, 7); await go("#today"); await wait(120);
      W.food = await ev(`(() => { try { const n = nutriPlan(); return n ? { kcal: n.kcal, maint: n.maint, adj: n.adj, goal: n.goal, prot: n.prot, kg: n.kg, low: n.low, mw: n.mw } : null; } catch (e) { return { err: e.message }; } })()`);
      // bodyweight follows the food target (7700 kcal per kg), the lifter eats what the app says
      if (W.food && W.food.kcal && W.food.maint) L.bw = Math.max(40, L.bw + (W.food.kcal - W.food.maint) * 7 / 7700 * (P.eats || 1));
      const setsBy = {}; let trained = 0;
      for (let d = 0; d < 7; d++) {
        const date = addDays(mon, d);
        await clock(date, 7);
        await daily("AC", (short ? 5.2 : 7.4) + ((d * 7 + yw) % 5) / 10); await daily("AZ", lowReady || short || L.fat > 0.06 ? 2 : 4); await daily("BE", short ? 4 : 2);
        if (d === 0 || P.weighDaily) await daily("I", Math.round(L.bw * 10) / 10);
        if (ill && d === 0) { await ev(`illSet("body"); render(); 1`); }
        if (ill && d === 5) { await ev(`illBetter(); render(); 1`); }
        if (d === 0) { await go("#today"); await wait(150); W.today = (await scan("today", yw)).replace(/\s+/g, " ").slice(0, 600); }
        const pl = await ev("planFor(today0())"); if (!pl || !pl.code || miss || ill) continue;
        if ((E.skipDay || {})[yw] === pl.code) continue;
        await clock(date, 18);
        await go("#train");
        const cards = await ev(`__yr.day(${pl.week}, ${JSON.stringify(pl.code)})`), day = { code: pl.code, date, ex: [] };
        if (o.dbg && o.dbg[0] === yw) console.log("DBG", yw, pl.code, JSON.stringify(await ev(o.dbg[1])));
        const bad = (E.badDay || []).includes(yw) && d < 3;
        for (const c of cards) {
          if (c.bad.length) R.text.push({ yw, where: "card " + c.name, bad: c.bad, ctx: c.coach.slice(0, 120) });
          if (c.lpd === "skip" || c.sets < 1) { day.ex.push({ n: c.name, skip: c.modeNote || c.lpd }); continue; }
          const pain = E.pain && E.pain.from <= yw && yw <= E.pain.to && new RegExp(E.pain.lift, "i").test(c.name);
          const box = c.box === "" ? null : parseFloat(c.box);
          const a = L.lift({ name: c.name, sets: c.sets, lo: c.range[0], hi: c.range[1], rir: Math.round(c.rirT), load: box, bwLift: c.bw || c.assist }, { bad });
          const sets = a.sets.filter(z => z[0] > 0);
          const x = { n: c.name, g: c.group, sets: c.sets, base: c.setsBase, reps: c.reps, rir: c.rir, t: c.rirT, cv: c.cv, why: c.why, co: c.co, box, mode: c.modeNote, rnote: c.rirNote, gap: c.gap, gapTrue: c.gapTrue, dl: c.dl, calib: c.calib, r3: c.r3, wu: c.wu, did: a.load, got: sets, max: a.maxFirst, e: Math.round(L.e1(c.name) * 10) / 10, pain: !!pain, bw: c.bw };
          if (sets.length) { const [r, hard] = await ev(`__yr.log(${c.i}, ${JSON.stringify(sets)}, ${a.load}, ${pain ? JSON.stringify("P" + E.pain.level) : "null"})`); S.write(`Log!W${r}`, [[hard]]); setsBy[c.name] = (setsBy[c.name] || 0) + sets.length; trained++; }
          else x.zero = true;
          day.ex.push(x);
        }
        await ev("finishSess(); 1").catch(() => {}); await wait(60); await p.evaluate(() => document.querySelector("#nutshell [data-act=nutclose]")?.click());
        if (yw <= 2 || bw === 1) await scan("train-done", yw);
        if (E.mode && Object.keys(E.mode).some(k => +k === yw || +k + 1 === yw) && !W.trainText) { await go("#train"); await wait(200); W.trainText = (await scan("train-type", yw)).replace(/\s+/g, " ").slice(0, 700); }
        W.days.push(day);
      }
      // Sunday evening: the review
      await clock(addDays(mon, 6), 20); await go("#progress/review"); await wait(200);
      const rvT = await scan("review", yw);
      W.review = await ev(`(() => { const w = ${bw}; let dl = null, ms = null; try { dl = deloadSug(w); } catch (e) { dl = { err: e.message }; } try { ms = maintSug(w); } catch (e) { ms = { err: e.message }; }
        return { dl, ms, sug: reviewGroups().map((g, k) => [g[0], String(sugOf(w, k) || "")]), r4: r4Week(w).map(y => y.plain), isDl: isDl(w), isDlNext: isDl(w + 1), goalMode: goalMode() }; })()`);
      W.reviewText = (rvT.match(/[^\n]*(deload|Deload)[^\n]*/g) || []).slice(0, 4);
      if (W.review.dl && W.review.dl.lvl && !W.review.dl.on && P.acceptDeload !== false) { const r = await click("[data-a=dlyes]"); W.events.push("deload offered for block week " + W.review.dl.next + " (accept: " + r + ")"); await wait(200); }
      if (yw % 4 === 0) for (const r of ["progress", "progress/strength", "plan", "plan/week", "me"]) { await go("#" + r); await wait(120); await scan(r, yw); }
      // Monday 04:30: the review auto-apply runs when the app opens
      const planDl = (R.blocks[R.blocks.length - 1].plan.weeks[bw - 1] || {}).dl;
      L.endWeek(setsBy, { deload: !!planDl || (W.review && W.review.isDl), deficit: W.food && W.food.adj < 0, sleepShort: short });
      W.fat = Math.round(L.fat * 1000) / 1000; W.bwKg = Math.round(L.bw * 10) / 10; W.planDl = !!planDl; W.trained = trained;
      R.weeks.push(W); yw++;
      if (h.errs.length) { R.errs.push(...h.errs.splice(0).map(e => `yw ${W.yw}: ${String(e).slice(0, 300)}`)); }
    }
  } catch (e) { R.errs.push("RUNNER: " + (e.stack || e.message || e)); }
  R.errs.push(...h.errs.map(e => String(e).slice(0, 300))); R.unknown = [...new Set(S.unknown)]; R.secs = Math.round((Date.now() - t0) / 1000);
  R.final = await ev(`({ dlW: settings.deloadW || [], styles: settings.styles, goals: settings.goals, lastBlock: Object.keys((settings.lastBlock || {}).tops || {}).length, hist: (D.hist || []).length })`).catch(() => null);
  R.tabs = Object.keys(S.tabs);
  await h.browser.close(); return R;
}
exports.runYear = runYear;
if (require.main === module) (async () => {
  const { LIFTERS } = require("./lifters.js"), args = process.argv.slice(2), wk = +(args.find(a => /^--weeks=/.test(a)) || "").slice(8) || 52, want = args.filter(a => !/^--/.test(a));
  const OUT = process.env.YEAR_OUT || "/tmp/year"; fs.mkdirSync(OUT, { recursive: true });
  for (const P of LIFTERS.filter(P => !want.length || want.includes(P.n))) { const dbg = (args.find(a => /^--dbg=/.test(a)) || "").slice(6), r = await runYear(P, { weeks: wk, dbg: dbg ? [+dbg.split("::")[0], dbg.split("::")[1]] : null }); fs.writeFileSync(`${OUT}/${P.n}.json`, JSON.stringify(r));
    console.log(`${P.n} ${r.secs}s weeks=${r.weeks.length} blocks=${r.blocks.length} notes=${r.notes.length} errs=${r.errs.length} text=${r.text.length} ` + r.notes.concat(r.errs).slice(0, 3).join(" | ").slice(0, 400)); }
})();
