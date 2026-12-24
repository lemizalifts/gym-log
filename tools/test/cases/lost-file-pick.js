/* The page redraws (a slow first sheet read) while the phone's file window is open: the picked file still arrives. */
const { open, check, until } = require('../lib.js');
const csv = { name: 'log.csv', mimeType: 'text/csv', buffer: Buffer.from('Date,Exercise,Weight,Reps\n2026-12-01,Bench Press,80,8\n') };
const run = async (hash, sel, name, opt = {}) => {
  const h = await open(Object.assign({ hash, now: '2026-12-14T09:00:00', token: true, sheet: true }, opt));
  h.page.on('dialog', d => d.accept()); await until(h, 'D && D.at'); await h.page.waitForSelector(sel, { state: 'attached' }); await h.page.waitForTimeout(800);
  await h.page.evaluate(() => { window.got = []; document.addEventListener('change', e => { if (e.target.type === 'file') window.got.push([e.target.files.length, !!e.target.closest('label')]); }, true); });
  for (const redraw of [false, true]) {
    await h.page.evaluate(() => { window.got = []; });
    const box = s => Promise.all([h.page.waitForEvent('filechooser'), h.page.evaluate(s => document.querySelector(s).click(), s)]).then(r => r[0]);
    if (redraw) { await h.page.evaluate(() => { const i = document.createElement('input'); i.type = 'file'; i.id = 'other'; document.body.append(i); }); await box(sel); await box('#other'); }   // open, cancel, open another box, cancel, open the first again
    const fc = await box(sel);
    if (redraw) { await h.page.evaluate(s => { window.old = document.querySelector(s); }, sel); await h.ev('(render(), 0)'); await h.page.waitForTimeout(300);
      check(`${name}: the redraw took the file box away`, await h.page.evaluate(() => !window.old.isConnected)); }
    await fc.setFiles(csv); await h.page.waitForTimeout(1200);
    const got = await h.page.evaluate(() => window.got); check(`${name}: the pick arrives one time${redraw ? ' after a redraw' : ''}`, JSON.stringify(got) === '[[1,true]]', got);
    check(`${name}: no file box stays behind`, await h.page.evaluate(s => document.querySelectorAll(s).length, sel) <= 1);
  }
  if (sel === '#histFile') { await until(h, '/1 sets? over|already/.test(histMsg)'); check(`${name}: the page says what it imported`, /over|already/.test(await h.ev('histMsg')), await h.ev('histMsg')); }
  await h.browser.close();
};
Promise.all([run('#me/import', '#histFile', 'old workouts'), run('#me/wear', '#whoopFile', 'wearable file', { settings: { source: 'Garmin' } })])
  .catch(e => { check('the run ends', false, String(e)); process.exit(1); });
