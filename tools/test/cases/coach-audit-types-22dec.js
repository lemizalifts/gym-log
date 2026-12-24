// Coach audit 22 Dec, second pass (thread "Audit coach: cardio and training types"): the Hybrid race window, the Sport and
// Mobility week and the Calisthenics ladders, run on simulated users and checked against the Training Types Encyclopedia (TT)
// and the Conditioning Encyclopedia (CE). Every check failed on main 1.280.1 unless it says CONTROL.
const { open, check, lines } = require('../lib.js');
const wait = h => h.page.waitForFunction(() => window.GN_TT && !/Loading…/.test(document.querySelector('#view')?.innerText || ''), null, { timeout: 8000 }).catch(() => {});
const DAY = 864e5, iso = t => new Date(t).toISOString().slice(0, 10), gap = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / DAY);
(async () => {
  let h;
  // ---------- Hybrid: the lift card says "Upper body", so Start opens the session with its leg lifts set to skip (TT 2.6 W3) ----------
  const IR = (dist, d) => ({ styles: ['pump', 'iron'], trMode: 'iron', ttIron: { set: 1, prio: 'lift', days: 5, longDay: 5, run30: 'yes', start: '2026-11-02', prev: { km: 5, s: 1500, d: '2026-12-01' }, race: { dist, d, goal: 0 } } });
  const bad = [], seen = { up: 0, full: 0 };
  for (const day of [21, 23, 25]) for (const [dist, out] of [['5k', 2], ['10k', 3], ['half', 4], ['mar', 6], ['hyrox', 3], ['10k', -1], ['10k', 20]]) {   // Mon, Wed, Fri = the seed's 3 leg days
    h = await open({ now: `2026-12-${day}T09:00:00`, hash: '#train', token: true, settings: IR(dist, iso(Date.UTC(2026, 11, day + out))), mut: D => { D.cardio = []; } }); await wait(h); await h.page.waitForTimeout(250);
    const card = await h.ev(`([...document.querySelectorAll('.tt-it')].find(e => /Lift:/.test(e.innerText)) || { innerText: "" }).innerText.replace(/\\s+/g, " ")`);
    await h.page.evaluate(() => document.querySelector('[data-tt=lift]').click()); await h.page.waitForTimeout(400);
    const o = await h.ev(`(() => { const rs = dayRows(week, day), lg = rs.filter(legLift); return { legs: lg.length, skip: lg.filter(x => x.sets === 0 && x.lpd === "skip").length, upper: rs.filter(x => !legLift(x) && x.sets > 0).length, said: /upper body only: skip/i.test($("view").textContent) }; })()`);
    const up = /upper body/i.test(card);
    if (up) { seen.up++; if (!(o.legs && o.skip === o.legs && o.upper && o.said)) bad.push([dist, out, day, card, o]); }
    else { seen.full++; if (o.skip || o.said) bad.push(['full session cut', dist, out, o]); }
    if (h.errs.length) bad.push(['error', h.errs[0]]); await h.browser.close();
  }
  check('Hybrid: "Upper body" on the lift card (race window, 5 distances, and the days after a race): Start sets every leg lift to skip and keeps the others; 20 days out the session is whole', seen.up === 18 && seen.full === 3 && !bad.length, { seen, bad: bad.slice(0, 2) });

  // the state ends with its reason, and the other session tools keep it
  const lg = x => x.ev(`dayRows(week, day).filter(legLift).map(x => x.sets + (x.lpd || ""))`), start = x => x.page.evaluate(() => document.querySelector('[data-tt=lift]').click());
  h = await open({ now: '2026-12-21T09:00:00', hash: '#train', token: true, settings: IR('10k', '2026-12-24'), mut: D => { D.cardio = []; } }); await wait(h); await h.page.waitForTimeout(250); await start(h); await h.page.waitForTimeout(400);
  const en0 = v => h.ev(`(() => { const a = ls.get("gl.mode", {}), k = week + "|" + day; a[k].energy = ${v}; ls.set("gl.mode", a); applyMode0(); })()`); await en0(80); const en = await lg(h); await en0(0); await h.ev(`(() => { const a = ls.get("gl.mode", {}); a[week + "|" + day].lpd = 1; ls.set("gl.mode", a); applyMode0(); })()`);
  const sh = await lg(h), shUp = await h.ev(`dayRows(week, day).filter(x => !legLift(x) && x.lpd === "keep" && x.sets > 0).length`); await h.ev(`(() => { const a = ls.get("gl.mode", {}); delete a[week + "|" + day].lpd; ls.set("gl.mode", a); applyMode0(); })()`);
  check('Hybrid upper body only: Short session keeps upper body lifts and brings no leg lift back', sh.every(x => x === '0skip') && shUp > 0, { sh, shUp });
  await h.ev(`settings.trMode = "iron", render()`); await h.page.waitForTimeout(300);
  const again = await h.ev(`(document.querySelector('[data-tt=lift]') || { dataset: {} }).dataset.up`); await start(h); await h.page.waitForTimeout(400); const two = await lg(h);
  await h.page.clock.setFixedTime(new Date('2026-12-22T09:00:00')); await h.ev(`applyMode0()`); const next = await lg(h);
  check('Hybrid upper body only: Energy 80% does not bring the leg lifts back, a second Start keeps them out, and the next day the session is whole again', en.every(x => x === '0skip') && again === 'race soon' && two.every(x => x === '0skip') && next.every(x => parseInt(x) > 0), { en, again, two, next }); await h.browser.close();
  h = await open({ now: '2026-12-21T09:00:00', hash: '#train', token: true, settings: IR('10k', '2027-03-01'), mut: D => { D.cardio = [['2026-12-21', 'Run', 40, 'hard', '', '', '07:00']]; } }); await wait(h); await h.page.waitForTimeout(250);
  const why = await h.ev(`(document.querySelector('[data-tt=lift]') || { dataset: {} }).dataset.up`); await start(h); await h.page.waitForTimeout(400); const h2 = await lg(h);
  await h.page.clock.setFixedTime(new Date('2026-12-21T14:00:00')); await h.ev(`applyMode0()`); const h7 = await lg(h);
  check('Hybrid, hard run under 6 h ago: leg lifts set to skip, and back once the 6 h are over', why === 'hard run today' && h2.length && h2.every(x => x === '0skip') && h7.every(x => parseInt(x) > 0), { why, h2, h7 }); await h.browser.close();

  // ---------- Sport and Mobility (CE 14.2, 14.17, 23.2, 23.3) ----------
  const mk = (s, rows = [], now = '2026-12-21T09:00:00', mut) => open({ now, hash: '#plan/week', token: true, settings: Object.assign({ goals: ['muscle', 'sport'], styles: ['pump'], cardioPlan: false, age: '30' }, s), mut: D => { D.cardio = rows; if (mut) mut(D); } });
  const wk = x => x.ev(`ttApi.weekPlan().map(d => d.n + ":" + (d.lift ? d.lift.legs ? "LEGS" : "lift" : "-") + (d.goal || []).map(g => " " + g.lab + (g.hard ? " HARD" : "")).join(" +"))`);
  const legs = (x, L) => x.ev(`(() => { for (let k = -14; k < 77; k++) { const d = addD(new Date(2026, 11, 21), k), p = planFor(d); if (p && p.code) dayRows(p.week, p.code).filter(legLift).forEach(x => x.sets = ${JSON.stringify(L)}.includes((d.getDay() + 6) % 7) ? 3 : 0); } })()`);
  const OLD = [['2026-12-05', 'Other', 60, 'hard', 'Football', '', '18:00']];   // a Hard session in the last 28 days: this person is not new to Hard work
  h = await mk({}, OLD); await wait(h); await h.page.waitForTimeout(400); await legs(h, [3]); let w = await wk(h);
  check('CONTROL Sport, a person with a Hard session logged this month: sprints and a sport session are planned as Hard', w.filter(x => /HARD/.test(x)).length === 2 && w.some(x => /Sprints/.test(x)), w); await h.browser.close();
  for (const [n, s, weeks] of [['30 years, no cardio logged', {}, 4], ['new to training', { exp: 'start' }, 8], ['64 years', { age: '64' }, 8], ['BMI 35', { height: 175, weight: 108 }, 8], ['BMI 35, height kept in metres', { height: 1.75, weight: 108 }, 8]]) {
    h = await mk(s); await wait(h); await h.page.waitForTimeout(400); await h.ev(`setTab = true`); await legs(h, [3]); w = await wk(h);   // setTab: the sheet's settings are read, so the start date is kept
    const left = await h.ev(`typeof sportWait === "function" ? sportWait() : -1`); await h.page.clock.setFixedTime(new Date(Date.UTC(2026, 11, 21 + weeks * 7, 9))); const after = [await h.ev(`typeof sportWait === "function" ? sportWait() : -1`), (await wk(h)).filter(x => /HARD/.test(x)).length];
    check(`Sport, ${n}: no planned Hard session and no sprints for ${weeks} weeks, then both start (CE 14.2, 23.3)`, !w.some(x => /HARD|Sprints|Sport or game/.test(x)) && w.filter(x => /Cardio, 20 min/.test(x)).length === 2 && left === weeks && after[0] === 0 && after[1] === 2, { w, left, after }); await h.browser.close(); }
  h = await mk({}); await wait(h); await h.page.waitForTimeout(400); await h.ev(`setTab = true`); const w0 = await h.ev(`sportWait()`); await h.page.clock.setFixedTime(new Date('2026-12-28T09:00:00')); await h.ev(`D.cardio.push(["2026-12-23", "Other", 60, "hard", "Football", "", "18:00"])`);
  check('Sport: a Hard session logged during the wait ends the wait', w0 === 4 && await h.ev(`sportWait()`) === 0, [w0, await h.ev(`sportWait()`)]); await h.browser.close();
  for (const [n, start] of [['damaged', 'abc'], ['in the future', '2027-12-01'], ['empty', '']]) {
    h = await mk({ age: '64', sport: { start } }); await wait(h); await h.page.waitForTimeout(400); await h.ev(`setTab = true`); await legs(h, [3]); w = await wk(h); const left = await h.ev(`sportWait()`), kept = await h.ev(`settings.sport.start`);
    await h.ev(`D.cardio.push(["2026-12-21", "Other", 60, "hard", "Football", "", "07:00"])`);
    check(`Sport, 64 years, saved start date ${n}: it counts as no start (8 weeks from today, no sprints), and a logged Hard session ends the wait`, left === 8 && kept === '2026-12-21' && !w.some(x => /HARD|Sprints/.test(x)) && await h.ev(`sportWait()`) === 0, { left, kept, w }); await h.browser.close(); }
  h = await open({ now: '2026-12-21T09:00:00', hash: '#plan/cardio', token: true, settings: { goals: ['sport', 'muscle'], age: '64' }, mut: D => { D.cardio = []; } }); await h.page.waitForTimeout(500); await lines(h);
  let t = await h.ev(`(document.querySelector('.cpl') || { innerText: "" }).innerText.replace(/\\s+/g, " ")`); check('Sport card in the first weeks: fast work "In 8 weeks", not "Sprints and jumps", and no "0 of 1" Hard session', /Fast work In 8 weeks/i.test(t) && !/Sprints and jumps Short/i.test(t) && !/of 1/.test(t), t.slice(0, 200)); await h.browser.close();
  for (const [n, row, span] of [['today', '2026-12-22', 3], ['yesterday', '2026-12-21', 2]]) {
    h = await mk({}, OLD.concat([[row, 'Other', 60, 'hard', 'Football', '', '18:00']]), '2026-12-22T19:00:00'); await wait(h); await h.page.waitForTimeout(400); await legs(h, []); w = await wk(h);
    check(`Sport: a Hard game logged ${n}: no sprints and no Hard session on that day or the next (48 h, CE 14.2, 23.3)`, !w.slice(n === 'today' ? 1 : 0, span).some(x => /HARD|Sprints/.test(x)) && w.some(x => /Sprints/.test(x)), w); await h.browser.close(); }
  h = await mk({}, OLD, undefined, D => D.prog.forEach(v => { if (v && v[0] === 'D5') v[1] = 'Sun'; })); await wait(h); await h.page.waitForTimeout(400); await legs(h, [6]); w = await wk(h);
  check('Sport: heavy legs on Sunday: no sprints on Monday (CE 14.17), and sprints still get a day', await h.ev(`ttApi.weekPlan(addD(today0(), -7))[6].lift.legs`) && !/Sprints/.test(w[0]) && w.some(x => /Sprints/.test(x)), w); await h.browser.close();
  // a reduced week sweep: layouts x day of the week x what was logged
  h = await mk({ goals: ['sport'] }); await wait(h); await h.page.waitForTimeout(400); const sw = [];
  for (const L of [[], [0], [0, 3], [1, 4], [0, 2, 4]]) for (let d = 0; d < 7; d++) for (const did of ['none', 'hard1', 'hardY']) {
    await h.page.clock.setFixedTime(new Date(Date.UTC(2026, 11, 21 + d, 9))); await legs(h, L);
    const r = JSON.parse(await h.ev(`JSON.stringify((() => { const t = today0(), at = n => isoDay(addD(t, n)); settings.sport = { start: "2026-11-01" }; D.cardio = ${JSON.stringify(did)} === "none" ? [] : [[at(${did === 'hard1' ? 0 : -1}), "Other", 60, "hard", "", "", "07:00"]];
      const A = ttApi.weekPlan(addD(t, -7)).concat(ttApi.weekPlan()).map(d => ({ iso: d.iso, legs: !!(d.lift && d.lift.legs), goal: d.goal || [] })); return { A, hard: D.cardio.map(r => r[0]) }; })())`));
    r.A.slice(7).forEach((x, i) => x.goal.forEach(g => { const y = r.A[6 + i];
      if (g.fast && (x.legs || y.legs)) sw.push(['sprints on or after heavy legs', L, d, did]); if ((g.hard || g.fast) && (r.hard.includes(x.iso) || r.hard.includes(y.iso))) sw.push(['Hard or sprints within a day of a logged Hard session', L, d, did, g.lab]); })); }
  check('Sport, 105 simulated weeks: sprints never on or the day after heavy legs, nothing Hard on or the day after a logged Hard session', !sw.length, sw.slice(0, 3)); await h.browser.close();
  for (const goals of [['mobility', 'fitness'], ['fitness', 'mobility'], ['muscle', 'mobility', 'cardio']]) {
    h = await open({ now: '2026-12-21T09:00:00', hash: '#plan/cardio', token: true, settings: { goals, age: '34' }, mut: D => { D.cardio = []; } }); await h.page.waitForTimeout(500); await lines(h);
    const c = await h.ev(`[...document.querySelectorAll('.cpl')].map(c => c.innerText.replace(/\\s+/g, " "))`), m = c.find(x => /mobility plan/i.test(x)) || '', p = (c.find(x => /Your cardio plan/i.test(x)) || '').match(/plan (.*?) · week/i);
    check(`${goals[0] === 'mobility' ? 'CONTROL ' : ''}Mobility card, goals ${goals.join(' + ')}: names the cardio plan that shows below it, and does not ask for a goal that is picked`, p && new RegExp('Cardio As ' + p[1], 'i').test(m) && !/Pick Get fitter/.test(m), [(m.match(/Cardio (As|At)[^.]*\./i) || [''])[0], p && p[1]]); await h.browser.close(); }

  h = await open({ now: '2026-12-21T09:00:00', hash: '#plan/cardio', token: true, settings: { goals: ['mobility', 'fitness'], cardioPlan: false, age: '34' }, mut: D => { D.cardio = []; } }); await h.page.waitForTimeout(500); await lines(h);
  t = await h.ev(`[...document.querySelectorAll('.cpl')].map(c => c.innerText.replace(/\\s+/g, " ")).find(x => /mobility plan/i.test(x)) || ""`); check('Mobility card with the cardio plan off: does not ask for a goal that is picked', /Your cardio plan is off/.test(t) && !/Pick Get fitter/.test(t), t.slice(0, 260)); await h.browser.close();

  // ---------- Calisthenics ladders (TT 1.3, 1.7, 1.8, 1.9, 4.2): sets typed into the real skill card ----------
  const body = (st, x = {}) => open({ now: '2026-11-02T09:00:00', hash: '#train', token: true, settings: Object.assign({ styles: ['pump', 'body'], trMode: 'body', age: '30', ttBody: { set: 1, skills: Object.keys(st), eq: ['bar', 'dip', 'band', 'vest'], st: Object.fromEntries(Object.entries(st).map(([k, i]) => [k, { i, since: '2026-11-01', start: '2026-11-01', own: i - 1, tnext: '2027-12-01' }])), lg: {} } }, x) });
  const goto = async (x, d) => { await x.page.clock.setFixedTime(new Date(d + 'T09:00:00')); await x.ev('render()'); await x.page.waitForTimeout(120); };
  const set = (x, id, v, o = {}) => x.page.evaluate(([id, v, o]) => { const q = s => document.querySelector(s); q('#tt-v-' + id).value = v; if (o.band) q('#tt-b-' + id).value = o.band; if (o.kg) q('#tt-k-' + id).value = o.kg; q(`[data-tt="bset"][data-id="${id}"]`).click(); }, [id, String(v), o]);
  const pos = (x, id) => x.ev(`ttApi.SK.find(z => z[0] === "${id}")[5][settings.ttBody.st["${id}"].i][0]`);
  const DS = ['2026-11-03', '2026-11-06', '2026-11-10', '2026-11-13', '2026-11-17', '2026-11-20', '2026-11-23'];
  const run = async (id, i, v, n, o, x, days = DS, end = '2026-11-24') => { const b = await body({ [id]: i }, x); await wait(b); const a = await pos(b, id); let card = '';
    for (const d of days) { await goto(b, d); if (await pos(b, id) !== a) break; card = await b.ev(`(document.querySelector('.tt-sk') || {}).innerText || ''`); for (let k = 0; k < n; k++) await set(b, id, v, o); }
    await goto(b, end); const r = { a, b: await pos(b, id), card: card.replace(/\s+/g, ' ').slice(0, 260) }; await b.browser.close(); return r; };
  let r = await run('push', 4, 12, 3); check('CONTROL push-up 3 x 12 for 3 weeks: PU5 to PU6', r.b === 'PU6', [r.a, r.b]);
  r = await run('push', 4, 12, 3, {}, { age: '64' }, DS.slice(0, 5), '2026-11-18'); const r64 = await run('push', 4, 12, 3, {}, { age: '64' }), r30 = await run('push', 4, 12, 3, {}, {}, DS.slice(0, 5), '2026-11-18');
  check('age 64: one more week on each step (TT 1.8, 1.9): still PU5 on day 17 (age 30: PU6), PU6 after 3 weeks, and the card says "at least 3"', r.b === 'PU5' && r30.b === 'PU6' && r64.b === 'PU6' && /at least 3/.test(r.card), [r.b, r30.b, r64.b, r.card.slice(0, 140)]);
  r = await run('push', 4, 12, 3, {}, { ill: { from: '2026-11-02' } }); check('ill: the card says the easier practice does not count toward moving up, and it does not', r.b === 'PU5' && /does not count/.test(r.card), r);
  r = await run('pull', 5, 8, 3, { band: '20 kg' }); check('pull-up PL6 with a band does not pass the step without a band, and the card says so (TT 1.7)', r.b === 'PL6' && /band does not count/.test(r.card), r);
  r = await run('pull', 5, 31, 1, { band: '20 kg' }, {}, DS.slice(-1)); check('pull-up PL6: over 30 reps with a band is not a step up', r.b === 'PL6', [r.a, r.b]);
  r = await run('pull', 5, 31, 1, {}, {}, DS.slice(-1)); check('CONTROL pull-up PL6: over 30 reps without a band is a step up (TT 1.6)', r.b === 'PL7', [r.a, r.b]);
  r = await run('pull', 4, 8, 3, { band: '20 kg' }); check('CONTROL band-assisted pull-up PL5 with a band passes', r.b === 'PL6', [r.a, r.b]);
  r = await run('pull', 7, 6, 3); check('weighted pull-up PL8 with no added kg does not pass', r.b === 'PL8' && /with added kg/.test(r.card), r);
  r = await run('pull', 7, 6, 3, { kg: '5' }); check('CONTROL weighted pull-up PL8 with 5 kg passes', r.b === 'PL9', [r.a, r.b]);
  for (const [id, i, v, nm] of [['mu', 3, 2, 'muscle-up MU4, 3 x 2 (book standard 3 x 1-3)'], ['hspu', 5, 2, 'freestanding handstand push-up HP6, 3 x 2 (book 3 x 1-3)'], ['hf', 3, 4, 'human flag HF4, 3 x 4 s (book 3 x 3-5 s)'], ['pl', 6, 4, 'planche PN7, 3 x 4 s (book 3 x 3-5 s)']]) {
    r = await run(id, i, v, 3); check(`${nm}: no step down`, r.b === r.a, [r.a, r.b]); }
  r = await run('push', 4, 12, 2); check('push-up: 2 sets of 12 in each session is not a step down', r.b === 'PU5', [r.a, r.b]);
  r = await run('push', 4, 2, 3, {}, {}, DS.slice(0, 2)); check('CONTROL push-up: 3 x 2 in 2 sessions in a row is a step down (TT 1.3)', r.b === 'PU4', [r.a, r.b]);
  r = await run('push', 4, 12, 3, {}, {}, DS.slice(0, 4)); check('2 passed sessions inside the first 2 weeks: the card says "2/2 sessions passed"', /2\/2 sessions passed/.test(r.card), r.card.slice(0, 80));
  h = await body({ hs: 3, pl: 3, fl: 3, pull: 5 }); await wait(h); await goto(h, '2026-11-03'); await h.page.evaluate(() => document.querySelector('[data-tt=pain][data-id=hs]').click()); await h.page.waitForTimeout(200);
  const p = [await pos(h, 'hs'), await pos(h, 'pl'), await pos(h, 'fl'), await pos(h, 'pull')]; check('pain tapped on the handstand: the planche steps down too (both load the wrist, TT 1.3, 1.8); the front lever and pull-up stay', p.join() === 'HS3,PN3,FL4,PL6', p); await h.browser.close();

  // 14 ladders x 4 kinds of user x 30 weeks on the real bodyEval and painTap
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, T0 = Date.UTC(2026, 0, 5, 9), F = {}, add = (k, x) => (F[k] = F[k] || []).push(x);
  const U = { strong64: { age: 64, q: () => 1 }, weak: { age: 30, q: () => 0, start: 3 }, noisy: { age: 30, q: () => rnd() < .75 ? 1 : rnd() < .5 ? .7 : 0 }, pain: { age: 30, q: () => rnd() < .8 ? 1 : 0, pain: .05, start: 2 } };
  h = await body({ push: 0 }, {}); await wait(h);
  const SK = JSON.parse(await h.ev(`JSON.stringify(ttApi.SK)`)), ids = SK.map(s => s[0]), step = (id, i) => SK.find(s => s[0] === id)[5][i], J = Object.fromEntries(SK.map(s => [s[0], s[2].split(' ')])); let moves = 0;
  for (const [un, u] of Object.entries(U)) { const s0 = u.start || 0, H = {}, prev = {};
    await h.ev(`(() => { settings.age = "${u.age}"; settings.ttBody = { set: 1, skills: ${JSON.stringify(ids)}, st: {}, lg: {} }; ${JSON.stringify(ids)}.forEach(id => settings.ttBody.st[id] = { i: Math.min(${s0}, ttApi.SK.find(s => s[0] === id)[5].length - 1), since: "2026-01-05", start: "2026-01-05", own: ${s0 - 1} }); })()`);
    ids.forEach(id => { H[id] = []; prev[id] = { i: Math.min(s0, SK.find(s => s[0] === id)[5].length - 1), since: iso(T0), dem: '' }; });
    for (let d = 0; d < 210; d++) { const day = iso(T0 + d * DAY); await h.page.clock.setFixedTime(new Date(day + 'T09:00:00'));
      const st = JSON.parse(await h.ev(`(() => { ttApi.bodyEval(); return JSON.stringify(settings.ttBody.st); })()`));
      for (const id of ids) { const a = prev[id], b = st[id]; if (b.i === a.i) continue; moves++;
        const sp = step(id, a.i), l2 = H[id].filter(e => e.i === a.i && e.d >= a.since && e.d < day).slice(-2), g = gap(a.since, day), min = 7 * ((/x/.test(sp[5]) ? 3 : 2) + (u.age >= 60 ? 1 : 0));
        if (Math.abs(b.i - a.i) !== 1) add('moved 2 steps at once', [un, sp[0]]);
        if (b.i > a.i) { if (g < min) add('up before the minimum time on the step', [un, sp[0], g, min]); if (!(l2.length === 2 && l2.every(e => e.q >= 1))) add('up without 2 passed sessions in a row', [un, sp[0]]); }
        else { if (!(l2.length === 2 && l2.every(e => e.q === 0))) add('down without 2 sessions in a row under the minimum', [un, sp[0], day]); if (a.dem && gap(a.dem, day) < 7) add('down again inside the 1-week hold', [un, sp[0], a.dem, day]); a.dem = day; }
        a.i = b.i; a.since = day; }
      if (![1, 3, 5].includes(new Date(T0 + d * DAY).getUTCDay())) continue;
      const put = {}, pains = [];
      for (const id of ids) { const sp = step(id, prev[id].i), q = u.q(), lo = sp[4] === 's' ? (sp[3] <= 5 ? 3 : 5) : sp[3] <= 3 ? 1 : 3, v = q === 1 ? sp[3] : q === 0 ? Math.max(0, lo - 1) : Math.max(lo, Math.floor(sp[3] * q)), n = Math.max(3, sp[2]);
        put[id] = { i: prev[id].i, s: (/u/.test(sp[5]) ? ['L', 'R'] : ['']).flatMap(sd => Array.from({ length: n }, () => [v, /k/.test(sp[5]) ? 5 : '', '2', sd, ''])) }; H[id].push({ d: day, i: prev[id].i, q: v >= sp[3] ? 1 : v >= lo ? .7 : 0 });
        if (u.pain && rnd() < u.pain) pains.push(id); }
      const st2 = JSON.parse(await h.ev(`(() => { const P = ${JSON.stringify(put)}, b = settings.ttBody; for (const id in P) { (b.lg[id] = b.lg[id] || []).push({ d: "${day}", i: P[id].i, s: P[id].s }); b.lg[id] = b.lg[id].slice(-10); } ${JSON.stringify(pains)}.forEach(id => ttApi.painTap(id)); return JSON.stringify(b.st); })()`));
      if (pains.length) { const js = pains.flatMap(x => J[x]); for (const id of ids) if (J[id].some(z => js.includes(z))) { if (prev[id].i > 0 && st2[id].i >= prev[id].i) add('pain tap did not step a skill with the same joint down', [id]); prev[id] = { i: st2[id].i, since: day, dem: day }; H[id].forEach(e => { if (e.d === day) e.i = -1; }); } } } }
  check('14 ladders x 4 kinds of user x 30 weeks: up only after 2 passed sessions and the minimum time (one more week at 64), down only after 2 sessions under the minimum, never twice inside the 1-week hold, pain steps every skill of the joint down', moves > 150 && !Object.keys(F).length, { moves, F: Object.fromEntries(Object.entries(F).map(([k, v]) => [k, [v.length, v[0]]])) });
  check('no page errors', !h.errs.length, h.errs.slice(0, 2)); await h.browser.close();
})();
