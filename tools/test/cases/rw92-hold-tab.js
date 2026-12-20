// RW92 look E (Kyle 19 Dec 18:02, "Go with E"): hold a tab for two round shortcut buttons. His rules: the menu must stay open
// when the finger lifts, a tap outside closes it and puts everything back, no title text, and the guide shows the first time only.
// RW120 (Kyle 20 Dec 18:16): the shortcuts open a task. A Wednesday in week 1 of the seed: Progress has Measure and Pick a focus
// (no strength score yet, so no Baseline vs now), Today has three.
const { open, check } = require('../lib.js');
(async () => {
  for (const touch of [false, true]) { const tag = touch ? 'touch' : 'mouse';
    const h = await open({ hash: '#today', now: '2026-12-16T09:00:00', ls: { 'gl.privacySeen': '2099-01-01' }, touch }); await h.page.waitForTimeout(700);
    const st = () => h.page.evaluate(() => ({ menu: !!document.querySelector('.holdm.on'), n: document.querySelectorAll('.holdm a').length, shade: !!document.querySelector('.holds'), up: document.getElementById('tabs').classList.contains('holdup'), held: !!document.querySelector('#tabs a.held, #tabs a.holding'), guide: !!document.querySelector('.holdg'), hint: !!document.querySelector('.holdn'), hash: location.hash, txt: (document.querySelector('.holdm') || {}).innerText || '' }));
    const hold = async (r, ms) => { const bx = await h.page.locator(`#tabs a[data-r="${r}"]`).boundingBox(), x = bx.x + bx.width / 2, y = bx.y + bx.height / 2;
      if (touch) { const c = await h.page.context().newCDPSession(h.page); await c.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }); await h.page.waitForTimeout(ms); await c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); }
      else { await h.page.mouse.move(x, y); await h.page.mouse.down(); await h.page.waitForTimeout(ms); await h.page.mouse.up(); } await h.page.waitForTimeout(500); };
    const tap = (x, y) => touch ? h.page.touchscreen.tap(x, y) : h.page.mouse.click(x, y);
    let s = await st();
    check(tag + ': the hint shows the first time on Today', s.hint, s);
    await hold('plan', 150); s = await st();
    check(tag + ': a short tap opens the tab, not the menu', !s.menu && s.hash === '#plan', s);
    await hold('progress', 700); s = await st();
    check(tag + ': a hold opens two shortcuts and the menu stays open after the finger lifts', s.menu && s.n === 2 && s.shade && s.up && s.hash === '#plan', s);
    check(tag + ': the menu has no title, only the two shortcut names', /^Measure\s+Pick a focus$/.test(s.txt.trim()), s.txt);
    check(tag + ': the guide line shows the first time', s.guide);
    const fit = await h.page.evaluate(() => [...document.querySelectorAll('.holdm a')].map(a => a.getBoundingClientRect()).every(b => b.left >= 0 && b.right <= innerWidth && b.width >= 44 && b.height >= 44));
    check(tag + ': both buttons are inside the screen and at least 44 px', fit);
    await tap(120, 220); await h.page.waitForTimeout(400); s = await st();
    check(tag + ': a tap outside closes it and puts everything back', !s.menu && !s.shade && !s.up && !s.held && !s.guide && s.hash === '#plan', s);
    await hold('progress', 700); s = await st();
    check(tag + ': the second time there is no guide line', s.menu && !s.guide, s);
    const a = h.page.locator('.holdm a').nth(1); if (touch) await a.tap(); else await a.click(); await h.page.waitForTimeout(600); s = await st();
    check(tag + ': a shortcut opens its screen and closes the menu', s.hash === '#progress/review' && !s.menu && !s.shade, s);
    for (const r of ['today', 'plan']) { await hold(r, 700); const f = await h.page.evaluate(() => [...document.querySelectorAll('.holdm a')].map(a => a.getBoundingClientRect()).every(b => b.left >= 0 && b.right <= innerWidth)); check(tag + ': edge tab ' + r + ' keeps all its buttons on screen', f && (await st()).menu);
      if (r === 'today') { const m = h.page.locator('.holdm a').first(); if (touch) await m.tap(); else await m.click(); await h.page.waitForTimeout(900); check(tag + ': Log weight opens the Morning box on Today and puts the cursor in Weight', await h.page.evaluate(() => location.hash === '#today' && !!document.querySelector('#view details.sec[data-sec="morning"]')?.open && document.activeElement?.dataset.col === 'I')); }
      else { await h.page.keyboard.press('Escape'); await h.page.waitForTimeout(200); check(tag + ': Escape closes the menu', !(await st()).menu); } }
    await h.page.evaluate(() => { location.hash = '#train'; }); await h.page.waitForTimeout(400); await h.page.evaluate(() => { location.hash = '#today'; }); await h.page.waitForTimeout(500);
    check(tag + ': the hint does not show a second time', !(await h.page.evaluate(() => document.querySelectorAll('.holdn').length > 1)) && !!(await h.ev('ls.get("gl.holdHint")')));
    check(tag + ': no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close(); }
})();
