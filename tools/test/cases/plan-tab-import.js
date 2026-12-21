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
  await h.ev(`sheetsCall = async (m, url) => /fields=sheets/.test(url) ? { sheets: [{ properties: { title: "Sheet1" } }] } : { valueRanges: [{ values: ${JSON.stringify(ROWS)} }] };
    saveHistory = async () => ""; window.__p = importOwnTabs(); 1`);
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
    await importOwnTabs(); const p = await readPlanTabs(); return p ? p.weeks[0].sessions[0].ex[0].reps : "none"; })()`);
  check('a plan tab with only known headers imports with no question', clean === '8-10', clean);
  const hist = await h.ev(`(async () => { let got; saveHistory = async rows => { got = rows; return ""; }; await importHistory(new File(["Date,Exercise,Weight,Sets x Reps\\n2026-12-01,Bench,80,3x10\\n"], "l.csv")); return got ? got[0][8] : histMsg; })()`);
  check('a dated log with "Sets x Reps" saves 10 reps, not 310', hist === 10, hist);
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})().catch(e => { console.error(e); process.exit(1); });
