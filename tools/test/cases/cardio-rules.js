const { open, check, lines } = require('../lib.js');
// Rules: Conditioning Encyclopedia Part 23.1 (energy table, 75% credit, dose text, three-condition cut) and 23.4 (leg-day line).
const day = n => { const d = new Date(2026, 11, 14 + n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
// "now" = Mon 21 Dec 2026 09:00 (week 2, D1 = lower session); day(7) = today, day(6) = yesterday
const run = async (cardio, settings, extra) => { const h = await open({ now: '2026-12-21T09:00:00', hash: '#plan/cardio', settings: Object.assign({ height: '180', age: '30', gender: 'male', weight: '80', days: 4, mins: 60, activity: 'desk', goals: ['muscle'] }, settings || {}),
    mut: D => { D.cardio = cardio; const r = D.targets.find(v => v[0] && v[0].startsWith('Start bodyweight')); if (r) r[1] = '80'; } });
  if (extra) await h.ev(extra);
  await h.page.evaluate(() => document.querySelector('[data-cdw=e]')?.click());
  const o = await h.ev(`({ np: nutriPlan(), note: cardioNote(), kd: cardioKcalDay(80), stall: legStall() })`);
  o.page = await h.page.evaluate(() => (document.querySelector('#cdnote') || {}).innerText || '');
  o.label = await h.page.evaluate(() => [...document.querySelectorAll('[data-cd=e] button')].map(b => b.innerText.replace(/\s+/g, ' ').trim()));
  await h.page.evaluate(() => { location.hash = '#train'; }); await h.page.waitForTimeout(300);
  o.lines = await h.ev(`dayRows(week, day).map(x => [x.plain, cardioLegLine(x).replace(/<[^>]+>/g, " ").replace(/\\s+/g, " ").trim()])`); o.errs = h.errs; o.h = h; return o; };
const LINE = 'Cardio earlier: reps may be 1-3 lower. Next time lift first, or leave 6+ hours, or use another day.';
const legs = a => a.lines.filter(l => l[1]), none = a => a.lines.every(l => !l[1]);
const STALL = `(() => { const _c = coach; coach = x => Object.assign(_c(x), { stalled: true }); })()`;   // the coach's own flag, forced on
(async () => {
  let a = await run([]); const base = a.np.maint; check('no cardio: no note, no line, maintenance as before', !a.note && !a.kd && none(a) && a.np.cardio === 0, base);
  check('Moderate label', a.label.some(l => /^Moderate can talk, but only in short sentences$/.test(l)), a.label); await a.h.browser.close();

  // Rule 1: Type x Effort table, 75% credit, 28-day mean
  a = await run([[day(1), 'Bike', '40', 'easy'], [day(3), 'Incline walk', '50', 'easy'], [day(5), 'Bike', '30', 'mod']]);
  check('120 min: new dose text, no cut line, no running sentence', a.note === '120 min of cardio in the last 7 days. Inside the range that trials tested, cardio shows no cost to muscle size. Most of those trials were in people new to lifting.' && a.page === a.note, a.note);
  let exp = Math.round(0.75 * (40 * 3 + 50 * 3 + 30 * 5) * 80 / 60 / 28); check('energy: flat types at 3/5/7, 75% credit', a.np.cardio === exp && Math.abs(a.np.maint - (base + exp)) <= 1, [a.np.cardio, exp]);
  const met = await a.h.ev(`["Run","Stair climber","Cross-trainer","Bike","Rower","Incline walk","Other","Swim"].map(t => ["easy","mod","hard"].map(e => cardioMet(t, e)).join("/"))`);
  check('table: Run 6/7/9, Stair climber 4/6/8, Cross-trainer 3/5/8, others 3/5/7', met.join(' ') === '6/7/9 4/6/8 3/5/8 3/5/7 3/5/7 3/5/7 3/5/7 3/5/7', met);
  check('easy bike 6 days ago: no leg line', none(a)); await a.h.browser.close();
  a = await run([[day(1), 'Run', '30', 'easy'], [day(2), 'Stair climber', '20', 'hard'], [day(3), 'Cross-trainer', '30', 'hard']]);
  exp = 0.75 * (30 * 6 + 20 * 8 + 30 * 8) * 80 / 60 / 28; check('energy: Run, Stair climber and Cross-trainer use their own values', Math.abs(a.kd - exp) < 1e-6 && a.np.cardio === Math.round(exp), [a.kd, exp]); await a.h.browser.close();

  // Rule 2: "cut cardio first" needs goal + stalled leg lift + (over 150 min or 4+ sessions)
  const over = [[day(1), 'Run', '60', 'mod'], [day(3), 'Bike', '60', 'easy'], [day(5), 'Bike', '45', 'mod']];
  a = await run(over); check('165 min, no stall: no cut line, nothing about running', !a.stall && !/cut cardio|Running/.test(a.note) && /^165 min.*Inside the range that trials tested/.test(a.note), a.note); await a.h.browser.close();
  a = await run(over, null, STALL); check('165 min + muscle goal + stalled leg lift: cut cardio first', a.stall && /cut cardio first\.$/.test(a.note) && !/Running/.test(a.note), a.note); await a.h.browser.close();
  a = await run(over, { goals: ['strength'] }, STALL); check('Get stronger (no cardio goal): cut line too', /cut cardio first/.test(a.note), a.note); await a.h.browser.close();
  a = await run(over, { goals: ['cardio', 'muscle'] }, STALL); check('cardio is one of the goals: no cut line', !/cut cardio/.test(a.note), a.note); await a.h.browser.close();
  a = await run(over, { goals: ['fatloss', 'muscle'] }, STALL); check('fat loss is one of the goals: no cut line', !/cut cardio/.test(a.note), a.note); await a.h.browser.close();
  a = await run([[day(1), 'Bike', '40', 'easy'], [day(3), 'Bike', '50', 'easy'], [day(5), 'Bike', '30', 'mod']], null, STALL); check('120 min in 3 sessions with a stall: no cut line', a.stall && !/cut cardio/.test(a.note), a.note); await a.h.browser.close();
  a = await run([[day(1), 'Bike', '20', 'easy'], [day(2), 'Bike', '20', 'easy'], [day(4), 'Bike', '20', 'easy'], [day(5), 'Bike', '20', 'easy']], null, STALL); check('80 min in 4 sessions with a stall: cut line', /cut cardio first/.test(a.note), a.note); await a.h.browser.close();

  // Rule 3, same day (now = 09:00)
  const T = (type, min, eff, at, det) => [[day(7), type, String(min), eff, det || '', '', at]];
  const sameDay = async (name, rows, want) => { const b = await run(rows); const l = legs(b);
    check(name, want ? l.length === 1 && l[0][1] === LINE && b.lines.find(z => z[1]) === l[0] && !b.lines.find(z => /lateral raise|calf/i.test(z[0]))[1] : none(b), b.lines.map(z => [z[0], !!z[1]])); await b.h.browser.close(); };
  await sameDay('today: run 20 min easy at 07:00 = line on the first leg lift only, exact text', T('Run', 20, 'easy', '07:00'), true);
  await sameDay('today: run 15 min easy = no line', T('Run', 15, 'easy', '07:00'), false);
  await sameDay('today: hard bike 10 min = line', T('Bike', 10, 'hard', '07:00'), true);
  await sameDay('today: moderate bike 30 min = line', T('Bike', 30, 'mod', '08:59'), true);
  await sameDay('today: moderate bike 25 min = no line', T('Bike', 25, 'mod', '07:00'), false);
  await sameDay('today: easy incline walk 45 min = line', T('Incline walk', 45, 'easy', '07:00'), true);
  await sameDay('today: easy incline walk 40 min = no line', T('Incline walk', 40, 'easy', '07:00'), false);
  await sameDay('today: hard run timed 18:00, after now = no line', T('Run', 40, 'hard', '18:00'), false);
  await sameDay('today: row with no time (older sheet) = counts as earlier', [[day(7), 'Run', '30', 'easy']], true);

  // Rule 3, yesterday
  const Y = (type, min, eff, det) => [day(6), type, String(min), eff, det || '', '', '18:00'];
  const runs4 = [1, 2, 3, 4].map(n => [day(n - 14), 'Run', '10', 'easy']);   // 4 short runs in the last 28 days
  const yest = async (name, rows, want) => { const b = await run(rows); check(name, want ? legs(b).length === 1 : none(b), b.lines.map(z => [z[0], !!z[1]])); await b.h.browser.close(); };
  await yest('yesterday: hard run = line', [Y('Run', 20, 'hard')], true);
  await yest('yesterday: hard bike = no line', [Y('Bike', 40, 'hard')], false);
  await yest('yesterday: hard bike sprints (in details) = line', [Y('Bike', 20, 'hard', '6 x 30 s sprints')], true);
  await yest('yesterday: moderate run 45 min, few runs in 28 days = line', [Y('Run', 45, 'mod')], true);
  await yest('yesterday: moderate run 45 min, 4+ runs in 28 days = no line', [...runs4, Y('Run', 45, 'mod')], false);
  await yest('yesterday: moderate run 60 min, 4+ runs = line', [...runs4, Y('Run', 60, 'mod')], true);
  await yest('yesterday: easy bike 90 min = line', [Y('Bike', 90, 'easy')], true);
  await yest('yesterday: easy bike 80 min = no line', [Y('Bike', 80, 'easy')], false);
  await yest('2 days ago: hard run = no line', [[day(5), 'Run', '45', 'hard']], false);

  await yest('yesterday: hard Other with "legs worked hard" = line', [[day(6), 'Other', '30', 'hard', '', '', '18:00', '', '', 'hard']], true);
  await yest('yesterday: hard Other, no tick = no line', [[day(6), 'Other', '30', 'hard', '', '', '18:00', '', '', '']], false);
  await yest('yesterday: moderate Other with the tick = no line', [[day(6), 'Other', '30', 'mod', '', '', '18:00', '', '', 'hard']], false);

  // the line leaves a lift once all its sets are logged (the cardio was before the sets still to do)
  a = await run(T('Run', 30, 'mod', '07:00')); const first = legs(a)[0][0];
  const after = await a.h.ev(`(() => { const x = dayRows(week, day).find(v => v.plain === ${JSON.stringify(first)}); x.s.forEach((s, k) => { if (k < x.sets) s.reps = "8"; }); return cardioLegLine(x); })()`);
  check('lift with all sets logged: no line', after === '', after);
  const nexts = await a.h.ev(`dayRows(week, day).filter(legLift).slice(1).map(cardioLegLine)`);
  check('CR2: no other leg lift gets the line, before or after the first is done', nexts.length >= 1 && nexts.every(v => v === ''), nexts.length); await a.h.browser.close();

  // saving a session writes time, workload, conditions and the legs tick (columns G to J) and the header G1:K1
  a = await run([], null); await a.h.page.evaluate(() => { location.hash = '#plan/cardio'; }); await a.h.page.waitForTimeout(300);
  const legsRow = () => a.h.page.evaluate(() => document.querySelector('#cdLegsRow').hidden);
  check('"Legs worked hard" is hidden until the type is Other', await legsRow());
  await a.h.page.evaluate(() => { [...document.querySelectorAll('[data-cd=t] button')].find(b => b.dataset.v === 'Other').click(); });
  check('type Other shows the tick', !(await legsRow()));
  await a.h.page.evaluate(() => { const q = s => document.querySelector(s); q('#cdMin').value = '25'; q('#cdTime').value = '06:40'; q('#cdWork').value = '180'; q('#cdWorkU').value = 'W'; q('#cdHot').checked = true; q('#cdLegs').checked = true; q('[data-act=cdsave]').click(); }); await a.h.page.waitForTimeout(400);
  const saved = await a.h.ev(`D.cardio[D.cardio.length - 1]`), q = JSON.stringify(await a.h.ev(`ls.get("gl.queue", [])`)) + a.h.writes.join('');
  check('save: row has 10 cells: time, workload, Hot, legs', saved.length === 10 && saved[6] === '06:40' && saved[7] === '180 W' && saved[8] === 'Hot' && saved[9] === 'hard' && saved[0] === day(7), saved);
  check('save: write goes to Cardio A:J and G1:K1', /Cardio!A\d+:J\d+/.test(q) && /Cardio!G1:K1/.test(q) && /Workload/.test(q), q.slice(0, 300));
  const listed = await a.h.page.evaluate(() => (document.querySelector('.cditem') || {}).innerText || '');
  check('session list shows the workload and Hot', /180 W/.test(listed) && /Hot/.test(listed), listed);
  await a.h.page.evaluate(() => { [...document.querySelectorAll('[data-cd=t] button')].find(b => b.dataset.v === 'Bike').click(); const q = s => document.querySelector(s); q('#cdMin').value = '20'; q('#cdLegs').checked = true; q('[data-act=cdsave]').click(); }); await a.h.page.waitForTimeout(400);
  const bike = await a.h.ev(`D.cardio[D.cardio.length - 1]`); check('a Bike session never stores the legs tick; empty workload stays empty', bike[1] === 'Bike' && bike[9] === '' && bike[7] === '' && bike[8] === '', bike);
  a = Object.assign(a, { errs: a.h.errs }); check('no errors', !a.errs.length, a.errs.slice(0, 3)); await a.h.browser.close();
  a = await run([[day(-30), 'Bike', '90', 'hard']]); check('cardio older than 28 days: ignored', !a.note && a.np.cardio === 0); check('no errors', !a.errs.length, a.errs.slice(0, 3)); await a.h.browser.close();
})();
