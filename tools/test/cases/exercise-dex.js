/* BS27 + BS71 (1.144.0): exercise dex with fill levels. */
const { open, check } = require('../lib.js');
const fill = (v, load, sets) => { while (v.length < 47) v.push(''); v[7] = load; sets.forEach(([r, q], k) => { v[8 + 2 * k] = r; v[9 + 2 * k] = q; v[29 + k] = load; }); };
const mut = D => { ['1', '2', '3', '4', '5'].forEach(w => D.log.filter(r => r[0] === w && r[1] === 'D1').forEach(r => fill(r, String(40 + +w * 2), [['10', '1']]))); D.log.filter(r => r[0] === '1' && r[1] === 'D2').forEach(r => fill(r, '30', [['12', '2']])); };
(async () => {
  const h = await open({ now: '2027-01-30T09:00:00', hash: '#progress/strength', mut });
  const d = JSON.parse(await h.ev('JSON.stringify(dexData().map(e => [e.name, e.n, e.lv, !!e.cat]))'));
  const five = d.filter(e => e[1] === 5), one = d.filter(e => e[1] === 1);
  check('a lift with 5 sessions is Practised (level 2)', five.length && five.every(e => e[2] === 2), five.slice(0, 2));
  check('a lift with 1 session is Found (level 1)', one.length && one.every(e => e[2] === 1), one.slice(0, 2));
  await h.ev('render()'); await h.page.waitForTimeout(300);
  const t = await h.page.evaluate(() => { const c = document.querySelector('#dexc'); c.querySelector('details').open = true; return c.innerText; });
  check('card counts found of 1,050', /found/i.test(t) && /1,050/.test(t), t.slice(0, 120));
  check('Practised entries show a best set; Found ones show muscles', /Best set: .+ × 10/.test(t) && /more sessions? to/i.test(t), t.slice(0, 400));
  check('unfound entries are counted, not named', /still to find/.test(t) && !/Barbell bench press/.test(t) || d.some(e => e[0] === 'Barbell bench press'));
  await h.page.evaluate(() => { const i = document.querySelector('[data-dexq]'); i.value = 'zzzz'; i.dispatchEvent(new Event('input', { bubbles: true })); });
  check('search hides entries that do not match', await h.page.evaluate(() => [...document.querySelectorAll('#dexc .dexe')].every(e => e.hidden)));
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})();
