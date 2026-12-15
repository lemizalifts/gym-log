/* 1.79.0 (+1.81.0 fold): session-done screen on Train, strength set (STR) in place of RIR, competition looks. */
const { open, check } = require('../lib.js');
const fill = (v, plain, load, sets) => { while (v.length < 47) v.push(''); if (plain) v[26] = plain; v[7] = load; sets.forEach(([r, q], k) => { v[8 + 2 * k] = r; v[9 + 2 * k] = q; v[29 + k] = load; }); };
const mut = D => { D.log.filter(r => r[0] === '1' && r[1] === 'D1').forEach(r => fill(r, '', '50', Array.from({ length: +r[3] || 3 }, () => ['10', '1']))); };
(async () => {
  let h = await open({ now: '2026-12-14T20:00:00', hash: '#train', mut });
  await h.ev('week = 1; day = "D1"; render()'); await h.page.waitForTimeout(300);
  check('finished session shows the done screen', await h.page.evaluate(() => !!document.querySelector('.sdone') && !document.getElementById('deck')));
  check('no exercise bar, no "in the books" card', await h.page.evaluate(() => !document.getElementById('exstrip') && !/in the books/.test(document.querySelector('#view').innerText)));
  check('exercise list starts folded', await h.page.evaluate(() => !document.querySelector('[data-sdex]').open));
  await h.page.evaluate(() => document.querySelector('[data-sdex] summary').click()); await h.page.waitForTimeout(200);
  await h.page.evaluate(() => document.querySelectorAll('[data-act=sdopen]')[1].click()); await h.page.waitForTimeout(300);
  check('an exercise opens its card', await h.ev('!!document.getElementById("deck") && curEx === 1'));
  check('no errors (done)', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();

  h = await open({ now: '2026-12-15T17:00:00', hash: '#train' });
  await h.ev('week = 1; day = "D1"; curEx = 0; render()'); await h.page.waitForTimeout(300);
  const i = await h.ev('rows.indexOf(dayRows(1, "D1")[0])');
  await h.page.evaluate(i => { const c = document.querySelector(`.card[data-i="${i}"]`), s = c.querySelector('.set'), ld = c.querySelector('[data-a=load]'); ld.value = '150'; ld.dispatchEvent(new Event('change', { bubbles: true })); const r = s.querySelector('[data-a=reps]'); r.value = '2'; r.dispatchEvent(new Event('input', { bubbles: true })); s.querySelector('[data-v=S]').click(); s.querySelector('[data-a=save]').click(); }, i);
  await h.page.waitForTimeout(400); await h.page.evaluate(() => document.querySelector('[data-a=oddyes]')?.click()); await h.page.waitForTimeout(400);
  const z = JSON.parse(await h.ev(`JSON.stringify(rows[${i}].s[0])`));
  check('STR set saves with no RIR', z.v === 'str' && z.rir === '' && z.reps === '2', z);
  check('no mid-session bump from a strength set', await h.ev(`rows[${i}]._bump == null`));
  check('no errors (str)', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();

  for (const look of ['a', 'b', 'c']) { h = await open({ now: '2026-12-17T19:00:00', hash: '#progress/strength', settings: { compLook: look }, mut: D => { const r = D.log.find(r => r[0] === '1' && r[1] === 'D3'); fill(r, 'Deadlift', '200', [['3', '1']]); } });
    await h.page.waitForTimeout(400); check('competition look ' + look + ' renders', await h.page.evaluate(l => !!document.querySelector('.cp' + l), look)); check('no errors (' + look + ')', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close(); }
})();
