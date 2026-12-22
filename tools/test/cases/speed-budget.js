/* BS100: speed budget. (1) The files every open loads stay under a size budget (gzip, as GitHub Pages sends them).
   (2) Today renders within a time budget in the test browser. Raise a budget only on purpose, in its own commit.
   Budgets set 17 Dec 2026 at about 15% over the sizes and times of 1.144.0. */
const { open, check } = require('../lib.js'); const fs = require('fs'), path = require('path'), zlib = require('zlib');
const ROOT = path.resolve(__dirname, '..', '..', '..');
// 22 Dec: the list is read from index.html, so it is the files a start really loads (it held pfx.js and facts.js, which
// load on first use, and missed body.js)
const HTML = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const FILES = ['index.html', ...[...HTML.matchAll(/(?:src|href)="([\w.-]+\.(?:js|css))\?v=/g)].map(m => m[1])];
const GZ_BUDGET = 560 * 1024, APP_GZ_BUDGET = 345 * 1024, RENDER_MS = 5000;
(async () => {
  const gz = f => zlib.gzipSync(fs.readFileSync(path.join(ROOT, f))).length;
  // app.js ships with its comments removed (tools/strip.js, deploy step): measure that file when esbuild is installed (CI)
  let live = null; try { live = zlib.gzipSync(require('../../strip.js').strip(fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8'))).length; } catch (e) { console.log('note: esbuild not installed, app.js measured with comments'); }
  const sizes = Object.fromEntries(FILES.map(f => [f, f === 'app.js' && live ? live : gz(f)])), tot = Object.values(sizes).reduce((a, b) => a + b, 0);
  check(`start files under ${GZ_BUDGET / 1024} KB gzip`, tot <= GZ_BUDGET, Math.round(tot / 1024) + ' KB');
  check(`app.js under ${APP_GZ_BUDGET / 1024} KB gzip`, sizes['app.js'] <= APP_GZ_BUDGET, Math.round(sizes['app.js'] / 1024) + ' KB');
  const t0 = Date.now(), h = await open({ hash: '#today' });
  await h.page.waitForFunction(() => document.querySelector('#view') && document.querySelector('#view').innerText.length > 50, null, { timeout: 15000 });
  const ms = Date.now() - t0;
  check(`Today renders within ${RENDER_MS} ms in the test browser (includes browser start)`, ms <= RENDER_MS, ms);
  console.log('note sizes (gzip bytes): ' + JSON.stringify(sizes));
  await h.browser.close();
})();
