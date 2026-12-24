/* Deep-test batch (22 Dec), look changes: missions the app can count (#454), and Today names the goal session that Plan lists (#459). */
const { open, check } = require('../lib.js');
const { PROFILES, fill } = require('../friends.js');
const P = n => PROFILES.find(p => p.name === n), LS = { 'gl.onboarded': true, 'gl.dobAsked': 1 }, SHOT = process.env.SHOT;
const text = h => h.page.evaluate(() => document.getElementById('view').innerText), wait = (h, ms) => h.page.waitForTimeout(ms);
const shot = (h, n) => SHOT && h.page.screenshot({ path: `${SHOT}/${n}.png` });
const T = [
  async () => {
    const h = await open({ ...P('friend-3wk').opt, ls: LS, hash: '#today' });
    const m = (k, w) => h.ev(`rvMissionNow('mf:${k}', ${w})`);
    await h.ev(`D.cardio = [[isoDay(dateForIndex(riI0(3))), 'Run', '100', 'mod'], [isoDay(dateForIndex(riI0(3) + 6)), 'Run', '50', 'hard'], [isoDay(dateForIndex(riI0(3) + 7)), 'Run', '99', 'hard']]; settings.priority = ['Chest', 'Back', 'Quads']; 1`);
    const r = {}; for (const k of ['fibre', 'cardio', 'hiit', 'edge', 'volume', 'levelup', 'caffeine']) r[k] = [await m(k, 3), await m(k, 4)];
    check('#454 cardio minutes of that week only, done at 150', r.cardio[0] === '150 of 150 minutes. Mission done.', r.cardio);
    check('#454 one hard session is enough', r.hiit[0] === '1 hard cardio session. Mission done.' && !/done\./.test(r.hiit[1]), r.hiit);
    check('#454 sets, volume, level up and fibre have a number', /^\d+ of \d+ logged sets/.test(r.edge[0]) && /^Hard sets: Chest [\d.]+, Back [\d.]+, Quads [\d.]+\./.test(r.volume[0]) && /^(Beat last week on|No lift above)/.test(r.levelup[0]) && /^30 g of fibre met on 0 of 7/.test(r.fibre[0]), r);
    check('#454 this week says "so far"', /so far/.test(r.cardio[1]) && /so far/.test(r.edge[1]), r);
    const v = await h.ev(`(() => { const a = [], c = rows.filter(y => y.week === 3 && loggedSets(y)), lib = libList(), hit = c.filter(y => pbGcred((lib.find(e => e.name === y.plain) || { cred: [] }).cred, 'Chest') >= 1); c.forEach(y => y.hard = '0'); hit.forEach(y => y.hard = '12'); settings.priority = ['Chest']; a.push(hit.length, rvMissionNow('mf:volume', 3)); hit.forEach((y, j) => y.hard = j ? '0' : '11.5'); a.push(rvMissionNow('mf:volume', 3)); return a; })()`);
    check('#454 Volume Vault counts the hard sets of the muscle and is done at 12', v[0] > 0 && v[1].includes('Chest ' + v[0] * 12 + '.') && /done\./.test(v[1]) && /Chest 11\.5\./.test(v[2]) && !/done\./.test(v[2]), v);
    const e = await h.ev(`(() => { const x = rows.find(y => y.week === 3 && loggedSets(y)); const z = x.s.find(s => s.reps !== ''); const o = z.rir; const a = []; rows.filter(y => y.week === 3).forEach(y => y.s.forEach(s => { if (s.reps !== '') s.rir = '3'; })); a.push(rvMissionNow('mf:edge', 3)); z.rir = '4'; a.push(rvMissionNow('mf:edge', 3)); z.rir = ''; a.push(rvMissionNow('mf:edge', 3)); return a; })()`);
    check('#454 Edge Runner is done only when every set has 3 or fewer; an empty box does not count', /done\./.test(e[0]) && !/done\./.test(e[1]) && !/done\./.test(e[2]), e);
    const e2 = await h.ev(`(() => { const a = [], w3 = rows.filter(y => y.week === 3); w3.forEach(y => y.s.forEach(s => { if (s.reps !== '') s.rir = '3'; })); const z = w3.find(loggedSets).s.find(s => s.reps !== ''); z.rir = ''; z.v = 'str'; a.push(rvMissionNow('mf:edge', 3)); const keep = w3.map(y => y.s.map(s => s.reps)); w3.forEach(y => y.s.forEach(s => { s.reps = ''; })); a.push(rvMissionNow('mf:edge', 3)); w3.forEach((y, i) => y.s.forEach((s, j) => { s.reps = keep[i][j]; })); const c = D.cardio; D.cardio = undefined; const lc = loadCardio1; loadCardio1 = async () => {}; a.push(rvMissionNow('mf:cardio', 3), rvMissionNow('mf:hiit', 3)); loadCardio1 = lc; D.cardio = c; return a; })()`);
    check('#454 review: a Max set does not block Edge Runner, an empty week has no "0 of 0", and cardio shows no 0 before it is read', /done\./.test(e2[0]) && /^No sets logged/.test(e2[1]) && e2[2] === '' && e2[3] === '', e2);
    const l = await h.ev(`(() => { const x = rows.find(y => y.week === 3 && loggedSets(y) && prevDone(y) && prevDone(y).week === 2), y = prevDone(x), a = []; rows.filter(z => z.week === 3 && z !== x).forEach(z => z.s.forEach(s => { s.reps = ''; }));
      const set = (l, r, i) => { x.s[0] = { ...x.s[0], load: l, reps: r, rir: i }; a.push(/done\\./.test(rvMissionNow('mf:levelup', 3))); }; y.s[0] = { ...y.s[0], load: '50', reps: '8', rir: '2' }; set('52.5', '8', '2'); set('50', '9', '2'); set('50', '8', '2'); set('52.5', '7', '2'); set('52.5', '8', '1'); return a; })()`);
    check('#454 Level Up: more load or more reps at the same effort, nothing else', JSON.stringify(l) === '[true,true,false,false,false]', l);
    await h.browser.close();
    const g = await open({ now: '2027-01-10T10:00:00', hash: '#progress/review', token: true, settings: { goals: ['muscle'] } }); await wait(g, 700);
    const hint = await g.page.evaluate(() => Object.fromEntries([...document.querySelectorAll('.rimsn button')].map(b => [b.dataset.v, /cannot count/.test(b.innerText)])));
    check('#454 the picker marks only the missions the app cannot count', hint['mf:caffeine'] && hint['mf:wake'] && !hint['mf:edge'] && !hint['mf:volume'] && !hint['Log every set'], hint); await g.browser.close(); },
  async () => { for (const [goal, now] of [['mobility', '2026-12-14T09:00:00'], ['sport', '2026-12-14T09:00:00']]) {
    const h = await open({ ...P('friend-3wk').opt, ls: LS, now, hash: '#today', settings: { ...P('friend-3wk').opt.settings, goals: [goal], cardioPlan: false, styles: [] } }); await wait(h, 1200);
    let bad = [], seen = 0; for (let k = 0; k < 7; k++) { const r = await h.ev(`(async () => { const b = +new Date('2026-12-14T09:00:00') + ${k} * 864e5; Date.now = () => b; const O = window.OD = window.OD || Date; window.Date = class extends O { constructor(...a) { a.length ? super(...a) : super(b); } static now() { return b; } }; tDay = null; render(); const t = [...document.querySelectorAll('.tt-goal')]; const w = ttApi.weekPlan().find(d => d.iso === isoDay(today0())); return [t.map(e => e.innerText).join(), (w.goal || []).map(g => g.lab)]; })()`); seen += r[1].length; if (r[1].length ? !r[1].every(l => r[0].includes(l)) : r[0]) bad.push([k, r]); }
    check(`#459 ${goal}: each day of the week, Today names the same goal sessions as Plan`, seen > 0 && !bad.length, [seen, bad]); await shot(h, '459-' + goal);
    await h.ev('tDay = 0; render(); 1'); check(`#459 ${goal}: an older day shows no "today" line`, !(await h.page.evaluate(() => document.querySelector('.tt-goal')))); await h.browser.close(); } },
];
(async () => { const only = process.env.ONLY; const Q = only ? only.split(',').map(i => T[i]) : T.slice(); await Promise.all([0, 1, 2, 3].map(async () => { while (Q.length) { const f = Q.shift(); try { await f(); } catch (e) { check('block ran: ' + String(e.message).slice(0, 200) + ' ' + f.toString().slice(12, 80), false); } } })); })();
