const { open, check } = require('../lib.js');
// The rest beep must not take the sound from another app's music (Kyle 26 Dec): no audio before a set is saved, "ambient" when it opens, none with sound off.
const save = (h, i) => h.page.evaluate(i => { const c = document.querySelector('.card[data-i="' + i + '"]'), set = c.querySelector('[data-k="0"]'), f = (e, t) => e.dispatchEvent(new Event(t, { bubbles: true }));
  const ld = c.querySelector('[data-a=load]'); ld.value = '100'; f(ld, 'input'); f(ld, 'change'); const r = set.querySelector('[data-a=reps]'); r.value = '8'; f(r, 'input'); set.querySelector('.rir button[data-v="2"]').click(); set.querySelector('[data-a=save]').click(); }, i);
(async () => { for (const sound of [true, false]) { const h = await open({ now: '2026-12-14T09:00:00', hash: '#train' });
  await h.page.evaluate(() => { window.__made = []; Object.defineProperty(navigator, 'audioSession', { configurable: true, value: { type: 'auto' } }); const A = window.AudioContext;
    window.AudioContext = function () { window.__made.push(navigator.audioSession.type); return window.__ac = new A(); }; });
  await h.ev(`settings.sound = ${sound}; curEx = 0; render()`); await h.page.waitForTimeout(200);
  await h.page.evaluate(() => document.querySelector('#deck .card').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))); await h.page.waitForTimeout(200);
  const made = () => h.page.evaluate(() => window.__made); let m = await made(); check(`sound ${sound}: a touch on a card opens no audio`, !m.length, m);
  await save(h, await h.ev('rows.indexOf(dayRows(week, day)[0])')); await h.page.waitForTimeout(400); m = await made();
  check('the set was saved: the rest timer runs', await h.page.evaluate(() => document.getElementById('timer').classList.contains('on')));
  check(sound ? 'a saved set opens the audio once, as "ambient"' : 'sound off: a saved set opens no audio', JSON.stringify(m) === (sound ? '["ambient"]' : '[]'), m);
  if (sound) { const st = () => h.page.evaluate(() => window.__ac.state); await h.page.clock.fastForward(1500); await h.page.waitForTimeout(300); check('the audio sleeps after it', await st() === 'suspended', await st());
    await h.ev('beep()'); await h.page.waitForTimeout(300); check('a beep wakes the audio', await st() === 'running', await st()); await h.page.clock.fastForward(1500); await h.page.waitForTimeout(300); check('and it sleeps again', await st() === 'suspended', await st()); }
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close(); } })();
