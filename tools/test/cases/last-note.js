const { open, check } = require('../lib.js');
const mut = note => D => { const v = D.log.find(r => r[0] === '1' && r[26] === 'Leg press (feet low)'); while (v.length < 27) v.splice(v.length - 0, 0, ''); v[7] = '100'; [8, 10, 12].forEach(k => { v[k] = '15'; v[k + 1] = '0'; }); v[19] = note; for (let k = 29; k < 32; k++) v[k] = '100'; };
const card = async h => { await h.ev('curEx = 1; render()'); await h.page.waitForTimeout(300); return h.page.evaluate(() => [...document.querySelectorAll('.vlast')].map(e => e.innerText.replace(/\s+/g, ' '))); };
(async () => {
  let h = await open({ now: '2026-12-21T09:00:00', hash: '#train', mut: mut('Seat on 4 · Voice: felt strong') });
  let v = await card(h); check('note shows, voice kept apart', v.some(t => /YOUR NOTE FROM LAST TIME Seat on 4$/i.test(t)) && v.some(t => /said last time felt strong/i.test(t)) && !v.some(t => /^Coach/i.test(t)), v);
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
  h = await open({ now: '2026-12-21T09:00:00', hash: '#train', mut: mut("don't go heavier, knee") });
  v = await card(h); const co = await h.ev('(() => { const x = dayRows(week, day)[1], c = coach(x); return [x.plain, c.load, c.why]; })()');
  check('coach wants more than 100', co[1] > 100, co); check('push-back shows', v.some(t => /^Coach Your note says hold.*ready for/i.test(t)), v);
  await h.ev('curEx = 1; render()'); await h.page.waitForTimeout(200); await h.browser.close();
  h = await open({ now: '2026-12-21T09:00:00', hash: '#train', mut: mut('') }); v = await card(h); check('no note, no line', !v.length, v); await h.browser.close();
  h = await open({ now: '2026-12-21T09:00:00', hash: '#train', mut: mut('swap: Hack squat') }); v = await card(h); check('swap note not shown', !v.length, v); await h.browser.close();
})();
