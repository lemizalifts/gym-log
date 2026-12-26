/* #698: the PC status strip on Progress > Overview adds sets x muscle credit, so it must not call that number hard sets
   (it said "Week 1 · 214.5 of 222 hard sets" while the week said 123). It uses the phone's name, All muscles. The nutshell,
   the Week report and Review show one hard-set number for a week: a week that is done, one half done, and a row with
   more sets than planned. */
const { open, check } = require('../lib.js');
// the sheet: week 1 all done with one row a set over its plan; week 2 half done (every other row)
const mut = D => { let i = 0, extra = false; for (const r of D.log) { const w = +r[0]; if ((w !== 1 && w !== 2) || !+r[3]) continue; while (r.length < 47) r.push('');
  const n = w === 2 && i++ % 2 ? 0 : w === 1 && !extra && +r[3] < 5 ? (extra = true, +r[3] + 1) : +r[3]; r[7] = n ? '40' : '';
  for (let k = 0; k < 5; k++) { r[8 + 2 * k] = k < n ? '8' : ''; r[9 + 2 * k] = k < n ? '2' : ''; r[29 + k] = k < n ? '40' : ''; } r[22] = n ? String(n) : ''; } };
(async () => {
  const h = await open({ now: '2027-01-06T19:00:00', hash: '#progress', token: true, vp: [1920, 1080], mut }), P = h.page;
  await P.waitForTimeout(1200);
  check('the test data has a row with more sets than planned', await h.ev('rows.some(x => x.week === 1 && loggedSets(x) > x.sets && +x.hard > x.sets)'));
  const want = w => h.ev(`String(Math.round(rows.filter(x => x.week === ${w}).reduce((a, x) => a + (num(x.hard) || 0), 0)))`);
  const go = async (w, hash) => { await h.ev(`(pWeek = ${w}, location.hash = "${hash}", render(), 1)`); await P.waitForTimeout(500); };
  const kv = (sel, k, v) => P.evaluate(([sel, k, v]) => Object.fromEntries([...document.querySelectorAll(sel)].map(d => [(d.querySelector(k) || {}).textContent, (d.querySelector(v) || {}).textContent])), [sel, k, v]);
  const phone = {};
  for (const w of [1, 2]) {
    const n = await want(w);
    await P.setViewportSize({ width: 1920, height: 1080 }); await go(w, '#progress');
    const strip = await P.evaluate(() => (document.querySelector('.ststrip b') || {}).textContent || '');
    check(`week ${w} PC: the strip does not call the muscle total hard sets`, !!strip && !/hard sets/i.test(strip) && /All muscles \d[\d.,]*\/\d/.test(strip), strip);
    await P.waitForTimeout(1500);   // the numbers count up to their value after a week change
    const nut = (await kv('#view .kpi', '.l', '.v'))['Hard sets'];
    await go(w, '#progress/review');
    const rep = (await kv('#view [data-ri="1"] .rikpi > div', 'span', 'b'))['Hard sets'];
    await P.setViewportSize({ width: 390, height: 844 }); await go(w, '#progress');
    const ov = await kv('#view .ovsum div', 'span', 'b');
    await go(w, '#progress/review');
    const rv = await P.evaluate(() => (/^(\d+) hard sets?$/.exec((document.querySelector('.retwo p') || {}).textContent || '') || [])[1]);
    check(`week ${w}: nutshell, Week report, phone This week and Review show the same hard sets`, n !== '0' && [nut, rep, ov['Hard sets'], rv].every(v => v === n), { n, nut, rep, phone: ov['Hard sets'], rv });
    check(`week ${w}: the phone's All muscles is the PC strip's number`, !!ov['All muscles'] && strip.endsWith(ov['All muscles']), [strip, ov['All muscles']]);
    phone[w] = ov['All muscles'];
  }
  check('the two weeks differ (one done, one half done)', phone[1] !== phone[2], phone);
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})().catch(e => { console.error(e); process.exit(1); });
