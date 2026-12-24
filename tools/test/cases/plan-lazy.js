/* App split step 6: the Plan pages past Week live in plan.js, the Cardio page in cardio.js. They load on first use; when a file
   cannot load, the page says so and offers another try, and nothing the person typed or kept is lost. */
const { open, check, until } = require('../lib.js');
const text = h => h.page.innerText('#view'), FAIL = /did not load/;
const go = async (h, r) => { await h.page.evaluate(x => { location.hash = '#' + x; }, r); await h.page.waitForTimeout(250); };
const PAGES = [['plan/program', 'plan', /sets/], ['plan/machines', 'plan', /Search|exercises/i], ['plan/build', 'plan', /Start the next block/], ['plan/import', 'plan', /plan/i], ['plan/cardio', 'cardio', /Save session/i]];
(async () => {
  let h = await open({ hash: '#today' });
  for (const r of ['train', 'progress', 'me/app', 'today']) await go(h, r);
  check('plan.js and cardio.js do not load on Today, Train, Progress or Me', await h.ev('plApi === null && cdApi === null'));
  await go(h, 'plan/week'); await until(h, 'plApi && cdApi'); await h.page.evaluate(() => { location.hash = '#plan/build'; });
  await until(h, 'document.querySelector("#nbcard")'); check('Plan, Week loads both, so the next Plan page opens at once', true);
  check('no page error', !h.errs.length, h.errs.slice(0, 2)); await h.browser.close();

  let early = null;
  h = await open({ hash: '#plan/build', ls: { 'gl.guides': {}, 'gl.guideNew': 1 }, route: p => p.route(/\/plan\.js/, async r => { await new Promise(f => setTimeout(f, 1500)); early = [await p.innerText('#view'), !!await p.$('#guide')]; r.fallback(); }) });
  await until(h, 'document.querySelector("#nbcard")');
  check('slow signal: the page says Loading, with no guide over it, then opens', early && early[0].trim() === 'Loading…' && !early[1], early); await h.browser.close();

  for (const vp of [[390, 844], [1440, 900]]) {
    const w = vp[0] > 1000 ? 'PC' : 'phone';
    for (const [r, f, ok] of [...PAGES, ['train', 'cardio', /Save session/i], ['progress/cardio', 'cardio', /Cardio minutes/]]) {
      let cut = true; h = await open({ vp, hash: '#' + r, settings: r === 'train' || /^progress/.test(r) ? { trMode: 'cardio' } : {}, route: p => p.route(new RegExp('/' + f + '\\.js'), x => cut ? x.abort() : x.fallback()) });
      await until(h, '/did not load/.test(document.querySelector("#view").innerText)'); const top = (await h.page.innerText('#top')).length;
      cut = false; await h.page.click('#view [data-act=redraw]'); await until(h, `!/did not load|Loading…/.test(document.querySelector("#view").innerText)`); const t = await text(h);
      check(`${w}, ${r}: ${f}.js missing shows a message under the page header; Try again opens the page`, top > 5 && ok.test(t) && !FAIL.test(t), t.slice(0, 80));
      check(`${w}, ${r}: no page error, nothing written`, !h.errs.filter(e => !/ERR_FAILED/.test(e)).length && !h.writes.length, h.errs.slice(0, 2)); await h.browser.close();
    }
  }

  let cut = true;
  h = await open({ hash: '#plan/week', token: true, ls: { 'gl.pedKeep': { ped: { sessions: [{ code: 'D1', name: 'Kept day', day: 0, ex: [{ name: 'Leg press', src: 0 }] }], locked: false }, sid: 'x', at: Date.now() } }, route: p => p.route(/\/plan\.js/, x => cut ? x.abort() : setTimeout(() => x.fallback(), 400)) });
  await h.page.waitForTimeout(500);
  check('Week: the page works with plan.js missing', !FAIL.test(await text(h)) && !!await h.page.$('#view .dayrow'));
  check('back from the sign-in with plan.js missing: the kept plan edit stays on the phone', await h.ev('!!ls.get("gl.pedKeep")'));
  cut = false; await h.ev('render(); location.hash = "#train"; 1'); await until(h, 'window.GN_PLAN && location.hash === "#train"'); await h.page.waitForTimeout(500);
  check('gone to Train while plan.js loads: the kept plan edit does not open there and is still kept', !await h.page.$('#pled.on') && await h.ev('!!ls.get("gl.pedKeep")'));
  await h.ev('location.hash = "#plan/week"; 1'); await until(h, 'document.querySelector("#pled.on")');
  check('signal back: the kept plan edit opens', /Kept day/.test(await h.page.innerText('#pled')) && !await h.ev('ls.get("gl.pedKeep")')); await h.browser.close();

  h = await open({ hash: '#me/import', settings: { sheetMode: 'own', sheetReady: true }, route: p => p.route(/\/plan\.js/, x => x.abort()) });
  await h.ev('importOwnTabs()'); check('reading your own tabs with plan.js missing says so', FAIL.test(await h.ev('histMsg')), await h.ev('histMsg')); await h.browser.close();
})().catch(e => { console.error(e); process.exit(1); });
