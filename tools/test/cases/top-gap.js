// Kyle 16 Dec 18:12: the space above the header is his to set in the Home Screen app (iOS blur height varies).
const { open, check } = require('../lib.js');
(async () => { const h = await open({ hash: '#me/access' });
  let n = await h.page.evaluate(() => document.querySelectorAll('.chips[data-set="topgap"]').length); check('in a browser tab: no top-gap setting', n === 0, n);
  await h.page.addInitScript(() => { const mm = window.matchMedia.bind(window); window.matchMedia = q => /display-mode:\s*standalone/.test(q) ? ({ matches: true, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }) : mm(q); });
  await h.page.reload(); await h.page.waitForTimeout(600);
  const before = await h.page.evaluate(() => { const c = document.querySelector('.chips[data-set="topgap"]'); return c ? c.querySelector('.on')?.dataset.v : null; });
  check('Home Screen app: setting shows, 12 is on by default', before === '12', before);
  await h.page.evaluate(() => document.querySelector('.chips[data-set="topgap"] button[data-v="24"]').click()); await h.page.waitForTimeout(300);
  const v = await h.page.evaluate(() => [getComputedStyle(document.documentElement).getPropertyValue('--topgap').trim(), JSON.parse(localStorage.getItem('gl.settings')).topgap]);
  check('tap 24: --topgap is 24px and it is saved', v[0] === '24px' && String(v[1]) === '24', v);
  await h.page.reload(); await h.page.waitForTimeout(600);
  const kept = await h.page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--topgap').trim()); check('kept after reload', kept === '24px', kept);
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close(); })();
