/* App split: the share pictures, the photo sticker and the two Strength score sheets live in tap-sheets.js, which loads on
   first use. Each button opens the same sheet as before; without the file it says so, and the next tap tries again. */
const { open, check, until } = require('../lib.js');
const on = id => `document.querySelector("#${id}.on") !== null`;
const mut = D => D.log.forEach(r => { const w = +r[0]; if (w < 1 || w > 3) return; while (r.length < 47) r.push(''); const load = String([0, 60, 65, 62.5][w]); r[7] = load; [10, 9, 8].forEach((n, k) => { r[8 + 2 * k] = String(n); r[9 + 2 * k] = '1'; r[29 + k] = load; }); }), old = { now: '2027-01-06T09:00:00', mut };
const tap = (h, sel) => h.page.evaluate(s => { let b = document.querySelector(s), own = !b; if (own) { b = document.createElement('button'); b.dataset.act = s.match(/data-act=(\w+)/)[1]; document.body.append(b); } b.click(); if (own) b.remove(); }, sel);
// [button, the page it is on, the sheet it opens]
const ENTRY = [['[data-act=shareSession]', 'train', 'sharecard'], ['[data-act=sticker]', 'train', 'sticker'], ['[data-act=shareStrength]', 'progress', 'sharecard'],
  ['[data-act=compare]', 'progress', 'compare'], ['[data-act=shareCompare]', 'progress', 'sharecard'], ['.sglist [data-sg]', 'progress', 'muscle']];
(async () => {
  let h = await open({ ...old, hash: '#today' });
  for (const r of ['train', 'plan/week', 'progress']) { await h.page.evaluate(x => { location.hash = '#' + x; }, r); await h.page.waitForTimeout(400); }
  check('the file does not load before a button needs it', await h.ev('tsApi === null'));
  await until(h, 'document.querySelector("[data-act=shareStrength]")');
  await h.page.evaluate(() => document.querySelector('[data-act=shareStrength]').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })));
  check('a press on the button starts the load before the tap', await until(h, 'tsApi') && !await h.ev(on('sharecard')));
  check('no page error', !h.errs.length, h.errs.slice(0, 2)); await h.browser.close();

  for (const [sel, page, sheet] of ENTRY) {
    let cut = true, said = ''; h = await open({ ...old, hash: '#' + page, route: p => p.route(/\/tap-sheets\.js/, x => cut ? x.abort() : x.fallback()) });
    h.page.on('dialog', d => { said = d.message(); d.accept(); });
    if (page !== 'train') await until(h, `document.querySelector("#view .sglist")`);
    await tap(h, sel); await h.page.waitForTimeout(600); check(`${sel}: file missing shows a message and no sheet`, /did not load/.test(said) && !await h.ev(on(sheet)), said);
    cut = false; await tap(h, sel); check(`${sel}: the next tap opens the sheet`, await until(h, on(sheet)));
    check(`${sel}: no page error, nothing written`, !h.errs.length && !h.writes.length, h.errs.slice(0, 2)); await h.browser.close();
  }

  let free; const hold = new Promise(f => { free = f; });
  h = await open({ ...old, hash: '#progress', route: p => p.route(/\/tap-sheets\.js/, async x => { await hold; x.fallback(); }) });
  await until(h, 'document.querySelector("#view [data-act=compare]")'); await tap(h, '[data-act=compare]');
  await h.page.evaluate(() => { location.hash = '#today'; }); await h.page.waitForTimeout(300); free(); await until(h, 'tsApi'); await h.page.waitForTimeout(500);
  check('left the page while the file loads: no sheet opens over the next page', !await h.ev(on('compare'))); await h.browser.close();
})().catch(e => { console.error(e); process.exit(1); });
