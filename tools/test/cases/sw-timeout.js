/* SC1 (sw.js): on a hanging network the app opens from the phone's copy after about 2.5 seconds. */
const { chromium } = require("../no-net.js"); const http = require('http'), fs = require('fs'), path = require('path');
const REPO = path.resolve(__dirname, '..', '..', '..'); let hang = false, n = 0;
const check = (name, ok, info) => console.log((ok ? 'PASS ' : 'FAIL ') + name + (info !== undefined ? '  ' + JSON.stringify(info) : ''));
const T = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/json', '.svg': 'image/svg+xml' };
const srv = http.createServer((q, s) => { n++; const p = decodeURIComponent(new URL(q.url, 'http://x').pathname); const f = path.join(REPO, p === '/' ? 'index.html' : p);
  if (hang && !/sw\.js$/.test(p)) return;   // never answers, like one bar of signal
  if (!f.startsWith(REPO) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); return s.end(); }
  s.writeHead(200, { 'Content-Type': T[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(s); });
(async () => {
  await new Promise(r => srv.listen(0, '127.0.0.1', r)); const url = `http://127.0.0.1:${srv.address().port}/`;
  const b = await chromium.launch({ local: true }), ctx = await b.newContext(), pg = await ctx.newPage();
  await ctx.route(u => !u.href.startsWith(url), r => r.abort());   // no Google or other outside requests
  setTimeout(() => { console.log('FAIL test stopped after 60 seconds'); process.exit(1); }, 60000);
  await pg.goto(url, { waitUntil: 'domcontentloaded' }); await pg.evaluate(() => navigator.serviceWorker.register('sw.js').then(() => navigator.serviceWorker.ready)); await pg.reload({ waitUntil: 'domcontentloaded' }); await pg.waitForTimeout(800);
  check('service worker controls the page', await pg.evaluate(() => !!navigator.serviceWorker.controller));
  hang = true; const t0 = Date.now();
  await pg.reload({ waitUntil: 'domcontentloaded', timeout: 20000 }).catch(e => null);
  const ms = Date.now() - t0, ok = await pg.evaluate(() => !!document.querySelector('script[src*="app.js"]')).catch(() => false);
  check('with a hanging network the page opens from the copy in under 6 seconds', ok && ms < 6000, ms);
  check('it waited for the network first (about 2.5 seconds)', ms >= 2400, ms);
  hang = false; await b.close(); srv.close(); process.exit(0);
})();
