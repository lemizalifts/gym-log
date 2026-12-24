/* Deep-test batch (22 Dec), the reports with a wrong number or date: one block per report, #445 #447 #448. */
const lib = require('../lib.js'), { check } = lib, H = [], open = async o => { const h = await lib.open(o); H.push(h); return h; };
const { PROFILES, fill } = require('../friends.js');
const P = n => PROFILES.find(p => p.name === n), LS = { 'gl.onboarded': true, 'gl.dobAsked': 1 }, SHOT = process.env.SHOT;
const text = h => h.page.evaluate(() => document.getElementById('view').innerText), wait = (h, ms) => h.page.waitForTimeout(ms);
const shot = (h, n) => SHOT && h.page.screenshot({ path: `${SHOT}/${n}.png` });
const T = [
  async () => { for (const calm of [true, false]) {
    const mut = D => [['D1', 'Squat', 150], ['D2', 'Competition bench press', 100], ['D3', 'Deadlift', 180]].forEach(([d, n, w0]) => { for (let w = 1; w <= 4; w++) { const r = D.log.find(r => r[0] === String(w) && r[1] === d); if (r) { fill(r, String(w0 + 2.5 * w), [['3', '2']]); r[26] = n; } } });
    const h = await open({ token: true, now: '2027-01-14T19:00:00', hash: '#progress/pl', mut, settings: { sheetMode: 'own', sheetId: 'f', sheetReady: true, std: 'm', goals: ['strength'], styles: ['power'], trMode: 'str', calm, pl: { date: '2027-03-11', goal: {} } } }); await wait(h, 800);
    await h.page.evaluate(() => document.querySelectorAll('.stl').forEach(d => { d.open = true; }));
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
];
(async () => { const only = process.env.ONLY; const Q = only ? only.split(',').map(i => T[i]) : T.slice(); await Promise.all([0, 1, 2, 3].map(async () => { while (Q.length) { const f = Q.shift(); try { await f(); } catch (e) { check('block ran: ' + String(e.message).slice(0, 200) + ' ' + f.toString().slice(12, 80), false); } } })); await Promise.all(H.map(h => h.browser.close().catch(() => {})));   // a block that threw left its browser open, and the file hung
})();
