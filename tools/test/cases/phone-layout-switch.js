// D0 option A (Kyle 16 Dec 21:36): on a PC, Me > Look and feel > "Layout on this computer" can keep the phone layout. Kept on this
// computer only (gl.phonelay), never in the sheet. The row does not show on a phone.
const { open, check } = require('../lib.js');
(async () => { let h = await open({ now: '2027-01-10T10:00:00', hash: '#me/look', token: true });
  await h.page.setViewportSize({ width: 1440, height: 900 }); await h.page.waitForTimeout(700);
  const st = () => h.page.evaluate(() => ({ dsk: document.documentElement.classList.contains('dsk'), side: !!document.getElementById('side'),
    on: [...document.querySelectorAll('[data-act=phonelay]')].filter(b => b.classList.contains('on')).map(b => b.textContent).join(), n: document.querySelectorAll('[data-act=phonelay]').length }));
  let s = await st();
  check('PC: website layout on, row shows with Website picked', s.dsk && s.side && s.n === 2 && s.on === 'Website', s);
  await h.page.click('[data-act=phonelay][data-v="1"]'); await h.page.waitForTimeout(500); s = await st();
  check('Phone picked: website layout off, side bar gone', !s.dsk && !s.side && s.on === 'Phone', s);
  const kept = await h.page.evaluate(() => [localStorage.getItem('gl.phonelay'), JSON.stringify(JSON.parse(localStorage.getItem('gl.settings') || '{}').phonelay)]);
  check('kept on this computer only (not a setting that goes to the sheet)', kept[0] === 'true' && kept[1] === undefined, kept);
  await h.page.reload(); await h.page.waitForTimeout(900); s = await st();
  check('after a reload the phone layout stays', !s.dsk, s);
  await h.page.click('[data-act=phonelay][data-v="0"]'); await h.page.waitForTimeout(500); s = await st();
  check('Website picked again: layout back', s.dsk && s.side && s.on === 'Website', s);
  await h.page.setViewportSize({ width: 390, height: 844 }); await h.page.waitForTimeout(600); s = await st();
  check('phone: no layout row', !s.dsk && s.n === 0, s);
  check('no errors', !h.errs.length, h.errs.slice(0, 3));
  await h.browser.close(); })();
