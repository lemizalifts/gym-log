/* Kyle's Feedback rows 2-4 (21 Dec): (2) step 2 of the Train guide was off the page: the lit exercise card was taller than
   the screen, so its top went under the header and the light covered everything. (3) each guide says what the page and
   its main parts do. (4) the Today guide points to the places in Me where a person changes what they see.
   Every step at 320, 390, 430 px and PC: the lit part and the tip card are on screen and do not overlap. */
const { open, check } = require('../lib.js');
(async () => {
  for (const vp of [[320, 568], [390, 844], [430, 932], [1440, 900]]) for (const r of ['today', 'train', 'progress', 'plan']) {
    const h = await open({ hash: '#' + r, now: '2026-12-16T09:00:00', ls: { 'gl.guides': {} }, vp }); await h.page.waitForTimeout(1600);
    const bad = [], texts = []; let n = 0, tall = null;
    while (n++ < 14) {
      const a = await h.page.evaluate(() => { const d = document.getElementById('guide'); if (!d) return null; const s = d.querySelector('.gspot').getBoundingClientRect(), t = d.querySelector('.gtip').getBoundingClientRect(), ns = d.classList.contains('nospot');
        return { num: d.querySelector('.gnum').textContent, ns, h: s.height, text: d.querySelector('p').textContent,
          ok: (ns || (s.top >= 0 && s.bottom <= innerHeight + 1 && s.left >= 0 && s.right <= innerWidth + 1 && s.width >= 20 && s.height >= 20)) && t.top >= 0 && t.bottom <= innerHeight + 1 && (ns || !(s.bottom > t.top + 1 && s.top < t.bottom - 1)) }; });
      if (!a) break;
      texts.push(a.text); if (!a.ok) bad.push(a); if (/^Log a set/.test(a.text)) tall = a.h;
      await h.page.click('#guide [data-g=next]'); await h.page.waitForTimeout(350);
    }
    check(`${vp[0]} px ${r}: every step's light and card are on screen and apart`, texts.length >= 3 && !bad.length, bad[0] || texts.length);
    if (vp[0] === 1440 && (r === 'progress' || r === 'plan')) check(`PC ${r}: the guide still explains the tabs`, texts.some(t => /Week is|Overview is/.test(t)), texts);
    if (vp[0] === 390) {
      check(`${r}: step 1 says what the page is for`, new RegExp('^' + r[0].toUpperCase() + r.slice(1) + ' (is|shows)').test(texts[0]), texts[0]);
      if (r === 'today') check('today: the guide points to Check-in fields and Targets in Me', texts.some(t => /Check-in fields/.test(t)) && texts.some(t => /Targets/.test(t) && /Look and feel/.test(t)), texts);
      if (r === 'train') check('train: the set step lights one set row, not the whole card', tall !== null && tall < 200, tall);
    }
    check(`${vp[0]} px ${r}: no errors`, !h.errs.length, h.errs.slice(0, 2));
    await h.browser.close();
  }
})();
