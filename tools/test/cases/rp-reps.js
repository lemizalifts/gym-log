// Kyle 16 Dec 18:03: count the extra rest-pause reps; they show as a small badge on the last set's reps box.
const { open, check } = require('../lib.js');
(async () => { const h = await open({ now: '2026-12-14T09:00:00', hash: '#train' }); await h.page.waitForTimeout(300);
  const i = await h.ev(`(() => { const x = dayRows(week, day)[0]; x.name = x.name + ' [RP]'; curEx = 0; render(); return rows.indexOf(x); })()`); await h.page.waitForTimeout(300);
  const box = await h.page.evaluate(i => { const c = document.querySelector('.card[data-i="' + i + '"]'); return !!(c && c.querySelector('input[data-fnum="RP"]')); }, i);
  check('a lift with rest-pause has a rest-pause reps box (F6 = C)', box, box);
  const hint = await h.page.evaluate(i => (document.querySelector('.card[data-i="' + i + '"] .fdhint') || {}).textContent || '', i);
  check('one line says the box is only the reps after the pauses, with an example', /only the reps after the pauses/.test(hint) && /5 \+ 3 = 8/.test(hint), hint);
  let b = await h.page.evaluate(i => document.querySelectorAll('.card[data-i="' + i + '"] .rpb').length, i); check('no badge before a count is typed', b === 0, b);
  await h.page.evaluate(i => { const b = document.querySelector('.card[data-i="' + i + '"] input[data-fnum="RP"]'); b.value = '3'; b.dispatchEvent(new Event('change', { bubbles: true })); }, i); await h.page.waitForTimeout(400);
  const r = await h.page.evaluate(i => { const c = document.querySelector('.card[data-i="' + i + '"]'), sets = c.querySelectorAll('.set'), last = sets[sets.length - 1], bd = c.querySelector('.rpb');
    return { txt: bd && bd.textContent, inLast: !!(bd && last.contains(bd)), n: c.querySelectorAll('.rpb').length }; }, i);
  check('type 3: badge "3" on the last set reps box only', r.txt === '3' && r.inLast && r.n === 1, r);
  const fl = await h.ev(`rows[${i}].flag`); check('stored as RP3 in the flag column', /(^|\s)RP3(\s|$)/.test(fl), fl);
  const hw = await h.ev(`/RP/.test(HARDW(5))`); check('the hard-set formula does not read RP', hw === false, hw);
  const plain = await h.ev(`(() => { const x = dayRows(week, day)[1]; return rpBadge(Object.assign({}, x, { flag: 'RP4' })); })()`); check('no badge on a lift without the rest-pause modifier', plain === '', plain);
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close(); })();
