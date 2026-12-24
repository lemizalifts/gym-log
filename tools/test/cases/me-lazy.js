/* App split step 7: the settings on Me live in me.js, which loads on first use. When it cannot load, Me says so under its own
   header and offers another try. */
const { open, check, until } = require('../lib.js');
const text = h => h.page.innerText('#view'), FAIL = 'did not load', go = async (h, r) => { await h.page.evaluate(x => { location.hash = '#' + x; }, r); await h.page.waitForTimeout(250); };
const rows = 'document.querySelectorAll("#view details.msec").length > 10';
(async () => {
  let h = await open({ hash: '#today' });
  for (const r of ['train', 'progress', 'plan/week', 'today']) await go(h, r);
  check('me.js does not load on Today, Train, Progress or Plan', await h.ev('meApi === null'));
  await h.page.evaluate(() => document.querySelector('#top [data-act=me]').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })));
  check('a press on the profile button starts the load before the tap', await until(h, 'meApi && route === "today"'));
  await h.page.evaluate(() => document.querySelector('#top [data-act=me]').click()); await h.page.waitForTimeout(100);
  check('Me then opens at once', await h.ev(rows) && !/Loading…/.test(await text(h)));
  check('no page error', !h.errs.length, h.errs.slice(0, 2)); await h.browser.close();

  for (const vp of [[390, 844], [1440, 900]]) for (const [r, open1] of [['me', ''], ['me/targets', 'targets']]) {
    const w = vp[0] > 1000 ? 'PC' : 'phone'; let cut = true, slow = 0;
    h = await open({ vp, hash: '#' + r, ls: { 'gl.guides': {}, 'gl.guideNew': 1, 'gl.onboarded': true }, route: p => p.route(/\/me\.js/, async x => { if (cut) return x.abort(); if (slow) await new Promise(f => setTimeout(f, slow)); x.fallback(); }) });
    check(`${w}, ${r}: me.js missing shows a message`, await until(h, `document.querySelector("#view").innerText.includes("${FAIL}")`));
    check(`${w}, ${r}: the page header is there and no guide covers the message`, await h.page.evaluate(() => !!document.querySelector('#top h1') && !!document.querySelector('#meQ') && !document.querySelector('#guide')));
    await h.page.fill('#meQ', 'protein');   // typed while the settings are missing: the words count when they arrive
    cut = false; slow = 600; await h.page.click('#view [data-act=redraw]'); await h.page.waitForTimeout(150); check(`${w}, ${r}: Try again says Loading`, /Loading…/.test(await text(h)));
    await until(h, rows); check(`${w}, ${r}: then the search shows its matches`, await h.page.evaluate(() => document.querySelector('#meQ').value === 'protein' && !document.querySelector('#ms-targets').hidden && document.querySelector('#ms-access').hidden));
    await h.page.fill('#meQ', ''); if (open1) check(`${w}, ${r}: the section of the link is open`, await h.page.evaluate(k => document.querySelector('#ms-' + k).open, open1));
    check(`${w}, ${r}: no page error, nothing written`, !h.errs.filter(e => !/ERR_FAILED/.test(e)).length && !h.writes.length, h.errs.slice(0, 2)); await h.browser.close();
  }

  for (const vp of [[390, 844], [1440, 900]]) {
    let free; const hold = new Promise(f => { free = f; });
    h = await open({ vp, hash: '#today', route: p => p.route(/\/me\.js/, async x => { await hold; x.fallback(); }) });
    await go(h, 'me'); await h.page.click('#meQ'); await h.page.keyboard.type('protein'); const early = await h.ev('!meApi'); free(); await until(h, rows); await h.page.keyboard.type(' target');
    check(`${vp[0]}: words typed while me.js loads all arrive`, early && await h.ev('!!meApi') && await h.page.evaluate(() => document.activeElement.id === 'meQ' && document.querySelector('#meQ').value === 'protein target' && document.querySelector('#ms-access').hidden));
    await go(h, 'me/targets'); check(`${vp[0]}: a later page still gets its own header`, vp[0] > 1000 || await h.page.evaluate(() => !!document.querySelector('#top .meup'))); await h.browser.close();
  }
  h = await open({ hash: '#me', route: p => p.route(/\/me\.js/, async x => { await new Promise(f => setTimeout(f, 900)); x.fallback(); }) });
  await go(h, 'today'); await until(h, 'meApi'); await h.page.waitForTimeout(200);
  check('left Me while me.js loads: Today stays', await h.ev('route === "today"') && !await h.ev('!!document.querySelector("#view details.msec")')); await h.browser.close();
})().catch(e => { console.error(e); process.exit(1); });
