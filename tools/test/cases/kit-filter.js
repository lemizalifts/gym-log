const { open, check } = require('../lib.js');
(async () => { const h = await open({ now: '2026-12-14T09:00:00', hash: '#train' });
  const fn = "openPicker"; await h.ev(fn + '("add")'); await h.page.waitForTimeout(300);
  const names = () => h.page.evaluate(() => [...document.querySelectorAll('#plist [data-pick]')].map(b => b.dataset.pick));
  const tap = sel => h.page.evaluate(s => document.querySelector(s).click(), sel);
  const all = await names(); check('all kit: full list', all.length > 200, all.length);
  const out = {}; for (const k of ['machine', 'cable', 'free', 'bw']) { await tap(`#picker [data-pk="${k}"]`); out[k] = await names(); }
  check('each kit gives a smaller, non-empty list', Object.values(out).every(l => l.length > 5 && l.length < all.length), Object.fromEntries(Object.entries(out).map(([k, l]) => [k, l.length])));
  check('cable list holds cable lifts', out.cable.includes('Seated cable fly') && !out.cable.includes('Pendulum squat'), out.cable.slice(0, 4));
  check('machine list holds Pendulum squat, not Push-up', out.machine.includes('Pendulum squat') && !out.machine.includes('Push-up'));
  check('bodyweight list holds Push-up', out.bw.includes('Push-up'), out.bw.slice(0, 5)); check('free weights holds DB bench press', out.free.includes('DB bench press'));
  await tap('#picker [data-pk="cable"]'); await tap('#picker [data-pg="Chest"]'); const cc = await names(); check('kit + muscle together', cc.length > 0 && cc.length < out.cable.length && cc.includes('Seated cable fly'), cc.slice(0, 5));
  
  await tap('#picker [data-pk=""]'); await tap('#picker [data-pg=""]'); check('Any kit restores', (await names()).length === all.length);
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close(); })();
