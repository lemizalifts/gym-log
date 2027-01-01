/* App split step 9: the Progress page with the Sunday review screen lives in progress.js, which loads on first use. When it
   cannot load, Progress says so under its own header and offers another try. */
const { open, check, until } = require('../lib.js');
const go = (h, r) => h.page.evaluate(x => { location.hash = '#' + x; }, r), FAIL = 'did not load';
// [page, a part that only progress.js draws]
const SUBS = [['progress/overview', '.strk'], ['progress/strength', '[data-sttabs]'], ['progress/body', 'section.card'], ['progress/review', '.sunrv'], ['progress/pl', '.card']];
const now = '2026-12-20T09:00:00', seen = s => `document.querySelector("#view ${s}") && !/Loading…|${FAIL}/.test(document.querySelector("#view").innerText)`;
const real = h => h.errs.filter(e => !/ERR_FAILED/.test(e));
(async () => {
  let h = await open({ hash: '#today' });
  for (const r of ['train', 'plan/week', 'me', 'today']) { await go(h, r); await h.page.waitForTimeout(250); }
  check('progress.js does not load on Train, Plan, Me or Today', await h.ev('pgApi === null'));
  await go(h, 'progress'); check('Progress opens', await until(h, seen('.strk')));
  check('no page error', !h.errs.length, h.errs.slice(0, 2)); await h.browser.close();

  await Promise.all([[390, 844], [1440, 900]].map(async vp => { const w = vp[0] > 1000 ? 'PC' : 'phone'; let cut = true;
    const h = await open({ vp, now, hash: '#progress/review', ls: { 'gl.guides': {}, 'gl.guideNew': 1 }, route: p => p.route(/\/progress\.js/, x => cut ? x.abort() : x.fallback()) });
    check(`${w}: progress.js missing shows a message`, await until(h, `document.querySelector("#view").innerText.includes("${FAIL}")`));
    await h.page.clock.runFor(1500); check(`${w}: the page header is there and no guide covers the message`, await h.page.evaluate(() => !!document.querySelector('#top .seg') && !document.querySelector('#guide')));
    cut = false; await h.page.click('#view [data-act=redraw]'); check(`${w}: Try again opens the Sunday review`, await until(h, seen('.sunrv')));
    for (const [r, s] of SUBS) { await go(h, r); check(`${w}, ${r}: opens`, await until(h, seen(s))); }
    check(`${w}: no page error`, !real(h).length, real(h).slice(0, 2)); await h.browser.close(); }));

  let free; const hold = new Promise(f => { free = f; });
  h = await open({ hash: '#today', route: p => p.route(/\/progress\.js/, async x => { await hold; x.fallback(); }) });
  await go(h, 'progress'); check('Progress says Loading while the file is on its way', await until(h, 'document.querySelector("#view").innerText.includes("Loading")')); await go(h, 'today'); await h.page.waitForTimeout(200); free(); await until(h, 'pgApi'); await h.page.waitForTimeout(300);
  check('left Progress while progress.js loads: Today stays', await h.ev('route === "today" && !document.querySelector("#view .strk")')); await h.browser.close();

  // a phone that still has the old version open when a new one goes live: one tap lands on Progress after the reload
  h = await open({ hash: '#today', route: p => p.route(/\/prog(ress)?\.js/, x => { const b = require('fs').readFileSync(require('path').join(__dirname, '../../..', new URL(x.request().url()).pathname), 'utf8'); x.fulfill({ contentType: 'application/javascript', body: b.replace(/_V = "[\d.]+"/, '_V = "999.0.0"') }); }) });
  let loads = 0; h.page.on('load', () => loads++);
  const t = await h.page.locator('#tabs [data-r=progress]').boundingBox(); await h.page.mouse.move(t.x + t.width / 2, t.y + t.height / 2); await h.page.mouse.down(); await h.page.waitForTimeout(150); await h.page.mouse.up();
  for (let i = 0; i < 100 && !loads; i++) await h.page.waitForTimeout(50); await h.page.waitForTimeout(300);
  check('a tap on Progress that meets a newer version reloads once and stays on Progress', loads === 1 && await h.page.evaluate(() => location.hash === '#progress'), [loads, h.page.url()]); await h.browser.close();

  h = await open({ vp: [1440, 900], hash: '#today', route: p => p.route(/\/prog\.js/, () => {}) }); await go(h, 'progress/body');
  check('PC: prog.js without an answer does not hide the page', await until(h, seen('section.card'))); await h.browser.close();
})().catch(e => { console.error(e); process.exit(1); });
