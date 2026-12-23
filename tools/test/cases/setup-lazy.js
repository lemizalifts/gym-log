/* App split step 5: the setup pages live in setup.js. A person who has finished setup never loads it; a new person sees setup
   first; and when the file cannot load, the app says so, keeps the age check, saves nothing and offers another try. */
const { open, check, until } = require('../lib.js');
const on = h => h.page.evaluate(() => { const e = document.querySelector('#onboard'); return !!e && !e.hidden && !!document.querySelector('#onboard button'); });
(async () => {
  let h = await open({ hash: '#today' });
  for (const r of ['train', 'plan/week', 'progress', 'me/app']) { await h.page.evaluate(x => { location.hash = '#' + x; }, r); await h.page.waitForTimeout(200); }
  check('setup.js does not load for a person who has finished setup', await h.ev('obApi === null'));
  await h.page.click('#view [data-act=intro]'); await until(h, 'ob && document.querySelector("#onboard button")');
  check('Me, Intro: the first tap opens setup', await on(h));
  check('no page error', !h.errs.length, h.errs.slice(0, 2)); await h.browser.close();

  let early = null;
  h = await open({ ls: { 'gl.onboarded': false }, route: p => p.route(/\/setup\.js/, async r => { await new Promise(f => setTimeout(f, 500)); early = await p.innerText('#view'); r.fallback(); }) });
  await until(h, 'ob && document.querySelector("#onboard button")');
  check('slow signal, new person: the app does not show in front of setup, then setup opens', early === 'Loading…' && await on(h), early); await h.browser.close();

  for (const vp of [[390, 844], [1440, 900]]) {
    const w = vp[0] > 1000 ? 'PC' : 'phone'; let cut = true;
    h = await open({ vp, ls: { 'gl.onboarded': false }, settings: { ageOk: null }, route: p => p.route(/\/setup\.js/, r => cut ? r.abort() : r.fallback()) });
    await until(h, '/did not load/.test(document.querySelector("#banner").innerText)');
    check(`${w}, file missing: a message with Try again shows, not a blank screen`, !!await h.page.$('#banner [data-act=intro]') && (await h.page.innerText('#view')).length > 50, await h.page.innerText('#banner'));
    check(`${w}, file missing: the age check still comes first`, !!await h.page.$('#agegate'));
    check(`${w}, file missing: setup is not marked as done and nothing is saved to the sheet`, await h.ev('!ls.get("gl.onboarded")') && !h.writes.length, h.writes.length);
    await h.ev('settings.ageOk = { band: "adult", guardian: false, at: "2026-12-18" }; ageGate(); 1');
    cut = false; await h.page.click('#banner [data-act=intro]'); await until(h, 'ob && document.querySelector("#onboard button")');
    check(`${w}, signal back: Try again opens setup, no reload`, await on(h));
    check(`${w}, signal back: the message goes away`, !(await h.page.innerText('#banner')).trim());
    check(`${w}: no page error`, !h.errs.length, h.errs.slice(0, 2)); await h.browser.close();
  }
})().catch(e => { console.error(e); process.exit(1); });
