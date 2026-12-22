/* Deep-test batch (22 Dec): one block per report, #445 #447 #448 #449 #454 #457 #459 #460 #461 #462 #464 #465 #467. */
const { open, check, logSet } = require('../lib.js');
const { PROFILES, fill } = require('../friends.js');
const P = n => PROFILES.find(p => p.name === n), LS = { 'gl.onboarded': true, 'gl.dobAsked': 1 }, SHOT = process.env.SHOT;
const text = h => h.page.evaluate(() => document.getElementById('view').innerText), wait = (h, ms) => h.page.waitForTimeout(ms);
const shot = (h, n) => SHOT && h.page.screenshot({ path: `${SHOT}/${n}.png` });
const J = (s, m) => ({ status: s, contentType: 'application/json', body: JSON.stringify({ error: { message: m } }) });
const T = [
  async () => { for (const calm of [true, false]) {
    const mut = D => [['D1', 'Squat', 150], ['D2', 'Competition bench press', 100], ['D3', 'Deadlift', 180]].forEach(([d, n, w0]) => { for (let w = 1; w <= 4; w++) { const r = D.log.find(r => r[0] === String(w) && r[1] === d); if (r) { fill(r, String(w0 + 2.5 * w), [['3', '2']]); r[26] = n; } } });
    const h = await open({ token: true, now: '2027-01-14T19:00:00', hash: '#progress/pl', mut, settings: { sheetMode: 'own', sheetId: 'f', sheetReady: true, std: 'm', goals: ['strength'], styles: ['power'], trMode: 'str', calm, pl: { date: '2027-03-11', goal: {} } } }); await wait(h, 800);
    const t = await text(h), n = (t.match(/body weight/gi) || []).length; check(`#445 hide weight ${calm ? 'on: SBD shows no body weight, the scores stay' : 'off: SBD still shows it'}`, (calm ? n === 0 : n >= 5) && /DOTS/.test(t), n); await shot(h, '445-' + calm); await h.browser.close(); } },
  async () => {
    const h = await open({ ...P('friend-3wk').opt, ls: LS, hash: '#train' }); await h.ev('week = 2; day = "D1"; curEx = 0; render(); 1'); await wait(h, 600);
    await h.page.evaluate(() => { window.TX = []; const f = CanvasRenderingContext2D.prototype.fillText; CanvasRenderingContext2D.prototype.fillText = function (t, ...a) { TX.push(t); return f.call(this, t, ...a); }; document.querySelector('[data-act=shareSession]').click(); }); await wait(h, 1500);
    const tx = await h.page.evaluate(() => TX.join(' ')); check('#447 the share picture has the date of the session', /21 Dec 2026/.test(tx) && !/6 Jan/.test(tx), tx.slice(0, 160));
    check('#447 and does not call that day "today"', !/\btoday\b/i.test(tx), tx.slice(-400));
    check('#447 the sticker has it too', /21 Dec/.test(await h.ev('stickerFacts().date')));
    const w = await h.ev('["Today was your 5th session.", "Today\'s session took 60 minutes.", "After 3 more sessions like today, it passes.", "You moved 5 tonnes today."].map(pastDay)');
    check('#447 wording for an earlier day', w.join('|') === "That day was your 5th session.|That session took 60 minutes.|After 3 more sessions like that one, it passes.|You moved 5 tonnes that day.", w);
    const w2 = await h.ev('["Four weeks ago your top weight on Squat was 100 kg. Today it was 110 kg.", "You passed 5,000 reps since you started today. Your total is now 5,010.", "Your estimated one-rep max on Squat is 120 kg today, up from 100 kg in your first session of it.", "No lift went above your best today."].map(pastDay)');
    check('#447 review: three fact lines and the no-bests line read right for an earlier day', w2.join('|') === "Four weeks ago your top weight on Squat was 100 kg. In that session it was 110 kg.|You passed 5,000 reps since you started, in that session. Your total is now 5,010.|Your estimated one-rep max on Squat was 120 kg that day, up from 100 kg in your first session of it.|No lift went above your best that day.", w2);
    const late = await h.ev('(() => { const x = dayRows(week, day).find(loggedSets); x.at = "2026-12-23T18:00:00"; return [isoDay(sessDay()), atMs(x) != null]; })()');
    check('#447 review: a session done two days late has the date it was done', late[0] === '2026-12-23' && late[1], late);
    await h.ev('{ const p = planFor(today0()); week = p.week; day = p.code || "D1"; } 1'); check('#447 the session of today keeps "today"', await h.ev('dIndexOf({ week, day }) !== dailyIndexFor(today0()) || pastDay("You moved 5 tonnes today.") === "You moved 5 tonnes today."')); await h.browser.close(); },
  async () => {
    const h = await open({ ...P('friend-3wk').opt, ls: LS, hash: '#progress' }); const how = () => h.ev('badges().find(b => b[1] === "Bench 1×")[5]');
    check('#448 the bench badge says what counts', /^No paused bench logged yet\. Only a paused or competition bench counts here\.$/.test(await how()), await how()); await h.browser.close(); },
  async () => {
    const base = 'Romanian deadlift', p = P('friend-3wk');
    for (const [u, tag, want] of [['lb', 'plate', 'Load lb'], ['kg', 'plate', 'Load kg'], ['num', 'plate', 'Load'], ['LB', 'plate', 'Load kg']]) {
      const h = await open({ ...p.opt, ls: LS, hash: '#train', mut: D => { p.opt.mut(D); D.mach = (D.mach || []).concat([[base + ' @ Gym B', '1', '0', '5', '', '', '', '', '', u, tag, 'Gym B']]); const v = D.log[125 - 5]; while (v.length < 46) v.push(''); v[7] = v[29] = v[30] = v[31] = '100'; v[45] = 'Gym B'; } }); await wait(h, 400);
      const l = await h.page.evaluate(() => document.querySelector('.card[data-i] .load label, .card[data-i] .load .ldlbl').innerText); check(`#449 a ${u} plate machine: "${want}"`, l === want, l); if (u === 'lb') await shot(h, '449'); await h.browser.close(); } },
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
  async () => { for (const vp of [[390, 844], [1366, 768]]) {
    const h = await open({ now: '2026-12-14T09:00:00', hash: '#today', settings: { name: 'Zed', sheetId: 'x' }, vp }); await h.ev('showSignIn(); 1'); await wait(h, 300);
    for (const s of ['dark', 'light']) { await h.page.emulateMedia({ colorScheme: s }); const c = await h.page.evaluate(() => { const l = e => { const [r, g, b] = getComputedStyle(e).color.match(/\d+/g).map(v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * b; }; return (l(document.querySelector('.splash a[href="privacy.html"]')) + .05) / (.0044 + .05); });
      check(`#457 ${vp[0]} px, ${s}: the Privacy link reads at 4.5:1 or better`, c >= 4.5, c.toFixed(2)); }
    if (vp[0] > 1000) { const o = await h.page.evaluate(() => { const p = [...document.querySelectorAll('.splash p')].map(e => e.getBoundingClientRect()); return [...document.querySelectorAll('.splash .blocks i')].slice(2, 4).some(i => { const b = i.getBoundingClientRect(); return p.some(r => b.right > r.left + 1 && b.left < r.right && b.bottom > r.top && b.top < r.bottom); }); }); check('#457 PC: no left block behind the text', !o); }
    await shot(h, '457-' + vp[0]); await h.browser.close(); } },
  async () => { for (const [goal, now] of [['mobility', '2026-12-14T09:00:00'], ['sport', '2026-12-14T09:00:00']]) {
    const h = await open({ ...P('friend-3wk').opt, ls: LS, now, hash: '#today', settings: { ...P('friend-3wk').opt.settings, goals: [goal], cardioPlan: false, styles: [] } }); await wait(h, 1200);
    let bad = [], seen = 0; for (let k = 0; k < 7; k++) { const r = await h.ev(`(async () => { const b = +new Date('2026-12-14T09:00:00') + ${k} * 864e5; Date.now = () => b; const O = window.OD = window.OD || Date; window.Date = class extends O { constructor(...a) { a.length ? super(...a) : super(b); } static now() { return b; } }; tDay = null; render(); const t = [...document.querySelectorAll('.tt-goal')]; const w = ttApi.weekPlan().find(d => d.iso === isoDay(today0())); return [t.map(e => e.innerText).join(), (w.goal || []).map(g => g.lab)]; })()`); seen += r[1].length; if (r[1].length ? !r[1].every(l => r[0].includes(l)) : r[0]) bad.push([k, r]); }
    check(`#459 ${goal}: each day of the week, Today names the same goal sessions as Plan`, seen > 0 && !bad.length, [seen, bad]); await shot(h, '459-' + goal);
    await h.ev('tDay = 0; render(); 1'); check(`#459 ${goal}: an older day shows no "today" line`, !(await h.page.evaluate(() => document.querySelector('.tt-goal')))); await h.browser.close(); } },
  async () => {
    const mut = D => D.log.forEach(r => { for (let k = 7; k < 47; k++) r[k] = k === 25 || k === 26 ? r[k] : ''; });
    const h = await open({ now: '2026-12-21T09:00:00', hash: '#me', token: true, mut, vp: [320, 568] }); await h.page.evaluate(() => document.querySelector('[data-act=pracgo]').click()); await wait(h, 500);
    const s = await h.page.evaluate(() => [document.querySelector('#pracbar li').innerText, document.querySelector('.card[data-i] button.save').innerText]); check('#460 step 1 names the button on the card', /Save\.$/.test(s[0]) && /save/i.test(s[1]), s);
    await h.ev('pracTick("log"); 1');
    for (const r of ['me', 'today', 'progress', 'plan']) { await h.page.evaluate(r => { location.hash = '#' + r; }, r); await wait(h, 400); const n = await h.page.evaluate(() => { const e = document.querySelectorAll('#pracnote'); return [e.length, e[0] && e[0].innerText]; }); check(`#461 ${r}: one notice says that practice is on, with a way out`, n[0] === 1 && /Practice is on/i.test(n[1]) && /End practice/i.test(n[1]), n); if (r === 'me') { await shot(h, '461'); check('#461 Me does not offer a second start', !/Start a practice session/i.test(await text(h))); } }
    await h.page.evaluate(() => document.querySelector('#pracnote [data-act=pracgo]').click()); await wait(h, 400); check('#461 going back keeps the done steps', await h.page.evaluate(() => document.querySelectorAll('#pracbar li.ok').length === 1 && !document.getElementById('pracnote')));
    check('#461 no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close(); },
  async () => { for (const [s, m, want] of [[404, 'Requested entity was not found.', /cannot open your training sheet/], [403, 'The caller does not have permission', /can no longer change your sheet/], [400, 'Unable to parse range: Log!A5:AV700', /The Log tab is missing or was renamed/]]) {
    const h = await open({ token: true, hash: '#train', now: '2026-12-15T09:00:00', settings: { name: 'Sam', sheetId: 'sheetX' } }); const i = await h.page.evaluate(() => +document.querySelector('.card[data-i]').dataset.i);
    await h.page.context().route(/sheets\.googleapis|googleapis\.com\/drive/, r => r.fulfill(J(s, m))); await h.ev('refresh(true)'); await wait(h, 900); await logSet(h, i, 0, 8, 2, 60); await wait(h, 1200);
    const b = await h.page.evaluate(() => { const e = document.getElementById('banner'); return [e.innerText, !!e.querySelector('[data-act=othersheet]'), !!e.querySelector('[data-act=flush]'), e.dataset.kind]; });
    check(`#462 ${s}: after a set the banner still says why and offers another sheet`, want.test(b[0]) && /not saved/.test(b[0]) && b[1] && b[2] && !b[0].includes(m), b); if (s === 404) { await shot(h, '462');
      await h.page.context().unroute(/sheets\.googleapis|googleapis\.com\/drive/); await h.page.evaluate(() => document.querySelector('#banner [data-act=flush]').click()); await wait(h, 1500); check('#462 when the sheet is back, Try again saves and the banner goes', await h.ev('queue.length === 0') && !(await h.page.evaluate(() => /not saved|cannot open/.test(document.getElementById('banner').innerText)))); }
    await h.browser.close(); } },
  async () => {
    const h = await open({ ...P('friend-3wk').opt, ls: LS, hash: '#today', vp: [320, 568] }); await wait(h, 500);
    const w = await h.page.evaluate(() => { const e = document.querySelector('#top .nobr'); return e && [e.getClientRects().length, e.innerText, document.documentElement.scrollWidth]; }); check('#464 320 px: "Week" and its number stay on one line', w && w[0] === 1 && /Week/.test(w[1]) && w[2] <= 320, w); await shot(h, '464');
    for (const q of [['Badge A'], ['6 dips', '10 dips', 'First session', 'Night owl with a long name']]) { await h.ev(`bdQueue.length = 0; bdQueue.push(...${JSON.stringify(q)}); clearTimeout(($("bdtoast") || {})._t); badgeShow(); 1`); await wait(h, 600);
      const o = await h.page.evaluate(() => { const b = document.querySelector('#bdtoast b').getBoundingClientRect(), e = document.querySelector('#bdtoast em').getBoundingClientRect(), t = document.getElementById('bdtoast').getBoundingClientRect(); return { over: b.right > e.left + 1 && e.right > b.left + 1 && b.bottom > e.top + 1 && e.bottom > b.top + 1, in: e.right <= t.right && t.right <= 320 && t.left >= 0 && e.width >= 30, h: t.height }; }); check(`#465 320 px, ${q.length} badge${q.length > 1 ? 's' : ''}: the two texts do not overlap, and the tab stays compact`, !o.over && o.in && o.h <= 32, o); await shot(h, '465-' + q.length); }
    await h.browser.close(); },
  async () => { for (const vp of [[1366, 768], [1920, 1080]]) {
    const h = await open({ ...P('friend-3wk').opt, ls: LS, hash: '#progress/overview', vp }); await wait(h, 900);
    const r = await h.page.evaluate(() => { const b = q => { const e = document.querySelector('#view>' + q).getBoundingClientRect(); return [e.left, e.top, e.width, e.height].map(Math.round); }; return { rec: b('.recstrip'), st: b('.stwin'), sc: b('.sscore') }; });
    check(`#467 ${vp[0]} px: the records strip is one row across, the score fills the left column`, r.rec[3] <= 60 && r.rec[2] > r.sc[2] && r.sc[0] < r.st[0] && r.sc[2] > r.st[2] && r.sc[1] === r.st[1], r); await shot(h, '467-' + vp[0]); await h.browser.close(); } },
];
(async () => { const only = process.env.ONLY; const Q = only ? only.split(',').map(i => T[i]) : T.slice(); await Promise.all([0, 1, 2, 3].map(async () => { while (Q.length) { const f = Q.shift(); try { await f(); } catch (e) { check('block ran: ' + String(e.message).slice(0, 200) + ' ' + f.toString().slice(12, 80), false); } } })); })();
