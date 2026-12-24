// Kyle 24 Dec 19:34 to 19:37: in the Home Screen app the orange band goes round the top left corner and along the top edge, ends at the right corner, nothing down the right side, solid, no extra height.
const { open, check } = require('../lib.js'); const fs = require('fs'), path = require('path');
const REPO = path.resolve(__dirname, '..', '..', '..');
const phone = (safe, home) => async (page, ctx) => {
  await ctx.route(u => u.hostname === 'gn.test' && u.pathname.endsWith('.css'), r => { let b = fs.readFileSync(path.join(REPO, new URL(r.request().url()).pathname), 'utf8').replace(/env\(safe-area-inset-top(,0px)?\)/g, safe + 'px'); if (home) b = b.replace(/\(display-mode:standalone\)/g, 'all'); r.fulfill({ status: 200, contentType: 'text/css', body: b }); });
  if (home) await page.addInitScript(() => Object.defineProperty(navigator, 'standalone', { value: true })); };
const look = async ([u, w]) => { const i = new Image(); i.src = u; await i.decode(); const c = document.createElement('canvas'); c.width = w; c.height = 120; const g = c.getContext('2d'); g.drawImage(i, 0, 0);
  const o = (x, y) => { const d = g.getImageData(x, y, 1, 1).data; return d[0] === 255 && d[1] === 90 && d[2] === 31; }, all = (n, f) => [...Array(n).keys()].every(f);
  return { top: all(w, x => all(6, y => o(x, y))), left: all(50, y => o(2, y)), under: !o(w >> 1, 7), right: !o(w - 2, 8) && !o(w - 2, 60), corner: o(14, 14) }; };
(async () => { const shot = async (P, w) => P.evaluate(look, ['data:image/png;base64,' + (await P.screenshot({ clip: { x: 0, y: 0, width: w, height: 120 } })).toString('base64'), w]);
  for (const [w, vh, safe] of [[402, 874, 62], [390, 844, 47], [320, 568, 20]]) { const h = await open({ hash: '#today', token: true, now: '2026-12-23T09:00:00', vp: [w, vh], settings: { goals: ['muscle'] }, route: phone(safe, true) }), P = h.page; await P.waitForTimeout(800);
    for (const th of ['light', 'dark']) { await h.ev(`(settings.theme = "${th}", applyTheme(), 1)`);
      for (const x of ['today', 'train', 'progress/overview', 'plan/week', 'me', 'me/access']) { await P.evaluate(v => { location.hash = v; }, '#' + x); const good = r => r.top && r.left && r.under && r.right && r.corner === (safe > 40); let r; for (let k = 0; k < 12; k++) { await P.waitForTimeout(450); r = await shot(P, w); if (good(r)) break; }   // a busy machine can still be in the page change
        check(`${w} px, ${th}, ${x}: solid along the top and down the left, nothing on the right`, good(r), r); } }
    const m = await P.evaluate(() => { const t = document.querySelector('#top'), a = t.offsetHeight, s = document.createElement('style'); s.textContent = '#top::before{display:none!important}'; document.head.append(s); const b = t.offsetHeight; s.remove(); return [a, b, document.documentElement.scrollWidth <= innerWidth]; });
    check(`${w} px: no extra height, no sideways scroll`, m[0] === m[1] && m[2], m);
    if (w === 402) { await P.evaluate(() => document.documentElement.classList.add('exone')); check('one-hand mode, header at the bottom: no line', await P.evaluate(() => parseFloat(getComputedStyle(document.querySelector('#top'), '::before').width)) === 6); }
    check(`${w} px: no errors`, !h.errs.length, h.errs.slice(0, 3)); await h.browser.close(); }
  for (const [n, vp] of [['phone browser tab', [402, 874]], ['PC', [1440, 900]]]) { const h = await open({ hash: '#today', token: true, vp, route: phone(0, false) }); await h.page.waitForTimeout(800); check(n + ': no line along the top', await h.page.evaluate(() => { const c = getComputedStyle(document.querySelector('#top'), '::before'); return c.display === 'none' || c.width === '6px'; })); await h.browser.close(); }
  const h = await open({ hash: '#today', token: true, vp: [402, 874], route: phone(62, true) }), P = h.page; await P.waitForTimeout(800);   // Kyle 19:38: the same colour as the left band, also in a theme with its own band
  for (const skin of ['sugar', 'raven', 'amp', 'rodeo', 'daisy', 'flannel', 'varsity', 'arcade']) { await P.evaluate(s => { document.documentElement.dataset.skin = s; }, skin); await P.waitForTimeout(150);
    const c = await P.evaluate(async u => { const i = new Image(); i.src = u; await i.decode(); const c = document.createElement('canvas'); c.width = 402; c.height = 6; const g = c.getContext('2d'); g.drawImage(i, 0, 0); const p = x => [...g.getImageData(x, 2, 1, 1).data]; return [p(2), p(200), p(399)]; }, 'data:image/png;base64,' + (await P.screenshot({ clip: { x: 0, y: 0, width: 402, height: 6 } })).toString('base64'));
    check(`theme ${skin}: the top line has the colour of the left band`, c.every(v => v.every((n, i) => Math.abs(n - c[0][i]) <= 2)), c); }
  await h.browser.close(); })();
