// Kyle 24 Dec 19:00: titles sat in the iPhone status-bar blur. The band ends 37 px below the safe area; each title starts below it, also with the old default (12) saved.
const { open, check } = require('../lib.js'); const fs = require('fs'), path = require('path');
const SAFE = 62, END = SAFE + 37, REPO = path.resolve(__dirname, '..', '..', '..');
const iphone = async (page, ctx) => {
  await ctx.route(u => u.hostname === 'gn.test' && u.pathname.endsWith('.css'), r => r.fulfill({ status: 200, contentType: 'text/css', body: fs.readFileSync(path.join(REPO, new URL(r.request().url()).pathname), 'utf8').replace(/env\(safe-area-inset-top(,0px)?\)/g, SAFE + 'px').replace(/\(display-mode:standalone\)/g, 'all') }));
  await page.addInitScript(() => { Object.defineProperty(navigator, 'standalone', { value: true }); const mm = window.matchMedia.bind(window); window.matchMedia = q => /display-mode:\s*standalone/.test(q) ? { matches: true, media: q, addEventListener() {}, removeEventListener() {} } : mm(q); }); };
const ink = sel => { const e = [...document.querySelectorAll(sel)].find(x => x.getClientRects().length), c = getComputedStyle(e), k = document.createElement('canvas').getContext('2d'), g = document.createRange(); g.selectNodeContents(e); k.font = c.font;
  const t = k.measureText(c.textTransform === 'uppercase' ? e.textContent.toUpperCase() : e.textContent); return Math.round((g.getClientRects()[0].top + t.fontBoundingBoxAscent - t.actualBoundingBoxAscent) * 10) / 10; };
// TBAR29: the bar has its card colour up to the very top of the screen, behind the blur. The card and the page differ by 10 steps or more, so 6 steps of room show a wrong colour; the pale Progress art is hidden for this look.
const band = async ([u, card]) => { const i = new Image(); i.src = u; await i.decode(); const c = document.createElement('canvas'); c.width = 6; c.height = 99; const g = c.getContext('2d'); g.drawImage(i, 0, 0);
  const d = g.getImageData(3, 0, 1, 99).data; for (let y = 0; y < 99; y++) if ([0, 1, 2].some(k => Math.abs(d[y * 4 + k] - card[k]) > 6)) return [y, d[y * 4], d[y * 4 + 1], d[y * 4 + 2]]; return null; };
(async () => { for (const [name, topgap] of [['no saved gap', undefined], ['old default 12 saved', '12']]) {
    const h = await open({ hash: '#today', token: true, now: '2026-12-23T09:00:00', vp: [402, 874], settings: { goals: ['muscle'], ...(topgap ? { topgap } : {}) }, route: iphone }), P = h.page; await P.waitForTimeout(900);
    for (const x of ['today', 'train', 'progress/overview', 'plan/week', 'me', 'me/access']) { await P.evaluate(v => { location.hash = v; }, '#' + x); await P.waitForTimeout(700);
      const y = await P.evaluate(ink, '#top h1'); check(`${name}, ${x}: the title starts below the blur (${END} px) and wastes no space`, y > END && y <= END + 8, y); }
    if (!topgap) for (const th of ['light', 'dark']) { await h.ev(`(settings.theme = "${th}", applyTheme(), 1)`);
      await P.addStyleTag({ content: '.mo-plates{visibility:hidden!important}' });
      for (const x of ['today', 'train', 'progress/overview', 'plan/week', 'me', 'me/access']) { await P.evaluate(v => { location.hash = v; }, '#' + x); let gap; for (let k = 0; k < 12; k++) { await P.waitForTimeout(500); gap = await P.evaluate(band, ['data:image/png;base64,' + (await P.screenshot({ clip: { x: 0, y: 0, width: 6, height: END } })).toString('base64'), th === 'dark' ? [24, 24, 24] : [247, 244, 237]]); if (!gap) break; } check(`${th}, ${x}: the card colour starts at the top edge of the screen, with no orange band (TBAR29)`, gap === null, gap); } }
    const on = await P.evaluate(() => document.querySelector('.chips[data-set="topgap"] .on')?.dataset.v); check(`${name}: the setting shows 28`, on === '28', on);
    if (topgap) { check('the saved value is not changed', await h.ev('settings.topgap') === '12');
      await P.evaluate(() => document.querySelector('.chips[data-set="topgap"] button[data-v="6"]').click()); await P.waitForTimeout(300); const v = await P.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--topgap').trim()); check('a smaller gap can still be chosen', v === '6px', v); }
    check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close(); } })();
