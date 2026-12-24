// Rulebook L2 and T16 (24 Dec, 1.298.0): a person whose settings say Just starting (settings.exp "start") keeps that level.
// L2: the plan builder on a phone with no saved builder answers starts at "Under 1 yr", not 3+ yrs; a saved answer still wins;
//     1 to 3 years, or no answer, starts at "1–3 yrs" since #567, the level that setup saves.
// T16: Conditioning gives Just starting 8 weeks of Foundations (it read a setting no code writes, so it gave 4);
//     60 and over and a BMI of 30 or more keep 8; 1 to 3 years and 3+ years keep 4.
const { open, check } = require('../lib.js');
const NOW = '2026-12-21T09:00:00';
const GRIND = { set: 1, days: 3, mins: 30, eq: ['db'], pull: '1-4', start: '2026-11-23' };   // week 5 on NOW
(async () => {
  // ---------- builder ----------
  const build = async (st, ls) => { const h = await open({ now: NOW, hash: '#plan/build', token: true, settings: Object.assign({ age: 30 }, st), ls: ls || {} }); await h.page.waitForTimeout(900);
    const r = await h.ev(`({ exp: pbDefaults().exp, on: (document.querySelector('[data-pb=exp] button.on') || {}).textContent || "" })`); r.errs = h.errs.slice(0, 1); await h.browser.close(); return r; };
  const s = await build({ exp: 'start' });
  check('L2 Just starting, no saved builder answers: the builder starts at Under 1 yr', s.exp === 'new' && s.on === 'Under 1 yr' && !s.errs.length, s);
  const lt = await build({ exp: 'lt1' });
  check('L2 Under a year, no saved builder answers: the builder starts at Under 1 yr', lt.exp === 'new', lt);
  const sv = await build({ exp: 'start' }, { 'gl.pb': { exp: 'int', days: 3, mins: 60, kit: 'full', pri: ['Chest', 'Back', 'Quads'], rk: 1 } });
  check('L2 a saved builder answer still wins over the setting', sv.exp === 'int', sv);
  for (const e of ['1to3', '3plus', '']) { const o = await build({ exp: e });
    check(`L2 a person who is not new (exp "${e}") starts at their own level`, o.exp === (e === '3plus' ? 'adv' : 'int'), o); }
  // ---------- Conditioning ----------
  const cond = async st => { const h = await open({ now: NOW, hash: '#train', token: true, settings: Object.assign({ styles: ['pump', 'grind'], trMode: 'grind', ttGrind: GRIND, age: 30, height: 175, weight: 70 }, st) });
    await h.page.waitForFunction(() => window.GN_TT && !/Loading…/.test(document.querySelector('#view')?.innerText || ''), null, { timeout: 8000 }).catch(() => {});
    const r = await h.ev(`({ ph: (($("view").innerText.match(/Foundations, week \\d+ of \\d+|Week 5[^\\n]*/) || [""])[0]), work: ttApi.baseSession(5, 0, {}).work })`); r.errs = h.errs.slice(0, 1); await h.browser.close(); return r; };
  const c = await cond({ exp: 'start' });
  check('T16 Just starting: 8 weeks of Foundations (week 5 is still Foundations)', c.ph === 'Foundations, week 5 of 8' && c.work === 30 && !c.errs.length, c);
  for (const e of ['1to3', '3plus']) { const o = await cond({ exp: e });
    check(`T16 ${e}: 4 weeks of Foundations as before`, !/Foundations/.test(o.ph) && o.work !== 30, o); }
  const old = await cond({ exp: '3plus', age: 64 });
  check('T16 aged 60 or more keeps 8 weeks', old.ph === 'Foundations, week 5 of 8', old);
  const big = await cond({ exp: '3plus', height: 170, weight: 95 });
  check('T16 a BMI of 30 or more keeps 8 weeks', big.ph === 'Foundations, week 5 of 8', big);
})();
