// Kyle 16 Dec 17:57-17:58: two or more last-set finishers show one numbered order (rest-pause first, then partials).
const { open, check } = require('../lib.js');
(async () => { const h = await open({ now: '2026-12-14T09:00:00', hash: '#train' }); await h.page.waitForTimeout(300);
  const t = await h.ev(`finText(['LP', 'RP'])`), plain = t.replace(/<[^>]+>/g, '|');
  check('two finishers: one numbered list', (t.match(/<li>/g) || []).length === 3 && /in this order/.test(t), plain);
  check('rest-pause comes before partials', t.indexOf('Rest-pause:') > 0 && t.indexOf('Rest-pause:') < t.indexOf('Lengthened partials:'), plain);
  check('no step says "after failure"', !/after failure/i.test(t), plain);
  const four = await h.ev(`finText(['SH', 'LP', 'DS', 'RP', 'BFR'])`);
  check('order RP, DS, LP, SH; BFR stays its own line', ['Rest-pause:', 'Drop set:', 'Lengthened partials:', 'Stretch hold:'].map(w => four.indexOf(w)).every((v, i, a) => v > 0 && (!i || v > a[i - 1])) && /Every set:/.test(four), four.replace(/<[^>]+>/g, '|'));
  const single = await h.ev(`finText(['LP'])`); check('one finisher: the old single line', /Last set: after failure/.test(single) && !/<ol/.test(single), single);
  await h.ev(`(() => { const x = dayRows(week, day)[0]; x.name = x.name + ' [RP] [LP]'; curEx = 0; render(); })()`); await h.page.waitForTimeout(300);
  const card = await h.page.evaluate(() => (document.querySelector('.fin .finord') || {}).innerText || '');
  check('the Train card shows the numbered list', /Rest-pause/.test(card) && /partials/.test(card), card);
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close(); })();
