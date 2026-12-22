/* A friend's plan tab (21 Dec): Day / Exercise / Sets / "Sets x Reps" / Start / week 1-8, with a swap list under the plan.
   Plan › Import must give his days with his sets and reps, leave the swap list out and put each lift in the right muscle. */
const { open, check } = require('../lib.js');
const ROWS = [["Day", "Exercise", "Sets", "Sets x Reps", "Start", "week 1"],
  ["Day 1: Push", "Dumbbell Bench Press", "4", "4x4-6", "36kg", "36kg"], ["", "Triceps bar Pushdowns / tri machine", "", "3x10-12", "", "35kg"],
  ["Day 2: Pull", "T-Bar rows", "", "4x4-6", "65kg", ""], ["", "Reverse flys", "", "3x15-20", "12kg", ""], ["", "Incline Dumbbell/Cable Curls", "", "3x8-10", "14kg", ""], ["", "hammer curls", "", "3x10-12", "16kg", ""],
  ["Day 3: Lower", "Hip Thrust Machine", "", "4x6-8", "120kg", ""], ["", "Calf Press on Leg Press", "", "3x12-15", "", ""], ["", "45° Back Extension", "", "3x10-12", "", ""], ["", "Cable Crunches", "", "3x10-15", "stack", "stack"],
  [], [], ["Muscle", "Alternatives"], ["Chest", "DB bench press / chest press machine"], ["Abs", "Ab crunch machine"], ["Swap only when kit is taken or something hurts."]];
(async () => {
  const h = await open({ now: '2026-12-21T21:00:00', token: true, settings: { sheetMode: 'own', sheetFrom: 'friend' } });
  await h.ev(`(async () => { sheetsCall = async (m, url) => /fields=sheets/.test(url) ? { sheets: [{ properties: { title: "Sheet1" } }] } : { valueRanges: [{ values: ${JSON.stringify(ROWS)} }] };
    await impApiLoad(); __imp('saveHistory = async () => ""'); window.__p = importOwnTabs(); })()`);
  await h.page.waitForTimeout(300);
  const asked = await h.page.evaluate(() => [...document.querySelectorAll('#colsheet .colq label')].map(l => l.firstChild.textContent));
  check('"Sets x Reps" is read as reps without a question', !asked.some(t => /Sets x Reps/.test(t)), asked);
  const first = await h.page.evaluate(() => [...document.querySelectorAll('#colsheet .colq')].map(q => q.querySelector('.chips button').dataset.v));
  check('"Start" and "week 1" (36kg, stack) guess Weight first', first[0] === 'w' && first[1] === 'w', first);
  await h.page.evaluate(() => document.querySelector('[data-act=colsdone]').click()); await h.ev('window.__p');
  check('the tab is kept as a plan tab', JSON.stringify(await h.ev('settings.planTabs')) === '["Sheet1"]');
  const p = JSON.parse(await h.ev('(async () => JSON.stringify(await readPlanTabs()))()')), ses = p ? p.weeks[0].sessions : [];
  check('3 training days; the swap list and its title row are not days', ses.map(s => s.name).join('|') === 'Day 1: Push|Day 2: Pull|Day 3: Lower', ses.map(s => s.name));
  const ex = Object.fromEntries(ses.flatMap(s => s.ex).map(x => [x.name, x]));
  check('Sets 4 with "4x4-6" is 4 x 4-6', ex['Dumbbell Bench Press'] && ex['Dumbbell Bench Press'].sets === 4 && ex['Dumbbell Bench Press'].reps === '4-6', ex['Dumbbell Bench Press']);
  check('"4x4-6" with no Sets is 4 x 4-6', ex['T-Bar rows'] && ex['T-Bar rows'].sets === 4 && ex['T-Bar rows'].reps === '4-6', ex['T-Bar rows']);
  const want = { 'Triceps bar Pushdowns / tri machine': 'Triceps', 'Reverse flys': 'Shoulders', 'Incline Dumbbell/Cable Curls': 'Biceps', 'hammer curls': 'Biceps',
    'Hip Thrust Machine': 'Glutes', 'Calf Press on Leg Press': 'Calves', '45° Back Extension': 'Hamstrings', 'Cable Crunches': 'Abs', 'T-Bar rows': 'Back', 'Dumbbell Bench Press': 'Chest' };
  const bad = Object.entries(want).filter(([n, g]) => !ex[n] || ex[n].group !== g).map(([n, g]) => `${n}: ${ex[n] && ex[n].group} (want ${g})`);
  check('every lift in the right muscle group', !bad.length, bad);
  check('guessGroup keeps the old answers', await h.ev('["Leg Curl","Leg Extension","Barbell Row","Chin-up","Lat Pulldown","Romanian Deadlift","Overhead Press","Hanging Leg Raise","Back Squat","Seated ham curl","Glute ham raise","Straight arm lat pushdown"].map(guessGroup).join()') === 'Hamstrings,Quads,Back,Back,Back,Hamstrings,Shoulders,Abs,Quads,Hamstrings,Hamstrings,Back');
  // a swap list over several columns has words, not numbers, in the reps column; a second tab with no sets or reps stays
  const two = JSON.parse(await h.ev(`(async () => { settings.planTabs = ["A", "B"]; settings.colMap = { A: { Day: "wo", Exercise: "ex", Reps: "reps", Alt: "skip" }, B: { Day: "wo", Exercise: "ex" } };
    sheetsCall = async () => ({ valueRanges: [{ values: [["Day", "Exercise", "Reps", "Alt"], ["Upper", "Bench", "3x8"], [], ["Chest", "DB bench press", "chest press machine", "pec deck"]] }, { values: [["Day", "Exercise"], ["Core", "Cable crunch"]] }] });
    return JSON.stringify((await readPlanTabs()).weeks[0].sessions.map(s => s.name)); })()`));
  check('swap list with words in the reps column is not a day; a tab with no numbers keeps its day', two.join('|') === 'Upper|Core', two);
  // every header known (no question): the column map is still saved, so Plan › Import can read the tab
  const clean = await h.ev(`(async () => { settings.colMap = {}; sheetsCall = async (m, url) => /fields=sheets/.test(url) ? { sheets: [{ properties: { title: "P" } }] } : { valueRanges: [{ values: [["Day", "Exercise", "Sets", "Sets x Reps"], ["Push", "Bench", "", "3x8-10"]] }] };
    impApi = null; impApiLoad.p = null; await impApiLoad(); await importOwnTabs(); const p = await readPlanTabs(); return p ? p.weeks[0].sessions[0].ex[0].reps : "none"; })()`);
  check('a plan tab with only known headers imports with no question', clean === '8-10', clean);
  const hist = await h.ev(`(async () => { await impApiLoad(); __imp('saveHistory = async rows => { window.__got = rows; return ""; }'); await importHistory(new File(["Date,Exercise,Weight,Sets x Reps\\n2026-12-01,Bench,80,3x10\\n"], "l.csv")); return window.__got ? window.__got[0][8] : histMsg; })()`);
  check('a dated log with "Sets x Reps" saves 10 reps, not 310', hist === 10, hist);
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})().catch(e => { console.error(e); process.exit(1); });

