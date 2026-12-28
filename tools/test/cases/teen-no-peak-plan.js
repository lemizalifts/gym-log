/* Rulebook G2 and P15 for ages 13 to 17: Progress › SBD has no meet, no peak plan, no 1-rep target and no load above the estimated max.
   The estimated max, the trend and the saved meet stay, and an adult sees the page as before. */
const { open, check, lines } = require('../lib.js');
const fill = (v, plain, load, sets) => { while (v.length < 47) v.push(''); v[26] = plain; v[7] = load; sets.forEach(([r, q], k) => { v[8 + 2 * k] = r; v[9 + 2 * k] = q; v[29 + k] = load; }); };
const mut = D => { [['D1', 'Squat', 80], ['D2', 'Competition bench press', 50], ['D3', 'Deadlift', 100]].forEach(([d, n, w0]) => { for (let w = 1; w <= 4; w++) { const r = D.log.find(r => r[0] === String(w) && r[1] === d); if (r) fill(r, n, String(w0 + 2.5 * w), [['6', '2']]); } }); };
const TEEN = { dob: '2011-06-01', ageOk: { band: 'teen', guardian: true } }, ADULT = { dob: '1996-06-01', ageOk: { band: 'adult' } };
const pl = { date: '2027-01-24', name: 'Spring open', goal: { bench: 70 }, start: {}, style: 'std' };
const heads = h => h.page.evaluate(() => [...document.querySelectorAll('#view h2')].map(e => e.textContent));
const text = h => h.page.evaluate(() => document.querySelector('#view').innerText);
const go = async (o) => { const h = await open({ now: '2027-01-14T19:00:00', hash: '#progress/pl', mut, ...o }); await h.page.waitForTimeout(600); await h.page.evaluate(() => document.querySelectorAll('.stl').forEach(d => { d.open = true; })); await h.page.waitForTimeout(50); return h; };
const ADULT_ONLY = [/^Road to/, /^Next milestone/, /^Overload/, /^Attempt plan/, /^Goal total/, /^Warm-up room/, /^On the platform/, /^Kit list/];
(async () => {
  let h = await go({ settings: { ...TEEN, std: 'm', pl, trMode: 'str' } }), H = await heads(h), t = await text(h);
  for (const re of ADULT_ONLY) check(`age 15: no card ${re.source.slice(1)}`, !H.some(x => re.test(x)), H);
  check('age 15: no meet, countdown or meet form', !/meet|attempt|federation/i.test(t) && !(await h.page.$('#view [data-pl=edit], #view [data-plf=date]')), (t.match(/.*(meet|attempt|federation).*/i) || [])[0]);
  check('age 15: no ask for a 1-rep best', !(await h.page.$('#view [data-plf^="start:"]')) && !/single|1 rep\b/i.test(t), (t.match(/.*(single|1 rep\b).*/i) || [])[0]);
  const chips = k => h.page.evaluate(k => [...document.querySelectorAll(`#view [data-pl=${k}]`)].map(b => b.textContent + (b.classList.contains('on') ? '*' : '')).join(' '), k);
  check('age 15: top set reps are 6 to 8', await chips('reps') === '6* 7 8', await chips('reps'));
  check('age 15: top set keeps 1 or more reps in the tank', await chips('rpe') === '3 2* 1', await chips('rpe'));
  const w = await h.ev('(() => { const o = plData()[plLift]; return [plN25(plLoadFor(o, o.e1, 6, 2)), o.e1]; })()');
  check('age 15: the load is for 6 reps with 2 left', t.includes(`${w[0]} kg × 6`) && w[0] < w[1], w);
  await h.page.evaluate(() => document.querySelector('#view [data-pl=reps][data-v="8"]').click()); await h.page.waitForTimeout(150);
  check('age 15: a rep chip still works', /kg × 8/.test(await text(h)));
  check('age 15: estimated max, trend and workload stay', H.includes('Forecast') && H.includes("Today's top set") && H.includes('Workload') && /MAX NOW/i.test(t), H);
  check('age 15: the workload table has no 90%+ zone', !/90%\+/.test(t));
  check('age 15: the forecast shows no goal', /MAX NOW/i.test(t) && !/goal|in hand/i.test(t) && !(await h.page.$('#view .pltrend[aria-label*=goal]')) && !/NaN|undefined|null/.test(t), (t.match(/.*(goal|in hand).*/i) || [])[0]);
  await h.ev('location.hash = "#progress/review"'); await h.page.waitForTimeout(900);
  check('age 15: Review has no card with a lift goal', await h.page.evaluate(() => !!document.querySelector('#view .rix[data-ri="9"]') && !document.querySelector('#view .rix[data-ri="8"]')));
  check('age 15: the saved meet is kept', await h.ev('settings.pl.date') === '2027-01-24' && await h.ev('settings.pl.goal.bench') === 70);
  check('age 15: Train shows the same 6-rep set, no meet week', await h.ev('(() => { plReps = 3; settings.goals = ["strength"]; settings.styles = ["power"]; settings.trMode = "str"; const s = trSbdHtml(); return /top set: [\\d.,]+ kg × 6/.test(s) && !/This week/.test(s); })()'), await h.ev('trSbdHtml().slice(-260)'));
  check('age 15: no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();

  h = await go({ settings: { ...TEEN, std: 'm', pl, calm: false } }); H = await heads(h);
  check('age 15, weight shown: no weight class advice', H.includes('Forecast') && !H.includes('Weight class'), H); await h.browser.close();

  h = await go({ mut: () => {}, settings: { ...TEEN, std: 'm' } }); t = await text(h);
  check('age 15, nothing logged: asks for a logged lift, not a 1-rep best', /log a squat/i.test(t) && !(await h.page.$('#view [data-plf^="start:"]')) && !/single|meet|1 rep\b/i.test(t), t.slice(0, 300)); await h.browser.close();

  for (const [n, who] of [['age 30', ADULT], ['age not known', {}]]) {
    h = await go({ settings: { ...who, std: 'm', pl } }); H = await heads(h);
    for (const re of ADULT_ONLY) check(`${n}: card ${re.source.slice(1)} stays`, H.some(x => re.test(x)), H);
    check(`${n}: the weight class card stays`, H.includes('Weight class'), H);
    check(`${n}: the forecast goal stays`, /^GOAL$/im.test(await text(h)) && /in hand|short of your goal/.test(await text(h)));
    check(`${n}: reps 1 2 3 5 and meet countdown stay`, await h.page.evaluate(() => [...document.querySelectorAll('#view [data-pl=reps]')].map(b => b.textContent).join(' ') === '1 2 3 5' && /\b10\s+days/i.test(document.querySelector('#view').innerText)));
    await h.ev('location.hash = "#progress/review"'); await h.page.waitForTimeout(900); await lines(h);
    check(`${n}: Review keeps the goal card`, await h.page.evaluate(() => /of 70 kg/.test((document.querySelector('#view .rix[data-ri="8"]') || {}).innerText || ''))); await h.browser.close(); }
})();
