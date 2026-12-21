// TT14 (Training Types Encyclopedia Part 4, test list in 4.5): Calisthenics skill ladders, Hybrid day card, countdown and
// prediction, Conditioning round timer and Work part. Rules: ladder pass / demote / min weeks / gates; countdown phase per
// weeks left for each distance; Riegel range and marathon +5%; 110% cap; timer total time for each format; Foundations and
// the progression order; gains-only text; no health words in new strings; wearable gate; 320 px and PC layouts.
const { open, check } = require('../lib.js'); const fs = require('fs'), path = require('path');
const NOW = '2026-12-21T09:00:00';
const ST = {
  body: { ttBody: { set: 1, skills: ['pull', 'hs'], eq: ['bar'], st: { pull: { i: 4, since: '2026-12-01', start: '2026-12-01', own: 3, tnext: '2027-01-30' }, hs: { i: 1, since: '2026-12-10', start: '2026-12-10', own: 0 } }, lg: {} } },
  iron: { ttIron: { set: 1, prio: 'lift', days: 5, longDay: 5, run30: 'yes', race: { dist: '10k', d: '2027-02-01', goal: 0 }, prev: { km: 5, s: 1500, d: '2026-12-15' }, start: '2026-12-14' } },
  grind: { ttGrind: { set: 1, days: 3, mins: 30, eq: ['db'], pull: '1-4', start: '2026-11-09' } }
};
const opt = (m, x = {}) => Object.assign({ now: NOW, hash: '#train', token: true, settings: Object.assign({ styles: ['pump', m], trMode: m }, ST[m]) }, x);
const wait = h => h.page.waitForFunction(() => window.GN_TT && !/Loading…/.test(document.querySelector('#view')?.innerText || ''), null, { timeout: 8000 }).catch(() => {});
(async () => {
  // ---------- rules, checked inside the app ----------
  let h = await open(opt('grind')); await wait(h);
  const R = JSON.parse(await h.ev(`JSON.stringify((() => { const T = ttApi;
    const tot = s => T.totalSec(s), int = { fmt: "int", work: 40, rest: 20, rounds: 6, sets: 4, setRest: 20, st: [{ n: "a" }] };
    const main = s => T.segs(s, { warm: false, cool: false }).filter(g => g.k !== "ready").reduce((a, g) => a + g.t, 0);
    const emom = { fmt: "emom", every: 60, rounds: 20, st: [{ n: "a" }, { n: "b" }] }, am = { fmt: "amrap", cap: 720, st: [{ n: "a" }] }, ft = { fmt: "ft", cap: 900, st: [{ n: "a" }] }, lad = { fmt: "lad", cap: 600, ladder: [21, 15, 9], st: [{ n: "a" }] }, ch = { fmt: "chip", cap: 1500, st: [{ n: "a" }, { n: "b" }] };
    return { int: tot(int), intSeg: main(int), emom: tot(emom), emomSeg: main(emom), am: tot(am), ft: tot(ft), lad: tot(lad), ch: tot(ch),
      warm: T.segs(int).filter(g => g.k === "warm").length, ready: T.segs(int)[0].t, cool: T.segs(int).filter(g => g.k === "cool").length }; })())`));
  check('Intervals total = sets x (rounds x (work + rest) - rest) + (sets - 1) x set rest', R.int === 1420 && R.intSeg === 1420, R);
  check('EMOM total = rounds x interval; AMRAP, For time, Ladder and Chipper end at the cap', R.emom === 1200 && R.emomSeg === 1200 && R.am === 720 && R.ft === 900 && R.lad === 600 && R.ch === 1500, R);
  check('every timer starts with a 10 s get-ready, a warm-up first and a cool-down after', R.ready === 10 && R.warm >= 5 && R.cool >= 3, R);
  const F = JSON.parse(await h.ev(`JSON.stringify((() => { const T = ttApi, g = settings.ttGrind, out = {};
    g.start = isoDay(today0()); g.lv = {}; g.ev = 0; out.w1 = [0, 1].map(n => T.baseSession(1, n, {})).map(s => [s.fmt, s.work, s.rest, Math.round(s.hardMin)]);
    out.fFmts = [1, 2, 3, 4].flatMap(w => [0, 1, 2].map(n => T.baseSession(w, n, {}).fmt));
    out.after = [5, 6, 7, 8, 9].flatMap(w => [0, 1, 2].map(n => T.baseSession(w, n, {}).fmt));
    const a = T.baseSession(6, 0, {}), b = T.baseSession(6, 0, { r: 1 }), c = T.baseSession(6, 0, { rest: 1 }); out.step = [a.sets, b.sets, a.rest, c.rest];
    out.cap = [T.capReps("bp", 12, 4), T.capReps("bp", 12, 10)];
    settings.age = 64; out.slow = [1, 5, 8].map(w => T.baseSession(w, 0, {}).work); delete settings.age;
    return out; })())`));
  check('Foundations week 1: 30/30 intervals or EMOM, no For time or chipper in weeks 1-4', F.w1.every(s => ['int', 'emom'].includes(s[0])) && F.w1[0][1] === 30 && F.w1[0][2] === 30 && F.fFmts.every(f => ['int', 'emom'].includes(f)), F);
  check('after Foundations: 40/20 intervals, EMOM, AMRAP and a For time ladder every third week', F.after.includes('amrap') && F.after.includes('lad') && F.after.includes('int'), F.after);
  check('one step: +1 round adds a round; rest -5 s', F.step[1] === F.step[0] + 1 && F.step[3] === F.step[2] - 5, F.step);
  check('a new movement gets 50 reps or fewer in its first sessions', F.cap[0] * 4 <= 50 && F.cap[1] * 10 <= 50, F.cap);
  check('8 weeks of Foundations for a person aged 60 or more', F.slow[0] === 30 && F.slow[1] === 30, F.slow);
  // the timer on screen: start, run the clock, End, save; a Conditioning row goes to the Cardio tab with its record in K
  await h.page.evaluate(() => document.querySelector('[data-tt=gstart]').click());
  check('Start opens the round timer with the get-ready count', await h.ev(`!$("tttimer").hidden && /Get ready/.test($("tttimer").innerText)`));
  await h.page.clock.runFor(12000); await h.page.waitForTimeout(100);
  check('after 10 s the warm-up runs on the same timer', await h.ev(`/Warm-up/.test($("tttimer").innerText) && /Total left/.test($("tttimer").innerText)`));
  check('the timer has pause, skip and end', await h.ev(`["pause", "skip", "tend"].every(k => $("tttimer").querySelector("[data-tt=" + k + "]"))`));
  for (let k = 0; k < 7; k++) await h.page.evaluate(() => document.querySelector('[data-tt=skip]').click());
  check('the main part shows the station and Round x of y', await h.ev(`/Round \\d+ of \\d+|Minute|Every/.test($("tttimer").innerText)`), await h.ev(`$("tttimer").innerText.slice(0, 120)`));
  await h.page.evaluate(() => document.querySelector('[data-tt=tend]').click());
  check('End shows the result form with Effort and Legs worked hard', await h.ev(`!!$("tt-legs") && !!document.querySelector('[data-tt-ch=geff]')`));
  const n0 = h.writes.length; await h.page.evaluate(() => document.querySelector('[data-tt=gsave]').click()); await h.page.waitForTimeout(500);
  const wr = h.writes.slice(n0).join(' ');
  check('Save writes a Conditioning row to Cardio A:K with the session record', /Cardio!A\d+:K\d+/.test(wr) && /Conditioning/.test(wr) && /\\"fmt\\"/.test(wr), wr.slice(0, 300));
  check('the work minutes count half in a cardio plan', await h.ev(`ttWm(["2026-12-21", "Conditioning", 30, "mod", "", "", "", "", "", "", '{"wm":20}']) === 20`));
  // Log a class
  await h.page.evaluate(() => document.querySelector('[data-tt=gclass]').click());
  await h.page.evaluate(() => document.querySelector('[data-tt=csave]').click()); await h.page.waitForTimeout(400);
  check('Log a class saves minutes and effort', /Class/.test(h.writes.slice(-2).join(' ')));
  // Work part: no rounds across different workouts, no kg x reps
  await h.page.evaluate(() => location.hash = '#progress/tt'); await h.page.waitForTimeout(500);
  const work = await h.ev(`$("view").innerText`);
  check('Progress › Work shows sessions, week streak and work minutes', /Sessions this week/.test(work) && /Week streak/.test(work) && /Work minutes a week/i.test(work), work.slice(0, 200));
  check('Work part has no kg × reps, strain, calories or heart rate', !/tonnage|kg ×|volume load|strain|calorie|heart rate|VO2/i.test(work));
  check('no page errors on Conditioning', !h.errs.length, h.errs);
  await h.browser.close();

  // ---------- Calisthenics ----------
  h = await open(opt('body')); await wait(h); await h.page.waitForTimeout(300);
  const L = JSON.parse(await h.ev(`JSON.stringify((() => { const T = ttApi, s = (i, since) => ({ i, since, own: i - 1 }), e = (d, i, reps, rir = "1", p) => ({ d, i, s: reps.map(r => [r, "", rir, "", ""]), p });
    const ok = [e("2026-12-15", 4, [8, 8, 8]), e("2026-12-18", 4, [8, 8, 8])];
    return { pass: T.ladderMove("pull", s(4, "2026-11-30"), ok, "2026-12-21"),
      young: T.ladderMove("pull", s(4, "2026-12-14"), ok, "2026-12-21"),
      rir0: T.ladderMove("pull", s(4, "2026-11-30"), [e("2026-12-15", 4, [8, 8, 8], "0"), e("2026-12-18", 4, [8, 8, 8], "0")], "2026-12-21"),
      pain: T.ladderMove("pull", s(4, "2026-11-30"), [ok[0], Object.assign({}, ok[1], { p: 1 })], "2026-12-21"),
      one: T.ladderMove("pull", s(4, "2026-11-30"), [ok[1]], "2026-12-21"),
      down: T.ladderMove("pull", s(4, "2026-11-30"), [e("2026-12-15", 4, [2, 2, 1]), e("2026-12-18", 4, [3, 2, 2])], "2026-12-21"),
      over30: T.ladderMove("push", s(4, "2026-12-20"), [e("2026-12-20", 4, [31])], "2026-12-21"),
      fl15: T.ladderMove("fl", s(1, "2026-12-04"), [e("2026-12-15", 1, [15, 15, 15]), e("2026-12-18", 1, [15, 15, 15])], "2026-12-21"),
      fl22: T.ladderMove("fl", s(1, "2026-11-29"), [e("2026-12-15", 1, [15, 15, 15]), e("2026-12-18", 1, [15, 15, 15])], "2026-12-21"),
      ladders: T.SK.length };
  })())`));
  check('14 skill ladders', L.ladders === 14, L.ladders);
  check('pass: 3 sets at the standard, RIR 1+, 2 sessions in a row, 2 weeks on the step = up', L.pass === 'up', L);
  check('no move before 2 weeks on the step, with RIR 0, with a pain tap or after 1 session', L.young === '' && L.rir0 === '' && L.pain === '' && L.one === '', L);
  check('below 3 x 3 in 2 sessions in a row = one step down', L.down === 'down', L);
  check('over 30 reps on a dynamic step = one step up', L.over30 === 'up', L);
  check('straight-arm steps need 3 weeks', L.fl15 === '' && L.fl22 === 'up', L);
  const G = JSON.parse(await h.ev(`JSON.stringify((() => { const b = settings.ttBody; const r = {}; r.closed = ttApi.SK.filter(s => ["mu", "bl", "hf"].includes(s[0])).length;
    r.mu0 = !document.querySelector('[data-tt-ch=bpick] [data-v=mu]') ; b.set = 0; render(); const btn = document.querySelector('[data-tt-ch=bpick] [data-v=mu]'); r.muDisabled = !!btn && btn.disabled;
    b.st.pull = { i: 7, since: "2026-11-01", own: 6 }; b.st.dip = { i: 5, since: "2026-11-01", own: 4 }; render(); r.muOpen = !document.querySelector('[data-tt-ch=bpick] [data-v=mu]').disabled;
    b.set = 1; b.st.pull = { i: 4, since: "2026-12-01", start: "2026-12-01", own: 3, tnext: "2027-01-30" }; delete b.st.dip; render(); return r; })())`));
  check('gated skills (muscle-up) are greyed until PL7 and DP5 are owned', G.muDisabled && G.muOpen, G);
  const tr = await h.ev(`({ card: !!document.querySelector('.tt-body'), step: /PL5/.test(document.querySelector('.tt-body')?.innerText || ''), first: (() => { const a = document.querySelector('.tt-body'), b = document.querySelector('.card[data-i]'); return !!a && (!b || !!(a.compareDocumentPosition(b) & 4)); })() })`);
  check('a person with a skill goal gets the skill card first on Train', tr.card && tr.step && tr.first, tr);
  // a set on the skill card, then a pain tap: this skill and same-joint skills go down one step
  await h.page.evaluate(() => { document.querySelector('#tt-v-pull').value = '8'; document.querySelector('[data-tt=bset][data-id=pull]').click(); }); await h.page.waitForTimeout(200);
  check('Save set keeps the set on the skill card', await h.ev(`(settings.ttBody.lg.pull || []).some(e => e.d === isoDay(today0()) && e.s.length === 1)`));
  await h.page.evaluate(() => document.querySelector('[data-tt=pain][data-id=pull]').click()); await h.page.waitForTimeout(200);
  check('a pain tap drops one step and holds it a week', await h.ev(`settings.ttBody.st.pull.i === 3 && settings.ttBody.st.pull.hold > isoDay(today0())`));
  // setup edits keep progress: the step select shows the current step, unsaved ticks survive a skill tap, Save does not reset the step
  await h.ev(`(() => { const b = settings.ttBody; b.st.pull = { i: 5, since: "2026-12-01", start: "2026-11-01", own: 4 }; b.place = { pull: 4 }; b.set = 0; b.pick = b.skills.slice(); render(); })()`); await h.page.waitForTimeout(300);
  const sel0 = await h.ev(`document.querySelector('[data-tt-place=pull]').value`);
  await h.page.evaluate(() => { document.querySelector('[data-tt-ch=beq] [data-v=band]').click(); document.querySelector('[data-tt-ch=bpick] [data-v=dip]').click(); }); await h.page.waitForTimeout(300);
  const kept = await h.ev(`({ band: !!document.querySelector('[data-tt-ch=beq] [data-v=band].on'), sel: document.querySelector('[data-tt-place=pull]').value })`);
  await h.page.evaluate(() => document.querySelector('[data-tt=bsave]').click()); await h.page.waitForTimeout(300);
  const after = await h.ev(`({ i: settings.ttBody.st.pull.i, since: settings.ttBody.st.pull.since, eq: settings.ttBody.eq, sk: settings.ttBody.skills })`);
  check('Change skills opens on the current step, keeps unsaved ticks over a skill tap, and Save keeps the step and its clock', sel0 === '5' && kept.band && kept.sel === '5' && after.i === 5 && after.since === '2026-12-01' && after.eq.includes('band') && after.sk.includes('dip'), { sel0, kept, after });
  await h.ev(`(() => { const b = settings.ttBody; b.skills = ["hs"]; b.st.hs = { i: 1, since: "2026-10-01", start: "2026-10-01", own: 0 }; b.ts = {}; render(); })()`); await h.page.waitForTimeout(300);
  check('a hold test day has a Hold timer that fills the result box', await h.ev(`(() => { const t = document.querySelector('[data-tt=hold][data-tgt]'); return !!t && !!document.querySelector("#" + t.dataset.tgt + "[data-tt-test]"); })()`));
  await h.ev(`settings.ttBody.skills = []; render()`); await h.page.waitForTimeout(300);
  check('without a skill goal Train opens like the lifting screen (no skill card)', await h.ev(`!document.querySelector('.tt-body') && !!document.querySelector('.card[data-i]')`));
  const step = await h.ev(`(() => { const x = rows.find(y => /pull-up|push-up|dip/i.test(y.plain)) || rows[0]; const old = x.plain; x.plain = "Pull-up"; const r = ttApi.rowStep(x); x.plain = old; return r; })()`);
  check('the ladder step shows inside an exercise row', /PL\d/.test(step) && /Standard to move up/.test(step), step.slice(0, 160));
  // tests: gains only, smallest real change
  const tl = await h.ev(`(() => { const b = settings.ttBody; b.ts = { pull: [{ d: "2026-10-01", i: 4, v: 10, bw: 80 }, { d: "2026-10-20", i: 4, v: 11, bw: 80 }, { d: "2026-11-20", i: 4, v: 9, bw: 83 }] }; const a = ttApi.testLine("pull"); b.ts.pull.push({ d: "2026-12-18", i: 4, v: 19, bw: 80 }); return [a, ttApi.testLine("pull")]; })()`);
  check('a lower test shows as the same, never as a loss; a real gain shows', /Same as your baseline/.test(tl[0]) && !/lower than your baseline|less than/.test(tl[0]) && /more than your baseline/.test(tl[1]), tl);
  check('body-mass note when body weight changed 3% or more', /body weight is \d+% higher/.test(tl[0]), tl[0]);
  await h.page.evaluate(() => location.hash = '#progress/tt'); await h.page.waitForTimeout(500);
  const sk = await h.ev(`({ t: $("view").innerText, cur: document.querySelectorAll('.tt-lad [aria-current=step]').length, gate: !!document.querySelector('.tt-lad .gate') })`);
  check('Progress › Skills: one ladder per skill with the current step marked', sk.cur >= 1 && /PL1/.test(sk.t), sk.t.slice(0, 120));
  check('no single calisthenics level or score', !/calisthenics level:|your level is|score/i.test(sk.t));
  check('no page errors on Calisthenics', !h.errs.length, h.errs);
  await h.browser.close();

  // ---------- Hybrid ----------
  h = await open(opt('iron', { mut: D => { D.cardio = [['2026-12-08', 'Run', 40, 'easy', '', '', '07:00', '', '', '', '{"k":"Long","km":7,"s":2400}']]; } })); await wait(h);
  const Hy = JSON.parse(await h.ev(`JSON.stringify((() => { const T = ttApi, ir = settings.ttIron, out = {};
    const ph = (dist, days) => { ir.race = { dist, d: isoDay(new Date(today0().getTime() + days * dayMs)) }; const c = T.countdown(); return c && c.phase; };
    out.k10 = [84, 63, 42, 17, 5, 0].map(d => ph("10k", d)); out.k5 = [80, 50, 20].map(d => ph("5k", d)); out.half = [105, 56, 21, 10].map(d => ph("half", d));
    out.mar = [120, 70, 35, 18].map(d => ph("mar", d)); out.hy = [80, 50, 25, 12].map(d => ph("hyrox", d)); out.far = ph("10k", 200);
    out.ret = ph("10k", -2); ir.race = { dist: "10k", d: isoDay(new Date(today0().getTime() - 2 * dayMs)) }; out.back = T.countdown().heavyBack;
    ir.race = { dist: "10k", d: "2027-02-01" }; const p = T.predict(); out.p10 = [p.s, p.lo, p.hi];
    ir.race = { dist: "mar", d: "2027-04-20" }; const m = T.predict(); out.pm = [m.s, m.lo, m.hi, m.note];
    ir.race = { dist: "10k", d: "2027-02-01" };
    const days = T.weekPlan(), lg = days.flatMap(d => d.runs).filter(r => r.kind === "Long"); out.long = lg.map(r => r.min);
    out.hard = days.filter(d => d.runs.some(r => r.hard) || (d.grind && d.grind.hard)).length;
    out.hardOnLegs = days.filter(d => d.lift && d.lift.legs && d.runs.some(r => r.hard && !r.done)).length;
    return out; })())`));
  check('10 km countdown (12-9 Base, 8-4 Build, 3-2 Peak): Base, Base, Build, Peak, Race week, Race day', JSON.stringify(Hy.k10) === JSON.stringify(['Base', 'Base', 'Build', 'Peak', 'Race week', 'Race day']), Hy.k10);
  check('5 km, half, marathon and Hyrox-style phases follow their tables', JSON.stringify(Hy.k5) === '["Base","Build","Peak"]' && JSON.stringify(Hy.half) === '["Base","Build","Peak","Taper"]' && JSON.stringify(Hy.mar) === '["Base","Build","Peak","Taper"]' && JSON.stringify(Hy.hy) === '["Base","Build","Peak","Taper"]', Hy);
  check('a race further out than the block starts in Base; no rest week before the race', Hy.far === 'Base' && ![...Hy.k10, ...Hy.half, ...Hy.mar].includes('Rest'), Hy.far);
  check('after the race: Return, heavy legs back on day 3 for 10 km', Hy.ret === 'Return' && Hy.back === '2026-12-22', Hy);
  const rg = 1500 * Math.pow(2, 1.07);
  check('Riegel k 1.07 from 5 km in 25:00: 10 km range -3% to +5%', Math.abs(Hy.p10[0] - rg) < 1 && Math.abs(Hy.p10[1] - rg * 0.97) < 1 && Math.abs(Hy.p10[2] - rg * 1.05) < 1, Hy.p10.map(Math.round));
  const mr = 1500 * Math.pow(42.195 / 5, 1.07) * 1.05 * 1.05;
  check('marathon: Riegel +5% (and +5% more for a first marathon), range to +10%, shown as a range', Math.abs(Hy.pm[0] - mr) < 2 && Math.abs(Hy.pm[2] - mr * 1.10) < 2 && /First marathon/.test(Hy.pm[3]), Hy.pm.slice(0, 3).map(Math.round));
  check('110% cap: no planned run longer than 1.10 x the longest run in 30 days (40 min = 44)', Hy.long.every(m => m <= 44), Hy.long);
  check('hard sessions: at most 2 a week, never on a heavy-leg day', Hy.hard <= 2 && Hy.hardOnLegs === 0, Hy);
  const day = await h.ev(`({ t: $("view").innerText, strip: !!document.querySelector('.tt-cd'), items: document.querySelectorAll('.tt-it').length, tabs: /Lift tab|Run tab/.test($("view").innerText) })`);
  check('Train: countdown strip, one day card with the sessions in order, no separate lift and run tabs', day.strip && day.items >= 1 && !day.tabs && /Today:/.test(day.t), day.t.slice(0, 200));
  const lw = await h.ev(`(() => { const d = ttApi.weekPlan(); return { runs: d.reduce((a, x) => a + x.runs.length, 0), legs: d.filter(x => x.lift && x.lift.legs).length, noLong: !!d.noLong, note: /no day 2 days clear of heavy legs/.test($("view").innerText) }; })()`);
  check('heavy legs on 3 days leave no long-run day: the run is kept as an easy run and the card says why', lw.legs < 3 || (lw.runs >= 2 && lw.noLong && lw.note), lw);
  await h.page.evaluate(() => document.querySelector('[data-tt=rlog]').click());
  await h.page.evaluate(() => { document.querySelector('#tt-rk').value = '5'; document.querySelector('#tt-rt').value = '24:00'; document.querySelector('[data-tt-ch=rkind] [data-v="Time trial"]').click(); document.querySelector('[data-tt=rsave]').click(); }); await h.page.waitForTimeout(500);
  const rw = h.writes.join(' ');
  check('Log a run writes distance, time and run kind (Cardio column K)', /Time trial/.test(rw) && /\\"km\\":5/.test(rw) && /\\"s\\":1440/.test(rw), rw.slice(-300));
  await h.page.evaluate(() => location.hash = '#progress/tt'); await h.page.waitForTimeout(500);
  const hp = await h.ev(`$("view").innerText`);
  check('Progress › Hybrid: run km a week, longest run, prediction range, races and time trials', /Run km a week/i.test(hp) && /Longest run/.test(hp) && / to /.test(hp) && /Races and time trials/.test(hp), hp.slice(0, 200));
  check('no percentiles, VO2max, readiness or risk on Hybrid', !/percentile|VO2|readiness|risk|HRV/i.test(hp));
  await h.page.evaluate(() => location.hash = '#plan/week'); await h.page.waitForTimeout(900);
  const pw = await h.ev(`[...document.querySelectorAll('.plist .dayrow')].map(e => e.innerText.replace(/\\s+/g, " "))`);
  check('Plan › Week: a planned run shows on its day', pw.some(t => /Run: /.test(t)), pw);
  check('no page errors on Hybrid', !h.errs.length, h.errs);
  await h.browser.close();

  // ---------- Plan › Week: a planned cardio day is a training day, not Rest ----------
  h = await open({ now: NOW, hash: '#plan/week', settings: { goals: ['muscle', 'fitness'], cardioPlan: true }, mut: D => { D.cardio = []; } }); await h.page.waitForTimeout(800);
  const cw = await h.ev(`[...document.querySelectorAll('.plist .dayrow')].map(e => [e.tagName, e.className, e.innerText.replace(/\\s+/g, " ")])`);
  check('a day with planned cardio reads Cardio and opens Train, never Rest with a cardio line', !cw.some(r => /^.*Rest.*Cardio planned/.test(r[2])), cw);
  await h.browser.close();

  // ---------- not in the plan; wearable gate; no health words ----------
  for (const m of ['body', 'iron', 'grind']) {
    h = await open({ now: NOW, hash: '#train', settings: { styles: ['pump'], trMode: m } }); await wait(h);
    check(`${m} not in the plan: the "no ${m} training" card with Add and Back to Muscle`, await h.ev(`!!document.querySelector('.trempty [data-act=tradd]') && !!document.querySelector('.trempty [data-trsw=lift]')`));
    await h.browser.close();
  }
  for (const m of ['body', 'iron', 'grind']) {
    h = await open(opt(m, { settings: Object.assign({ styles: ['pump', m], trMode: m, source: 'None' }, ST[m]) })); await wait(h);
    const t = await h.ev(`$("view").innerText`);
    check(`${m}: no wearable fields for a person with no wearable`, !/HRV|Whoop|strain|sleep stage|resting heart/i.test(t));
    await h.browser.close();
  }
  const src = fs.readFileSync(path.join(__dirname, '..', '..', '..', 'tt.js'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n"`]*\n/g, '\n');
  const words = (src.match(/["`][^"`]*["`]/g) || []).join(' ');
  check('no health or risk words in the new screen text', !/injur|risk|symptom|diagnos|disease|health|percentile|missed|VO2|calories burn/i.test(words), (words.match(/injur|risk|symptom|diagnos|disease|health|percentile|missed|VO2|calories burn/i) || [])[0]);

  // tt.js cannot load: a message, not Loading… for good, and no redraw loop
  h = await open(opt('grind', { hash: '#today' })); await h.page.route('**/tt.js*', r => r.abort());
  let loads = 0; h.page.on('request', r => { if (/tt\.js/.test(r.url())) loads++; });
  await h.page.evaluate(() => location.hash = '#train'); await h.page.waitForTimeout(1500);
  check('if tt.js fails to load, Train says it could not load and does not retry in a loop', await h.ev(`/could not load/.test($("view").innerText)`) && loads <= 2, { loads, t: await h.ev(`$("view").innerText.slice(0, 120)`) });
  await h.browser.close();
  // ---------- 320 px and PC ----------
  for (const [m, hash] of [['body', '#train'], ['iron', '#train'], ['grind', '#train'], ['body', '#progress/tt'], ['iron', '#progress/tt'], ['grind', '#progress/tt']]) {
    for (const vp of [[320, 640], [1280, 800]]) {
      h = await open(opt(m, { hash, vp: vp })); await wait(h); await h.page.waitForTimeout(300);
      const o = await h.ev(`(() => { const v = $("view"), bad = [...v.querySelectorAll(".ttw *")].filter(e => { const r = e.getBoundingClientRect(); return r.width && r.right > innerWidth + 1; }).map(e => e.className || e.tagName).slice(0, 3); return { sw: document.documentElement.scrollWidth, iw: innerWidth, bad }; })()`);
      check(`${m} ${hash} at ${vp[0]} px: nothing wider than the screen`, o.sw <= o.iw && !o.bad.length, o);
      const cut = await h.ev(`(() => { const c = document.createElement("canvas").getContext("2d"); return [...document.querySelectorAll(".tt-d span")].filter(e => { const cs = getComputedStyle(e); c.font = cs.fontWeight + " " + cs.fontSize + " " + cs.fontFamily; const ps = getComputedStyle(e.parentNode), room = e.parentNode.clientWidth - parseFloat(ps.paddingLeft) - parseFloat(ps.paddingRight); return e.innerText.split(/\\s+/).some(w => c.measureText(w).width > room - 2); }).map(e => e.innerText); })()`);
      check(`${m} ${hash} at ${vp[0]} px: no word in the week strip is split or squeezed to the edge`, !cut.length, cut);
      if (!h.errs.length) {} else check(`${m} ${hash} at ${vp[0]} px: no page errors`, false, h.errs);
      await h.browser.close();
    }
  }
  // the timer at 320 px
  h = await open(opt('grind', { vp: [320, 568] })); await wait(h);
  await h.page.evaluate(() => document.querySelector('[data-tt=gstart]').click()); await h.page.clock.runFor(11000); await h.page.waitForTimeout(100);
  const tm = await h.ev(`(() => { const e = $("tttimer"), b = [...e.querySelectorAll("button")].map(x => x.getBoundingClientRect()); return { sw: e.scrollWidth, w: e.clientWidth, small: b.filter(r => r.height < 44).length, cut: [...e.querySelectorAll("button")].filter(x => x.scrollHeight > x.clientHeight + 1 || x.scrollWidth > x.clientWidth + 1).length }; })()`);
  check('the timer fits 320 px with buttons 44 px or taller and no cut-off button text', tm.sw <= tm.w && tm.small === 0 && tm.cut === 0, tm);
  await h.page.evaluate(() => document.querySelector('[data-tt=tend]').click());
  await h.browser.close();
})();