/* A plan file through Me › Import (no Google Sheets step): the plan review opens, the "How to run it" week sets the days,
   (SS B) pairs become supersets, the swap list fills Swap, the latest weight in Start / week N is the first load on Train. */
const fs = require('fs'), path = require('path');
(async () => {
  const b64 = fs.readFileSync(path.join(__dirname, '..', 'fixtures', 'plan-tab.xlsx')).toString('base64');
  const h = await open({ now: '2026-12-21T21:00:00', token: true, settings: { sheetMode: 'own' }, hash: '#me' });
  const r = JSON.parse(await h.ev(`(async () => { await importHistory(new File([Uint8Array.from(atob("${b64}"), c => c.charCodeAt(0))], "plan.xlsx")); await new Promise(r => setTimeout(r, 300));
    return JSON.stringify({ hash: location.hash, msg: histMsg, ses: imp && imp.plan && imp.plan.weeks[0].sessions, days: imp && imp.plan && planDays(imp.plan.weeks[0].sessions), view: document.querySelector('#view') ? document.querySelector('#view').textContent : "" }); })()`));
  check('Me › Import: a plan file opens the plan review, not "No dated sets"', r.hash === '#plan/import' && !/No dated sets/.test(r.msg) && /Your plan from plan\.xlsx/.test(r.view), [r.hash, r.msg]);
  const ses = r.ses || [], ex = Object.fromEntries(ses.flatMap(s => s.ex).map(x => [x.name, x]));
  check('3 days; swap list and its note are not days', ses.map(s => s.name).join('|') === 'Day 1: Push|Day 2: Pull|Day 3: Upper', ses.map(s => s.name));
  check('the written-out week (Mon, Wed, Fri) sets the days', (r.days || []).join() === '1,3,5', r.days);
  check('(SS B) pair becomes the app superset tag', !!ex['Weighted Dips (SS-B)'] && !!ex['Single arm Row (SS-B)'], Object.keys(ex));
  check('a lone (SS C) is left as text', !!ex['Face Pulls (SS C)'], Object.keys(ex));
  check('start load = right-most plain weight: 32 kg (week 1 over Start)', ex['Dumbbell Bench Press'] && ex['Dumbbell Bench Press'].start === 32, ex['Dumbbell Bench Press']);
  check('"62.5kg x6" is 62.5; "20kg single" is skipped', ex['T-Bar rows'] && ex['T-Bar rows'].start === 62.5, ex['T-Bar rows']);
  check('"stack" gives no start load', ex['Rope Pushdowns'] && ex['Rope Pushdowns'].start == null, ex['Rope Pushdowns']);
  check('swap list: chest options for the bench, back options for the row', JSON.stringify(ex['Dumbbell Bench Press'].alts) === '["DB bench press","chest press machine"]' && JSON.stringify(ex['T-Bar rows'].alts) === '["Barbell row","machine row"]', [ex['Dumbbell Bench Press'].alts, ex['T-Bar rows'].alts]);
  check('swap list: only options that share a word (lateral raise, not shoulder press first)', ex['Lateral Raises'].alts[0] === 'DB lateral raise' && !(ex['Face Pulls (SS C)'].alts || []).length, [ex['Lateral Raises'].alts, ex['Face Pulls (SS C)'].alts]);
  await h.ev('loadAll = async () => {}; 1');   // the harness cannot read the sheet back after the write
  await h.page.evaluate(() => document.querySelector('[data-act=impuse]').click()); await h.page.waitForTimeout(1200);
  const sw = JSON.parse(await h.ev('JSON.stringify(settings.startW || {})'));
  check('Use this plan saves the start loads by lift', sw['Dumbbell Bench Press'] === 32 && sw['Weighted Dips'] === 20 && !('Rope Pushdowns' in sw), sw);
  const w = h.writes.map(x => JSON.parse(x || '{}')).find(x => (x.data || []).some(d => /^Program!A5/.test(d.range)));
  const prog = w ? w.data.find(d => /^Program!A5/.test(d.range)).values.filter(v => v[3]) : [];
  check('Program Alt 1 and 2 come from his swap list', prog.some(v => v[3] === 'T-Bar rows' && v[4] === 'Barbell row' && v[5] === 'machine row'), prog.map(v => v.slice(3, 6)));
  // Train card: no history for the lift yet -> the load box holds the plan file's weight and the coach line says so
  const card = await h.ev(`(() => { const i = rows.findIndex(x => !prevDone(x) && !loggedSets(x) && unitOf(mk(x)) === "kg"); const x = rows[i]; settings.startW = { [x.plain]: 36 };
    const el = document.createElement("div"); el.innerHTML = card(x, i); return JSON.stringify({ load: (el.querySelector('input[data-a=load]') || {}).value, coach: (el.querySelector('.coach') || {}).textContent }); })()`);
  const c = JSON.parse(card);
  check('Train: first load is the plan file weight', c.load === '36', c);
  check('Train: coach line names it', /Your plan file says 36 kg/.test(c.coach || ''), c.coach);
  // review cases (21 Dec): files that look like plans but are not, or hold reps where a weight could be
  const odd = JSON.parse(await h.ev(`(() => {
    const P = (rows, sched) => planFromTabs([{ name: "T", rows, map: Object.fromEntries(rows[0].map(c => [c, ({ Day: "wo", Exercise: "ex", Reps: "reps" })[c]]).filter(e => e[1])) }], sched);
    const wk = P([["Day", "Exercise", "Reps", "Start", "Week 1", "Week 2"], ["A", "Bench", "8", "", "3x8", "3x10"], ["", "Plank", "1", "", "60", ""], ["", "Squat", "5", "90", "100kg", "3x5"], ["", "Row", "8", "70", "", ""]]).weeks[0].sessions[0].ex.map(x => x.start ?? null);
    const sc = schedOf([[["Mon", "Upper"], ["Tue", "Lower"], ["Wed", "Rest"], ["Thu", "Upper"], ["Fri", "Lower"], ["Sat", "Rest"], ["Sun", "Rest"]]]);
    const rowsW = [["Day", "Exercise"], ["Day 1: Push", "Bench"], ["", "Dips"], ["Day 2: Pull", "Row"], [], ["Mon", "Day 1: Push"], ["Tue", "Rest"], ["Wed", "Day 2: Pull"], ["Thu", "Rest"], ["Fri", "Rest"]];
    const wkDays = P(rowsW, schedOf([rowsW])).weeks[0].sessions.map(s => s.name);
    return JSON.stringify({ wk, sc: sc[""], wkDays }); })()`));
  check('week columns: "3x8" and a bare 60 are not weights; "100kg" is, a bare Start number is', JSON.stringify(odd.wk) === '[null,null,100,70]', odd.wk);
  check('a 4-day week with Upper and Lower twice keeps all 4 days', JSON.stringify(odd.sc) === '["mon","tue","thu","fri"]', odd.sc);
  const amrap = JSON.parse(await h.ev(`JSON.stringify(planFromTabs([{ name: "T", rows: [["Day", "Exercise", "Sets", "Reps"], ["Day 1", "Bench", "4", "8-12"], ["Day 2", "Pull-ups", "3", "AMRAP"], ["", "Dips", "3", ""]], map: { Day: "wo", Exercise: "ex", Sets: "set", Reps: "reps" } }]).weeks[0].sessions.map(s => s.name))`));
  check('a day with AMRAP or blank reps but a Sets number is kept (CI review on PR 357)', amrap.join('|') === 'Day 1|Day 2', amrap);
  check('a written-out week in the plan tab is not read as days', odd.wkDays.join('|') === 'Day 1: Push|Day 2: Pull', odd.wkDays);
  const logMsg = await h.ev(`(async () => { await impApiLoad(); __imp('window.__real = xlsxTabs; xlsxTabs = async () => window.__tabs'); window.__tabs = [{ name: "Log", rows: [["Date", "Exercise", "Weight"], ["1st Dec", "Bench", "80"], ["3rd Dec", "Bench", "82"]] }];
    location.hash = "#me"; await new Promise(r => setTimeout(r, 200)); await importHistory(new File([new Uint8Array([0x50, 0x4b, 3, 4])], "log.xlsx")); __imp("xlsxTabs = window.__real"); return histMsg + "|" + location.hash; })()`);
  check('a dated log with no Reps column is not opened as a plan', /No dated sets found/.test(logMsg) && !/plan\/import/.test(logMsg), logMsg);
  // 9 weeks: a 1-week plan written in week 2 of a block is now refused (its weeks would already be over, plan-chaos-22dec)
  await h.ev(`(async () => { await writePlan({ weeks: Array.from({ length: 9 }, (_, i) => ({ w: i + 1, deload: false, sessions: [{ name: "A", ex: [{ name: "Bench", sets: 3, reps: "8-12", rir: "1-2" }] }] })) }); })()`);
  check('any other plan written clears the file start loads', !(await h.ev('!!settings.startW')));
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();

  // setup: a new person's own sheet with this plan tab starts onboarding on "I have my own plan" and the file's days
  const h2 = await open({ now: '2026-12-21T21:00:00', token: true, settings: { sheetMode: 'own', sheetFrom: 'f' } });
  const s2 = JSON.parse(await h2.ev(`(async () => { await impApiLoad(); const tabs = await __imp("xlsxTabs")(new File([Uint8Array.from(atob("${b64}"), c => c.charCodeAt(0))], "p.xlsx"));
    sheetsCall = async (m, url) => /fields=sheets/.test(url) ? { sheets: tabs.map(t => ({ properties: { title: t.name } })) } : { valueRanges: tabs.map(t => ({ values: t.rows })) };
    impApi = null; impApiLoad.p = null; await impApiLoad(); __imp('saveHistory = async () => ""'); ls.del("gl.onboarded"); settings.wdays = []; settings.split = "";
    const p = importOwnTabs(); await new Promise(r => setTimeout(r, 300)); document.querySelector('[data-act=colsdone]')?.click(); await p;
    const plan = await readPlanTabs(); ls.set("gl.onboarded", true);
    return JSON.stringify({ split: settings.split, wdays: settings.wdays, days: planDays(plan.weeks[0].sessions) }); })()`));
  check('setup: a plan tab picks "I have my own plan"', s2.split === 'own', s2);
  check('setup: the written-out week gives the training days (Mon, Wed, Fri)', JSON.stringify(s2.wdays) === '[0,2,4]', s2.wdays);
  check('no errors', !h2.errs.length, h2.errs.slice(0, 3)); await h2.browser.close();
})().catch(e => { console.error(e); process.exit(1); });
