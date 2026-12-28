/* Deep-test batch B (21 Dec): badges, weekly missions, practice session, finish flag and recap facts.
   One check per issue: #310 #307 #308 #309 #311 #314 #315 #333 #332 #331 #330 #335 #277. */
const { open, check, logSet, lines } = require('../lib.js');
const { PROFILES, fill } = require('../friends.js');
const pr = n => Object.assign({}, PROFILES.find(p => p.name === n).opt);
const ADULT = { ageOk: { band: 'adult', guardian: false, at: '2026-12-14' } };
const friend = (n, extra = {}) => { const o = Object.assign(pr(n), { ls: { 'gl.onboarded': true } }, extra); o.settings = Object.assign({}, pr(n).settings, ADULT, extra.settings || {}); return o; };
const empty = D => { D.log.forEach(r => { for (let k = 7; k < 48; k++) if (k !== 25 && k !== 26) r[k] = ''; }); };
const sleep = (h, ms) => h.page.waitForTimeout(ms);
const go = async (h, r) => { await h.page.evaluate(r => { location.hash = '#' + r; }, r); await sleep(h, 600); };
const covered = (h, sel) => h.page.evaluate(sel => { const b = [...document.querySelectorAll(sel)].find(e => e.offsetParent); if (!b) return 'missing'; const r = b.getBoundingClientRect(), e = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return !!(e && e.closest('#pracbar')); }, sel);
(async () => {
  let h;
  // #310: light cable isolation lifts in one first session score only a striped estimate, which earns no Strength badge
  h = await open({ hash: '#progress', now: '2026-12-15T09:00:00', token: true, settings: { sheetMode: 'own', sheetId: 'f', sheetReady: true, source: 'None' },
    mut: D => { empty(D); for (const r of D.log) if (r && r[2] && r[0] === '1' && r[1] === 'D1' && /lateral|Reverse cable/.test(r[2])) fill(r, '20', [['8', '2'], ['8', '2'], ['8', '2']]); } });
  { const got = JSON.parse(await h.ev('JSON.stringify(badges().filter(b => b[2]).map(b => b[1]))'));
    check('#310 one session of 20 kg cable lateral raises and reverse flys earns no First muscle badge', !got.some(n => /^First muscle/.test(n)) && got.includes('First session'), got); }
  await h.browser.close();

  // #307: the set that earns a badge shows the pop-up and the NEW tag at once, with no reload
  h = await open({ hash: '#train', now: '2026-12-14T18:00:00', token: true, mut: empty, settings: { sheetMode: 'own', sheetId: 'f', sheetReady: true, source: 'None' } });
  await sleep(h, 300); await h.ev('week = 1; day = "D1"; curEx = 0; render()'); await sleep(h, 300);
  { const i = await h.ev('rows.indexOf(dayRows(1, "D1")[0])'); await logSet(h, i, 0, 10, 2, 40); await sleep(h, 900);
    const r = JSON.parse(await h.ev('JSON.stringify({ seen: ls.get("gl.badgesSeen", []), nw: ls.get("gl.badgesNew", []), toast: (document.getElementById("bdtoast") || {}).textContent || "" })'));
    check('#307 first set: "First session" pops up and gets a NEW tag without a reload', r.seen.includes('First session') && r.nw.includes('First session') && /First session/.test(r.toast), r); }
  await h.browser.close();

  // #308: a person whose weight box is hidden (teen calm mode, or Me > Check-in fields) sees no Check-in streak KPI or badges
  for (const [who, s] of [['teen', { dob: '2011-03-01', ageOk: { band: 'teen', guardian: true, at: '2026-12-18' } }], ['adult who hides weight', { hideF: ['I'] }]]) {
    h = await open({ hash: '#progress', now: '2026-12-17T20:00:00', token: true, settings: Object.assign({ sheetMode: 'own', sheetId: 'f', sheetReady: true, source: 'None' }, s) }); await sleep(h, 500);
    const r = JSON.parse(await h.ev('JSON.stringify({ fam: badges().some(b => b[0] === "Check-in streak"), txt: /Check-in streak/i.test(document.getElementById("view").innerText) })'));
    check(`#308 ${who}: no Check-in streak KPI, tile or badges`, !r.fam && !r.txt, r);
    await h.browser.close();
  }

  // #309: an adult with Hide weight and calories on is not offered Caffeine Curfew, and a saved one is not shown
  h = await open({ hash: '#progress/review', now: '2027-01-10T10:00:00', token: true, settings: { calm: true, goals: ['muscle'], rvFocus: { 6: 'mf:caffeine' } } }); await sleep(h, 600);
  await lines(h);
  { const r = JSON.parse(await h.ev('JSON.stringify({ calm: calmMode(), tile: /Caffeine Curfew/i.test(document.getElementById("view").innerText), line: rvFocusLine(6) })'));
    check('#309 calm mode adult: no Caffeine Curfew tile in the review and none on Today', r.calm && !r.tile && !r.line, r); }
  await h.browser.close();

  // #311: Me > Check-in fields lists no wearable-only fields while the person has no wearable
  h = await open(Object.assign(friend('friend-3wk', { settings: { source: 'None' } }), { hash: '#me', vp: [320, 700] })); await sleep(h, 600);
  { const r = JSON.parse(await h.ev('JSON.stringify({ has: hasWearable(), cols: WEAR_ONLY.filter(c => document.querySelector(\'#view [data-act=fieldtog][data-col="\' + c + \'"]\')) })'));
    check('#311 no wearable: Me > Check-in fields has no HRV, SpO2, skin temp, recovery or strain buttons', !r.has && !r.cols.length, r); }
  await h.browser.close();

  // #314: the mission card on Today says how far the week is; the review of that week gives the result
  h = await open(Object.assign(friend('friend-3wk', { settings: { rvFocus: { 4: 'Log every set' } } }), { hash: '#today' })); await sleep(h, 600);
  { const t = await h.page.evaluate(() => (document.querySelector('#view .rvfocus') || {}).innerText || '');
    await go(h, 'progress/review'); await h.page.waitForSelector('[data-ri="10"]', { timeout: 8000 }).catch(() => {});   // the review builds after the hash change; under CI load 600 ms was too short (rv was empty)
    await lines(h); const rv = await h.page.evaluate(() => (document.querySelector('[data-ri="10"]') || {}).innerText || '');
    check('#314 Paper Trail: Today says "N of M sets logged" and Progress > Review of that week says it too', /\d+ of \d+ sets logged/.test(t) && /Paper Trail/.test(rv) && /\d+ of \d+ sets logged/.test(rv), { t, rv }); }
  await h.browser.close();

  // #315: the review of a past week does not offer a mission for a week that has started or ended
  h = await open(Object.assign(friend('friend-3wk'), { now: '2027-01-13T09:00:00', hash: '#progress/review' })); await sleep(h, 600);
  { const now = await h.page.evaluate(() => document.querySelectorAll('[data-ri="10"] [data-rifoc]').length);
    await h.ev('pWeek = 2; render()'); await sleep(h, 300);
    const old = await h.page.evaluate(() => document.querySelectorAll('[data-rifoc]').length);
    check('#315 review of week 2 (now week 5) offers no mission; this week still does', now > 0 && old === 0, { now, old }); }
  await h.browser.close();

  // #333: a practice set does not change Progress, Plan, Me or Today; Train keeps it while practice is on
  h = await open(Object.assign(friend('friend-3wk'), { hash: '#progress' })); await sleep(h, 600);
  { const snap = 'JSON.stringify({ st: streaks(), n: rows.filter(loggedSets).length, b: badges().filter(b => b[2]).length })', before = await h.ev(snap);
    await go(h, 'me'); await h.page.evaluate(() => document.querySelector('[data-act=pracgo]').click()); await sleep(h, 700);
    const i0 = await h.page.evaluate(() => +document.querySelector('.card[data-i]').dataset.i); await logSet(h, i0, 1, 12, 2, 5); await sleep(h, 800);
    const onTrain = await h.ev('rows.filter(loggedSets).length');
    const after = {}; for (const r of ['progress', 'plan', 'me', 'today']) { await go(h, r); after[r] = await h.ev(snap); }
    await go(h, 'train'); const back = await h.ev('rows.filter(loggedSets).length');
    check('#333 practice set: Progress, Plan, Me and Today count the same as before; Train still shows it', Object.values(after).every(a => a === before) && onTrain === JSON.parse(before).n + 1 && back === onTrain, { before, after, onTrain, back }); }
  await h.browser.close();

  // #332 #331 #330: practice bar and the sheet, the feedback form, the rest timer
  const pracOpen = async vp => { const o = Object.assign(pr('new-friend'), { ls: {}, hash: '#today', vp }); o.settings = Object.assign({}, o.settings, { name: 'Sam' }, ADULT);
    const x = await open(o); await sleep(x, 400); await x.page.evaluate(() => document.querySelector('[data-act=pracgo]').click()); await sleep(x, 600); return x; };
  h = await pracOpen([390, 700]);
  { const reqs = []; h.page.on('request', r => { if (/docs\.google\.com\/forms/.test(r.url())) reqs.push(r.url()); });
    await h.page.evaluate(() => document.querySelector('[data-act=feedback]').click()); await sleep(h, 700);
    const cov = await covered(h, '#fbtext');
    await h.page.evaluate(() => { document.getElementById('fbtext').value = 'practice note'; document.querySelector('[data-act=fbsend]').click(); }); await sleep(h, 1200);
    const txt = await h.page.evaluate(() => document.querySelector('[data-act=fbsend]').textContent);
    check('#332 practice: Feedback is not posted to the Google form and the button does not say Sent', !reqs.length && !/^Sent/.test(txt), { reqs, txt });
    check('#331 practice: the practice bar does not cover the Feedback text box', cov === false, cov); }
  await h.browser.close();
  for (const vp of [[390, 844], [320, 568], [1366, 800]]) {
    h = await pracOpen(vp);
    const i0 = await h.page.evaluate(() => +document.querySelector('.card[data-i]').dataset.i); await logSet(h, i0, 0, 10, 3, 20); await sleep(h, 900);
    const cov = [await covered(h, '#tSkip'), await covered(h, '#tPlus')], t1 = await h.page.evaluate(() => document.querySelectorAll('#pracbar li.ok').length);
    await h.page.evaluate(() => document.getElementById('tSkip').click()); await sleep(h, 300);
    const t2 = await h.page.evaluate(() => document.querySelectorAll('#pracbar li.ok').length);
    const side = vp[0] > 1000 ? await h.page.evaluate(() => { const s = document.getElementById('side'); return s ? document.getElementById('pracbar').getBoundingClientRect().left >= s.getBoundingClientRect().right - 1 : 'no side bar'; }) : true;
    check(`#330 ${vp.join('x')}: the rest timer's Done and +15 are not under the practice bar; step 2 ticks on Done, not by itself; no side bar covered`, !cov[0] && !cov[1] && t1 === 1 && t2 === 2 && side === true, { cov, t1, t2, side });
    await h.browser.close();
  }

  // #335: clearing the only set of a finished session clears its Finish mark
  h = await open({ now: '2026-12-14T18:00:00', hash: '#train' });
  { await h.ev('week=1; day="D3"; curEx=0; render()'); await sleep(h, 250);
    const i = await h.ev('rows.indexOf(dayRows(1,"D3")[0])');
    await logSet(h, i, 0, 9, 1, 55); await sleep(h, 200);
    await h.page.evaluate(() => document.querySelector('[data-a=oddyes]')?.click()); await sleep(h, 200);
    await h.page.evaluate(() => document.querySelector('[data-act=finish]')?.click()); await sleep(h, 2500);
    await h.page.evaluate(() => document.querySelector('#nutshell [data-act=nutclose]')?.click()); await sleep(h, 300);
    await h.page.evaluate(() => { const s = document.querySelector('[data-sdex] summary'); if (s && !s.parentElement.open) s.click(); }); await sleep(h, 200);
    await h.page.evaluate(() => document.querySelectorAll('[data-act=sdopen]')[0].click()); await sleep(h, 400);
    const click = () => h.page.evaluate(i => document.querySelector(`.card[data-i="${i}"] .set [data-a=save]`).click(), i);
    await click(); await sleep(h, 600); await click(); await sleep(h, 600);
    const mid = JSON.parse(await h.ev('JSON.stringify({ fin: sessFinished(1,"D3"), gl: ls.get("gl.fin",{}), bar: !!document.querySelector(".sdbackbar") })'));
    await h.ev('week=1; day="D3"; curEx=0; sdOpen.clear(); render()'); await sleep(h, 400);
    await logSet(h, i, 0, 8, 2, 55); await sleep(h, 300);
    await h.page.evaluate(() => document.querySelector('[data-a=oddyes]')?.click()); await sleep(h, 600);
    const end = JSON.parse(await h.ev('JSON.stringify({ fin: sessFinished(1,"D3") })'));
    check('#335 clearing the only set removes the Finish mark; the next set leaves the session open', !mid.fin && !mid.gl['1|D3'] && !mid.bar && !end.fin, { mid, end }); }
  await h.browser.close();

  // #277: the recap fact lines follow an edited set
  h = await open({ now: '2026-12-15T18:00:00', hash: '#train' });
  { await h.ev('week=1;day="D1";curEx=0;render()'); await sleep(h, 300);
    const i = +await h.ev('rows.indexOf(dayRows(1,"D1")[0])');
    await logSet(h, i, 0, 8, 2, 60); await sleep(h, 400); await h.ev('finishSess()'); await sleep(h, 1800);
    const t1 = await h.page.evaluate(() => document.querySelector('#nutshell').innerText);
    await h.page.evaluate(() => document.querySelector('[data-act=nutclose]').click());
    await h.page.evaluate(() => document.querySelector('[data-sdex] summary')?.click());
    await h.page.evaluate(() => document.querySelector('[data-act=sdopen]')?.click()); await sleep(h, 500);
    await logSet(h, i, 0, 12, 1, 70); await sleep(h, 500); await h.page.locator('.oddask button', { hasText: 'Change to 70' }).click(); await sleep(h, 500);
    await h.page.evaluate(() => document.querySelector('[data-act=sdback]').click()); await sleep(h, 500);
    await h.page.evaluate(() => document.querySelector('[data-act=sdrecap]').click()); await sleep(h, 1800);
    const t2 = await h.page.evaluate(() => document.querySelector('#nutshell').innerText);
    check('#277 after 60 kg × 8 is changed to 70 kg × 12 the recap facts no longer say 480 kg or 60 kg × 8', /480 kg|60 kg × 8/.test(t1) && !/480 kg|60 kg × 8/.test(t2), { t1: t1.slice(0, 300), t2: t2.slice(0, 300) }); }
  await h.browser.close();
})();
