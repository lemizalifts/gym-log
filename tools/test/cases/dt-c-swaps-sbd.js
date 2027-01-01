// Deep-test batch C (21 Dec): swaps and SBD. One check per issue, named by its GitHub number.
const { open, check, logSet, moreAll, until } = require('../lib.js');
const { PROFILES, onboard } = require('../friends.js');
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
    await moreAll(h); await h.page.selectOption('.card[data-i="39"] select[data-a=swap]', { index: 1 }); await h.page.waitForTimeout(500); await h.page.locator('.swapask button', { hasText: 'already' }).click(); await h.page.waitForTimeout(500);
    const s = await h.ev('[rows[39].plain, rows[39].vr, mk(rows[39]), D.log[rows[39].r - 5][45] || ""]');
    check('#296 a swap drops the old exercise\'s machine variant', s[0] === 'Pendulum squat' && s[1] === '' && s[2] === 'Pendulum squat' && s[3] === '', s);
    const t = await h.ev('[document.getElementById("tX").textContent, (ls.get("gl.rest", {}) || {}).txt || ""]'); await h.page.waitForTimeout(400);
    const kept = await h.ev('(ls.get("gl.rest", {}) || {}).txt || ""');
    check('#297 the rest bar names the swapped-in exercise', /Set 3 next · Pendulum squat/.test(t[0]) && !/Hack/.test(t[0]) && !/Hack/.test(kept), [t[0], kept]);
    check('#296/#297 no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
  }
  if (part(304)) {
    const h = await open({ now: '2027-01-14T19:00:00', hash: '#progress/strength', mut: sbd(), settings: { trMode: 'str', goals: ['strength'], styles: ['power'] } }); await h.page.waitForTimeout(700);
    const s = await h.page.evaluate(() => [...document.querySelectorAll('.dsfore tr')].slice(1).map(t => t.cells[1].textContent));
    const want = await h.ev('PL_KEYS.map(k => plKg(sbdNow()[k].e1))');
    check('#304 Forecast "Now" is the same estimated max as the SBD card', s.length === 3 && s.every((v, i) => v === want[i]), [s, want]);
    await h.browser.close();
  }
  if (part(303)) {
    const h = await open({ hash: '#progress/pl', now: '2027-01-12T09:00:00', settings: { trMode: 'str', goals: ['strength'], styles: ['power'], pl: { date: '2027-03-13', name: '', goal: {}, start: { squat: 130, bench: 90, deadlift: 160 } } } });
    await h.page.locator('[data-pl=edit]').first().click();
    await h.page.evaluate(() => { const i = document.querySelector('[data-plf=date]'); i.value = '2026-11-01'; i.dispatchEvent(new Event('change', { bubbles: true })); }); await h.page.waitForTimeout(300);
    const r = [await h.ev('settings.pl.date'), await h.page.evaluate(() => document.querySelector('.plhome').innerText)];
    check('#303 a meet date in the past is not saved and the page says why', r[0] === '2027-03-13' && /That date has passed/.test(r[1]), [r[0], r[1].slice(0, 300)]);
    await h.browser.close();
  }
  if (part(290)) {
    const h = await open({ now: '2027-01-06T09:00:00', token: true, hash: '#progress/pl', mut: sbd(),
      settings: { trMode: 'str', goals: ['strength'], styles: ['power'], pl: { date: '2027-03-13', name: 'Spring Open', goal: { squat: 165, bench: 115, deadlift: 205 } } } }); await h.page.waitForTimeout(600); await h.page.evaluate(() => document.querySelectorAll('.stl').forEach(d => { d.open = true; }));
    const r = await h.page.evaluate(() => [document.querySelector('.plhome .plright').innerText, ([...document.querySelectorAll('section.card')].find(s => /Goal total/.test((s.querySelector('h2') || {}).textContent)) || {}).innerText || '']);
    check('#290 one goal total: the Goal total card starts at the sum of the typed goals', /485 goal total/.test(r[0]) && /Goal 485 kg/.test(r[1]), [r[0], r[1].slice(0, 60)]);
    await h.browser.close();
  }
  if (part(286)) {   // bench logged 4 weeks as plain "Bench press", no pause marked
    const h = await open({ now: '2027-01-14T19:00:00', hash: '#train', mut: sbd('Bench press'), settings: { trMode: 'str', goals: ['strength'], styles: ['power'] } }); await h.page.waitForTimeout(600);
    const t = await h.page.evaluate(() => (document.querySelector('.sbdnow') || {}).innerText || '');
    await h.page.evaluate(() => { location.hash = '#progress/pl'; }); await until(h, 'document.querySelector(".plhome")'); await h.page.waitForTimeout(600);
    const p = await h.page.evaluate(() => document.querySelector('.plhome').innerText);
    check('#286 logged bench is not called "Not logged yet"; Train and SBD say it needs paused reps', /not as paused reps/i.test(t) && /not as paused reps/i.test(p) && !/Not logged yet/i.test(p), [t, p.slice(-400)]);
    await h.browser.close();
  }
  if (part(287)) {   // a lifter who picked lb
    const h = await open({ now: '2027-01-14T19:00:00', hash: '#progress/pl', mut: sbd(), settings: { trMode: 'str', goals: ['strength'], styles: ['power'], units: { w: 'lb' } } }); await h.page.waitForTimeout(600);
    await h.page.evaluate(() => document.querySelector('[data-pl=edit]').click()); await h.page.waitForTimeout(300);
    const p = await h.page.evaluate(() => document.querySelector('.plhome').innerText);
    check('#287 a lb lifter is told the SBD form works in kg before typing a goal', /works in kg/.test(p), p.slice(0, 500));
    await h.browser.close();
  }
  if (part(288)) {   // a new friend whose only goal is Get stronger
    const P = PROFILES.find(p => p.name === 'new-friend'), h = await open(Object.assign({}, P.opt, { hash: '#today' })); await h.page.waitForTimeout(500);
    await onboard(h, { goals: ['strength'] });
    const r = await h.ev('[JSON.stringify(settings.styles), settings.trMode]');
    await h.page.evaluate(() => { location.hash = '#train'; }); await h.page.waitForTimeout(600);
    const card = await h.page.evaluate(() => !!document.querySelector('.sbdnow'));
    check('#288 the Strength goal in setup opens Train on Strength with the SBD card', r[0] === '["power"]' && r[1] === 'str' && card, [r, card]);
    await h.browser.close();
  }
  if (part(284) || part(283)) {   // a Muscle plan only, Train type Strength
    const clear = D => D.log.forEach(r => { for (let k = 7; k < r.length; k++) r[k] = ''; });   // Use as my plan needs an own sheet with nothing logged
    const h = await open({ hash: '#train', now: '2026-12-16T09:00:00', token: true, mut: clear, settings: { sheetMode: 'own', styles: ['pump'], goals: ['muscle'], trMode: 'str' } }); await h.page.waitForTimeout(600);
    const t = await h.page.evaluate(() => [!!document.querySelector('.sbdnow'), !!document.querySelector('.trempty')]);
    check('#284 Strength not in the plan: only the no-Strength card on Train', !t[0] && t[1], t);   // Progress still opens on SBD: training-sections.js asks for it
    await h.page.evaluate(() => document.querySelector('.trempty [data-act=trbuild]').click()); await h.page.waitForTimeout(700);
    await h.page.locator('[data-act=pbbuild]').click(); await h.page.waitForTimeout(800);
    await h.ev('api = async (m, p) => { if (m === "GET" && /Log!A5:R700/.test(decodeURIComponent(p))) return { valueRanges: [{}] }; if (m === "GET") throw { code: "offline" }; return {}; }; loadAll = async () => { render(); }; 1');   // as qa-train-days.js: the harness has no sheet to read back
    await h.page.locator('[data-act=pbuse]').click(); await h.page.waitForTimeout(2500);
    const s = await h.ev('[JSON.stringify(settings.styles), (settings.trMode = "str", trInPlan())]');
    check('#283 a block built from the Strength card puts Strength in the plan', /power/.test(s[0]) && s[1] === true, s);
    await h.browser.close();
  }
  if (part(269)) {   // false report: Plan > Week says "a new best" only when an earlier set of that lift exists
    const h = await open({ hash: '#train', now: '2026-12-16T09:00:00', token: true }); await h.page.waitForTimeout(600);
    await logSet(h, 38, 0, 10, 2, 22.5); await h.page.waitForTimeout(300);
    const a = await h.ev('[sessHeadline(1, "D3"), rows.filter(x => x.week === 1).filter(isPR).length]');
    check('#269 a first-ever log is a top set, not a new best, and not counted', /^Top set: Romanian deadlift 22.5 kg × 10/.test(a[0]) && a[1] === 0, a);
    await h.browser.close();
  }
  if (part(267)) {   // false report: by the app's own table, incline press machine 22.5 kg x 10 (2 in reserve) for a 50 kg woman is Novice
    const h = await open({ hash: '#today', now: '2026-12-16T09:00:00', settings: { std: 'f' } });
    const r = await h.ev(`(() => { const n = "Incline press machine (30 deg)", st = stdOf(n), c = curve(st, 50), e = setE1(22.5, 10, effQ(2), e1Fam(n, st), refOf(st, 50)).e;
      let sc = 100; for (let i = 1; i < c.length; i++) if (e <= c[i][0]) { sc = c[i - 1][1] + (e - c[i - 1][0]) / (c[i][0] - c[i - 1][0]) * (c[i][1] - c[i - 1][1]); break; }
      return [st.key, +e.toFixed(1), Math.round(sc), tierOf(sc).label]; })()`);
    check('#267 incline press machine 22.5 kg x 10 for a 50 kg woman scores Novice by the standards table', r[0] === 'machine_incline' && r[2] < 40 && /^Novice/.test(r[3]), r);
    await h.browser.close();
  }
})();
