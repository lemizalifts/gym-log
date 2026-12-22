/* Rewards and Gamification book (22 Dec 2026), Part 7, Kyle MR50 Yes: five reward fixes.
   1 Night owl: no new earners (Recovery 10.4); people who earned it before 23 Dec 2026 keep it, also on a new phone; never under 18.
   2 Hard-set badges count hard sets up to the planned sets (RG2); hidden in calm mode.
   3 Bench, Squat and Deadlift x body weight badges hidden in calm mode (they can be earned by losing weight).
   4 Scale Scout asks for 4 weigh-ins a week, not 7 (Attendance 4.4, Fuel 25.15); old saved picks use the new target.
   5 Volume Vault is offered only when the plan already holds 12+ sets a week for every priority muscle. */
const { open, check } = require('../lib.js');
const fams = h => h.ev('JSON.stringify([...new Set(badges().map(b => b[0]))])').then(JSON.parse);
const late = D => { for (let k = 0; k < 3; k++) { const r = D.daily[k] = D.daily[k] || []; while (r.length < 80) r.push(''); r[66] = '23:10'; } };   // BO = last set time
(async () => {
  // 1 Night owl
  let h = await open({ hash: '#progress', mut: late }); await h.page.waitForTimeout(700);
  const owlAt = iso => h.ev(`(() => { const s0 = start; ls.set("gl.badgesSeen", []); start = new Date("${iso}T00:00"); const r = badges().some(b => b[1] === "Night owl"); start = s0; return r; })()`);
  check('a late session from 23 Dec 2026 on no longer earns Night owl, and it is not offered', !(await owlAt('2027-01-04')));
  check('a new phone still shows a Night owl earned before 23 Dec 2026 (from the sheet)', await owlAt('2026-11-02'));
  await h.browser.close();
  h = await open({ hash: '#progress', mut: late, ls: { 'gl.badgesSeen': ['Night owl', 'First session'], 'gl.badgeVer': 7 } }); await h.page.waitForTimeout(700);
  const owl = JSON.parse(await h.ev('JSON.stringify(badges().find(b => b[1] === "Night owl") || null)'));
  check('an adult who holds Night owl keeps it, earned', owl && owl[2] === true && /no longer gives badges for late sessions/.test(owl[5]), owl);
  check('the kept list still holds it', JSON.parse(await h.ev('JSON.stringify(ls.get("gl.badgesSeen", []))')).includes('Night owl'));
  await h.browser.close();
  h = await open({ hash: '#progress', mut: late, ls: { 'gl.badgesSeen': ['Night owl'], 'gl.badgeVer': 7 }, settings: { dob: '2011-03-01', ageOk: { band: 'teen', guardian: true, at: '2026-12-18' } } }); await h.page.waitForTimeout(700);
  check('under 18: Night owl never shows, even if held', !(await h.ev('badges().some(b => b[1] === "Night owl")')));
  await h.browser.close();

  // 2 + 3 hard sets capped at plan; calm mode hides volume and x body weight families
  h = await open({ hash: '#progress', settings: { calm: false } }); await h.page.waitForTimeout(700);
  const cap = JSON.parse(await h.ev(`(() => { rows.forEach(x => { x.hard = 0; }); const r = rows[0]; r.sets = 3; r.hard = 40;
    const b = badges().find(b => b[1] === "50 hard sets"); return JSON.stringify(b && b[5]); })()`));
  check('hard sets above the plan do not count (40 hard sets logged on a 3-set row count as 3)', /Hard sets: 3 of 50/.test(cap), cap);
  let f = await fams(h);
  check('adults outside calm mode see Hard sets and the x body weight families', f.includes('Hard sets') && f.some(x => /^Bench × body ?weight$/.test(x)), f);
  await h.browser.close();
  h = await open({ hash: '#progress', settings: { calm: true } }); await h.page.waitForTimeout(700);
  f = await fams(h);
  check('calm mode: no Hard sets, Bench, Squat or Deadlift x body weight badges', !f.includes('Hard sets') && !f.some(x => /× body ?weight/.test(x)), f);
  check('calm mode: session, best and strength badges stay', ['Sessions', 'New bests', 'Strength'].every(x => f.includes(x)), f);
  check('no errors (badges)', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();

  // 4 Scale Scout: 4 weigh-ins a week
  h = await open({ now: '2027-01-10T10:00:00', hash: '#progress/review', token: true, settings: { calm: false, goals: ['muscle'] } }); await h.page.waitForTimeout(700);
  const ss = JSON.parse(await h.ev(`(() => { const i0 = riI0(1), I = colIdx("I");
    const now = n => { for (let k = 0; k < 7; k++) { const r = D.daily[i0 + k] = D.daily[i0 + k] || []; while (r.length <= I) r.push(""); r[I] = k < n ? "80" : ""; } return rvMissionNow("Weigh in every morning", 1); };
    return JSON.stringify({ line: rvMission("Weigh in every morning")[1], three: now(3), now: now(4) }); })()`));
  check('Scale Scout asks for 4 mornings or more', /4 mornings or more this week\./.test(ss.line), ss);
  check('4 weigh-ins in a week = mission done (the saved name is the old text)', /4 of 7 days\. Mission done\./.test(ss.now), ss.now);
  check('3 weigh-ins in a week = not done', /3 of 7 days\./.test(ss.three) && !/Mission done/.test(ss.three), ss.three);
  const t = await h.page.evaluate(() => [...document.querySelectorAll('[data-ri="10"] .rimsn button')].map(b => b.dataset.v));
  check('Scale Scout is one tile in the review', t.filter(v => /^Weigh in/.test(v)).length === 1, t);
  const tap = () => h.page.evaluate(() => [...document.querySelectorAll('[data-ri="10"] .rimsn button')].find(b => /Scale Scout/.test(b.textContent)).click()).then(() => h.page.waitForTimeout(300));
  const lit = () => h.page.evaluate(() => [...document.querySelectorAll('[data-ri="10"] .rimsn button.on b')].map(b => b.textContent));
  const wk = await h.page.evaluate(() => document.querySelector('[data-ri="10"] .rimsn button').dataset.rifoc);
  await h.ev(`settings.rvFocus = { ${wk}: "Weigh in every morning" }; render(); 1`); await h.page.waitForTimeout(400);
  const l1 = await lit(); await tap(); const l2 = await lit(), v2 = await h.ev(`(settings.rvFocus || {})[${wk}] || null`);
  check('a pick saved before the change is lit, and one tap clears it', l1.join() === 'Scale Scout' && !l2.length && v2 === null, { l1, l2, v2 });

  // 5 Volume Vault only when the plan holds it
  const tiles = await h.page.evaluate(() => [...document.querySelectorAll('[data-ri="10"] .rimsn button b')].map(b => b.textContent));
  const want = await h.ev('rvVolOk(5)');
  check('the review shows the Volume Vault tile only when the plan allows it', tiles.includes('Volume Vault') === want, { tiles, want });
  const vv = JSON.parse(await h.ev(`(() => { const w = 6, out = {};
    settings.priority = []; out.none = rvVolOk(w);
    settings.priority = ["Chest"]; rows.filter(x => x.week === w).forEach(x => { x._s = x.sets; x.sets = 0; }); out.zero = rvVolOk(w);
    rows.filter(x => x.week === w).forEach(x => { x.sets = 20; }); out.big = rvVolOk(w);
    settings.priority = ["Chest", "Back", "Quads", "Calves", "Abs", "Biceps"]; out.top3 = rvVolOk(w);   // only the top 3 of a full ranking count
    rows.filter(x => x.week === w).forEach(x => { x.sets = x._s; delete x._s; }); return JSON.stringify(out); })()`));
  check('Volume Vault reads the top 3 of a full ranking, not low-volume muscles further down', vv.top3 === true, vv);
  check('Volume Vault: not offered with no priority muscle, or when the plan holds under 12 sets', vv.none === false && vv.zero === false, vv);
  check('Volume Vault: offered when the plan holds 12+ sets for every priority muscle', vv.big === true, vv);
  check('no errors (missions)', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})();
