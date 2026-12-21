// Deep-test batch C (21 Dec): swaps and SBD. One check per issue, named by its GitHub number.
const { open, check, logSet } = require('../lib.js');
const ONLY = process.argv[2];   // node dt-c-swaps-sbd.js 296 runs one part
const part = n => !ONLY || ONLY === String(n);
const fill = (v, plain, load, sets) => { while (v.length < 47) v.push(''); if (plain) v[26] = plain; v[7] = load; sets.forEach(([r, q], k) => { v[8 + 2 * k] = r; v[9 + 2 * k] = q; v[29 + k] = load; }); };
// powerlifting.js's lifter: squat, bench and deadlift in weeks 1 to 4 (bench name and loads can change)
const sbd = (bench = 'Competition bench press', w = [151, 100, 181]) => D => { [['D1', 'Squat', w[0]], ['D2', bench, w[1]], ['D3', 'Deadlift', w[2]]].forEach(([d, n, w0]) => { for (let k = 1; k <= 4; k++) { const r = D.log.find(r => r[0] === String(k) && r[1] === d); if (r) fill(r, n, String(w0 + 2.5 * k), [['3', '2']]); } }); };
(async () => {
  if (part(296) || part(297)) {   // week 1 D3: rows[39] is Hack squat, its first alt Pendulum squat
    const h = await open({ hash: '#train', now: '2026-12-16T09:00:00', token: true }); await h.page.waitForTimeout(500);
    await h.ev('saveMach("Hack squat" + VSEP + "Prime plate", {9: "lb"}); setVariant(rows[39], "Prime plate"); render(); 1');
    await logSet(h, 39, 0, 10, 2, 220); await h.page.waitForTimeout(300); await logSet(h, 39, 1, 9, 1, 220); await h.page.waitForTimeout(300);
    await h.page.selectOption('.card[data-i="39"] select[data-a=swap]', { index: 1 }); await h.page.waitForTimeout(500);
    const s = await h.ev('[rows[39].plain, rows[39].vr, mk(rows[39]), D.log[rows[39].r - 5][45] || ""]');
    check('#296 a swap drops the old exercise\'s machine variant', s[0] === 'Pendulum squat' && s[1] === '' && s[2] === 'Pendulum squat' && s[3] === '', s);
    const t = await h.ev('[document.getElementById("tX").textContent, (ls.get("gl.rest", {}) || {}).txt || ""]'); await h.page.waitForTimeout(400);
    const kept = await h.ev('(ls.get("gl.rest", {}) || {}).txt || ""');
    check('#297 the rest bar names the swapped-in exercise', /Set 3 next · Pendulum squat/.test(t[0]) && !/Hack/.test(t[0]) && !/Hack/.test(kept), [t[0], kept]);
    check('#296/#297 no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
  }
  if (part(304)) {
    const h = await open({ now: '2027-01-14T19:00:00', hash: '#progress/strength', mut: sbd(), settings: { trMode: 'str', styles: ['power'] } }); await h.page.waitForTimeout(700);
    const s = await h.page.evaluate(() => [...document.querySelectorAll('.dsfore tr')].slice(1).map(t => t.cells[1].textContent));
    const want = await h.ev('PL_KEYS.map(k => plKg(sbdNow()[k].e1))');
    check('#304 Forecast "Now" is the same estimated max as the SBD card', s.length === 3 && s.every((v, i) => v === want[i]), [s, want]);
    await h.browser.close();
  }
  if (part(303)) {
    const h = await open({ hash: '#progress/pl', now: '2027-01-12T09:00:00', settings: { trMode: 'str', styles: ['power'], pl: { date: '2027-03-13', name: '', goal: {}, start: { squat: 130, bench: 90, deadlift: 160 } } } });
    await h.page.locator('[data-pl=edit]').first().click();
    await h.page.evaluate(() => { const i = document.querySelector('[data-plf=date]'); i.value = '2026-11-01'; i.dispatchEvent(new Event('change', { bubbles: true })); }); await h.page.waitForTimeout(300);
    const r = [await h.ev('settings.pl.date'), await h.page.evaluate(() => document.querySelector('.plhome').innerText)];
    check('#303 a meet date in the past is not saved and the page says why', r[0] === '2027-03-13' && /That date has passed/.test(r[1]), [r[0], r[1].slice(0, 300)]);
    await h.browser.close();
  }
  if (part(290)) {
    const h = await open({ now: '2027-01-06T09:00:00', token: true, hash: '#progress/pl', mut: sbd(),
      settings: { trMode: 'str', styles: ['power'], pl: { date: '2027-03-13', name: 'Spring Open', goal: { squat: 165, bench: 115, deadlift: 205 } } } }); await h.page.waitForTimeout(600);
    const r = await h.page.evaluate(() => [document.querySelector('.plhome .plright').innerText, ([...document.querySelectorAll('section.card')].find(s => /Goal total/.test((s.querySelector('h2') || {}).textContent)) || {}).innerText || '']);
    check('#290 one goal total: the Goal total card starts at the sum of the typed goals', /485 goal total/.test(r[0]) && /Goal 485 kg/.test(r[1]), [r[0], r[1].slice(0, 60)]);
    await h.browser.close();
  }
  if (part(286)) {   // bench logged 4 weeks as plain "Bench press", no pause marked
    const h = await open({ now: '2027-01-14T19:00:00', hash: '#train', mut: sbd('Bench press'), settings: { trMode: 'str', styles: ['power'] } }); await h.page.waitForTimeout(600);
    const t = await h.page.evaluate(() => (document.querySelector('.sbdnow') || {}).innerText || '');
    await h.page.evaluate(() => { location.hash = '#progress/pl'; }); await h.page.waitForTimeout(600);
    const p = await h.page.evaluate(() => document.querySelector('.plhome').innerText);
    check('#286 logged bench is not called "Not logged yet"; Train and SBD say it needs paused reps', /not as paused reps/i.test(t) && /not as paused reps/i.test(p) && !/Not logged yet/i.test(p), [t, p.slice(-400)]);
    await h.browser.close();
  }
  if (part(287)) {   // a lifter who picked lb
    const h = await open({ now: '2027-01-14T19:00:00', hash: '#progress/pl', mut: sbd(), settings: { trMode: 'str', styles: ['power'], units: { w: 'lb' } } }); await h.page.waitForTimeout(600);
    await h.page.evaluate(() => document.querySelector('[data-pl=edit]').click()); await h.page.waitForTimeout(300);
    const p = await h.page.evaluate(() => document.querySelector('.plhome').innerText);
    check('#287 a lb lifter is told the SBD form works in kg before typing a goal', /works in kg/.test(p), p.slice(0, 500));
    await h.browser.close();
  }
})();
