/* Rulebook G2 for ages 13 to 17: five texts beside the plan do not name a failure set. An adult and an unknown age read them as before. */
const { open, check, lines } = require('../lib.js');
const fill = (v, load, sets) => { while (v.length < 47) v.push(''); v[7] = load; sets.forEach(([r, q], k) => { v[8 + 2 * k] = r; v[9 + 2 * k] = q; v[29 + k] = load; }); };
const mut = D => { for (const [d, n, w0] of [['D1', 'Pendulum squat', 60], ['D1', 'Leg press (feet low)', 120], ['D5', 'Machine shrug', 50]]) for (let w = 1; w <= 4; w++) { const r = D.log.find(r => r[0] === String(w) && r[1] === d && r[26] === n); if (r) fill(r, String(w0 + 2.5 * w), [['10', '1'], ['10', '0']]); } };
const plan = `impPreview({ weeks: [{ sessions: [{ name: 'Push', ex: [{ name: 'Cable fly', sets: 3, reps: '10-15', rir: '0-1, last set F' }] }] }] }, { err: '', warn: [] })`;
const tip = `(() => { const S = strength(sWin); for (const G of S.groups) { openMuscle(G.g); const t = (document.querySelector('#muscle .nexttip') || {}).textContent; if (t) return t; } return ''; })()`;
const go = async (who, goals) => { const h = await open({ now: '2027-01-14T19:00:00', hash: '#plan/build', mut, settings: { std: 'm', gender: 'male', goals, ...who } }); await h.page.waitForTimeout(700); await lines(h); return h; };
(async () => {
  for (const [n, who, teen] of [['age 15', { dob: '2011-06-01', ageOk: { band: 'teen', guardian: true } }, true], ['age 30', { dob: '1996-06-01', ageOk: { band: 'adult' } }, false], ['age not known', {}, false]]) {
    let h = await go(who, ['muscle']); const card = () => h.page.evaluate(() => (document.querySelector('#ptextras') || {}).innerText || '');
    const x = await card(), p = await h.ev(plan), t = await h.ev(tip), f = await h.ev(`!!sessionFacts(rows.filter(y => y.week === 4 && y.day === 'D1')).fail`);
    check(`${n}: Session extras ${teen ? 'has no drop set finisher' : 'offers the drop set finisher'}`, teen ? !x : /drop set for muscle/.test(x), x.slice(0, 160));
    check(`${n}: the preview of an imported plan ${teen ? 'shows RIR 1' : 'shows the plan as written'}`, teen ? /RIR 1</.test(p) : /RIR 0-1, last set F/.test(p), (p.match(/RIR [^<]*/) || [])[0]);
    check(`${n}: the next rank tip says ${teen ? 'with 1 rep left' : 'to failure'}`, teen ? /with 1 good rep left gets you there/.test(t) && !/failure/.test(t) : /to failure gets you there/.test(t), t);
    check(`${n}: a set at 0 ${teen ? 'gives no failure fact' : 'can give the failure fact'}`, f === !teen, f);
    check(`${n}: Techniques to try says ${teen ? '1' : '0'} to 3 reps short of failure`, (await h.ev('techCard()')).includes(`${teen ? 1 : 0} to 3 reps short of failure`));
    check(`${n}: no errors`, !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
    if (teen) { h = await go(who, ['sport', 'muscle']); const s = await card(); check('age 15 with a sport goal: the core finisher stays', /with core work/.test(s) && !/drop set|interval/.test(s), s.slice(0, 160)); await h.browser.close(); }
  }
})();
