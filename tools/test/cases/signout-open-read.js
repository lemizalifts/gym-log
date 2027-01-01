/* Sign out while the read of the sheet is still open (a slow signal): the answer, or its failure, came after the sign-out
   and drew an empty page over the sign-in button, and the good answer put the sheet copy back on the phone. */
const { open, check } = require('../lib.js'), wait = ms => new Promise(r => setTimeout(r, ms));
const run = async end => {
  const held = [];
  const h = await open({ now: '2026-12-14T09:00:00', token: true, sheet: true, hash: '#me', ls: { 'gl.email': 'a@b.c' }, route: (p, ctx) => ctx.route(/sheets\.googleapis\.com.*batchGet.*Tape/, async r => { await new Promise(go => held.push(go)); return end === 'lost' ? r.abort() : r.fallback(); }) });
  h.page.on('dialog', d => d.accept());
  for (let k = 0; k < 200 && !held.length; k++) await wait(50);
  check(`${end}: the read is open`, held.length === 1);
  await h.page.evaluate(() => document.querySelector('[data-act=signout]').click());
  held.forEach(go => go()); await wait(2500);
  const s = await h.page.evaluate(() => ({ button: !!document.querySelector('#view [data-act=signin]'), banner: document.querySelector('#banner').innerText, copy: !!localStorage['gl.cache'] }));
  check(`${end}: the sign-in button stays and nothing covers it`, s.button && !s.banner, s);
  check(`${end}: the sheet copy does not come back on the phone`, !s.copy);
  check(`${end}: no page error`, !h.errs.length, h.errs.slice(0, 2)); await h.browser.close();
};
// the same from coach view, on the way in and on the way back; and a late answer of a small read (gyms, cardio)
const later = async (name, tab, go) => {
  const held = []; let hold = tab !== 'Tape';
  const h = await open({ now: '2026-12-14T09:00:00', token: true, sheet: true, hash: '#me', ls: { 'gl.email': 'a@b.c' }, route: (p, ctx) => ctx.route(u => /sheets\.googleapis/.test(u.host) && u.href.includes('batchGet') && u.href.includes(tab), async r => { if (hold) await new Promise(x => held.push(x));
    return tab === 'Gyms' ? r.fulfill({ status: 200, contentType: 'application/json', body: '{"valueRanges":[{"values":[["g9","Hotel gym","","","","","2026-12-13T09:00:00.000Z"]]}]}' }) : r.fallback(); }) });
  h.page.on('dialog', d => d.accept()); await wait(2500); if (go) await go(h, () => { hold = true; });
  for (let k = 0; k < 200 && !held.length; k++) await wait(50);
  await h.page.evaluate(() => document.querySelector('[data-act=signout]').click()); hold = false; held.forEach(x => x()); await wait(2000);
  const s = await h.page.evaluate(() => ({ button: !!document.querySelector('#view [data-act=signin]'), copy: (localStorage['gl.cache'] || 'null') !== 'null' }));
  check(`${name}: the sign-in button stays and no sheet copy comes back`, held.length > 0 && s.button && !s.copy, [held.length, s]);
  check(`${name}: no page error`, !h.errs.length, h.errs.slice(0, 2)); await h.browser.close();
};
const VIEW = `ls.set('gl.cview', { id: 'lifter', name: 'L', who: 'Alex', at: 1 })`;
Promise.all([run('lost'), run('late')]).then(() => Promise.all([
  later('coach view opens', 'Tape', async (h, hold) => { hold(); await h.ev(`(${VIEW}, cvReload(), 0)`); }),
  later('coach view closes', 'Tape', async (h, hold) => { await h.ev(`(${VIEW}, cvReload().then(() => 1))`); await h.ev(`(location.hash = '#me', 0)`); await wait(500); hold(); await h.ev(`(cvExit(), location.hash = '#me', 0)`); await wait(500); }   // Today shows at once, Sign out is on Me
  ),
])).then(() => Promise.all([later('gyms', 'Gyms'), later('cardio', 'Cardio!A2')])).then(() => Promise.all([(async () => {
  const h = await open({ now: '2026-12-14T09:00:00', token: true, sheet: true, hash: '#train', ls: { 'gl.email': 'a@b.c' } }); h.page.on('dialog', d => d.accept()); await wait(2500);
  await h.ev('startPractice()'); await h.ev(`(location.hash = '#me', 0)`); await wait(600); await h.ev(`(settings.gyms = [{ id: 'g1', name: 'Practice gym' }], gymTab = true, saveSettings(), gymSyncSoon(), 0)`); await h.page.evaluate(() => document.querySelector('[data-act=signout]').click()); await wait(600);
  check('sign out during practice: nothing of the practice reaches the phone or the queue', await (async () => { await wait(2500); return h.page.evaluate(() => !/Practice gym/.test(JSON.stringify({ ...localStorage }))); })());
  check('sign out during practice: no sheet copy stays on the phone', !await h.page.evaluate(() => localStorage['gl.cache']) && await h.page.evaluate(() => !!document.querySelector('#view [data-act=signin]'))); await h.browser.close();
})(), (async () => {   // another window signed out while this one, with no copy yet, was reading
  const held = [], h = await open({ now: '2026-12-14T09:00:00', token: true, sheet: true, ls: { 'gl.cache': null, 'gl.email': 'a@b.c' }, route: (p, ctx) => ctx.route(/sheets\.googleapis\.com.*batchGet.*Tape/, async r => { await new Promise(x => held.push(x)); return r.fallback(); }) });
  for (let k = 0; k < 200 && !held.length; k++) await wait(50);
  await h.page.evaluate(() => ['gl.auth', 'gl.signedIn', 'gl.email', 'gl.cache'].forEach(k => localStorage.removeItem(k))); held.forEach(x => x()); await wait(1500);
  check('signed out in another window: this one shows the sign-in button', await h.page.evaluate(() => !!document.querySelector('#view [data-act=signin]'))); await h.browser.close();
})()])).catch(e => { check('the run ends', false, String(e)); process.exit(1); });
