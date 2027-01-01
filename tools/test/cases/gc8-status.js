/* US46 (Kyle 24 Dec): on the phone the strip and the groups are the column This week under the muscle map; the PC keeps the window.
   GC8R1 = C (Kyle 18 Dec): Progress > Overview starts with one strip (week, hard sets done of planned, today, readiness,
   streak) and 6 muscle groups with one bar each; a tap opens a group's muscles. */
const { open, check, until } = require('../lib.js');
(async () => {
  const h = await open({ now: '2026-12-18T21:00:00' });
  await h.ev('pWeek = 1; location.hash = "#progress"; render()'); await until(h, 'document.querySelector(".ovc .stgrp")'); await h.page.waitForTimeout(400);
  check('Progress > Overview holds the status of the week', await h.ev('!!document.querySelector(".ovc .stgrp")'));
  const strip = await h.ev('document.querySelector(".ovsum").innerText + document.querySelector(".ovc > .sub").innerText');
  check('the column says the hard sets done of planned', /All muscles\s+0\/[\d.]+/i.test(strip), strip);
  check('the strip says today\'s session or rest day', /today/i.test(strip), strip);
  const n = await h.ev('document.querySelectorAll(".stg").length');
  check('one tile per muscle group (at most 6)', n >= 4 && n <= 6, n);
  // log 3 hard sets of the first exercise of week 1
  await h.ev('(x => { x.s.slice(0, 3).forEach(s => { s.reps = "8"; }); x.hard = "3"; })(rows.find(y => y.week === 1 && (D.lib || []).some(v => v[0] === y.plain)))');
  await h.ev('render()'); await h.page.waitForTimeout(200);
  check('logged hard sets count in the strip', !/All muscles\s+0\//.test(await h.ev('document.querySelector(".ovsum").innerText + document.querySelector(".ovc > .sub").innerText')), await h.ev('document.querySelector(".ovsum").innerText + document.querySelector(".ovc > .sub").innerText'));
  await h.ev('document.querySelector(".stg").click()'); await h.page.waitForTimeout(200);
  check('a tap opens that group\'s muscles', await h.ev('document.querySelectorAll(".stg.on .stmus div").length') >= 1);
  await h.ev('document.querySelector(".stg.on").click()'); await h.page.waitForTimeout(200);
  check('a second tap closes it', await h.ev('document.querySelectorAll(".stg.on").length') === 0);
  await h.ev('pWeek = 0; render()'); await h.page.waitForTimeout(200);
  check('no status window in the intro week', await h.ev('!document.querySelector(".stwin,.stgrp")'));
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})().catch(e => { console.error(e); process.exit(1); });
