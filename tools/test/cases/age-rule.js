/* Age rule (Kyle 18 Dec 12:23): 13+; 13 to 17 need permission from a parent, guardian or supervisor.
   SG8 (Kyle 20 Dec): the app keeps a birth date, so a 17-year-old becomes 18 on the right day. */
const { open, check } = require('../lib.js');
(async () => {
  // a person who joined before the rule: one check, full screen
  let h = await open({ now: '2026-12-18T09:00:00', settings: { ageOk: null } });
  const shown = () => h.page.evaluate(() => !!document.getElementById('agegate'));
  check('the age check shows when no answer is kept', await shown());
  await h.page.click('#agegate [data-age=u13]');
  check('under 13: a stop message and no Continue', await h.page.evaluate(() => /13 and over, so you cannot use it yet/.test(document.getElementById('agegate').innerText) && !document.querySelector('#agegate [data-age=go]')));
  await h.page.click('#agegate [data-age=teen]');
  const dob = async v => { await h.page.fill('#ageDob', v); await h.page.dispatchEvent('#ageDob', 'change'); await h.page.waitForTimeout(150); };
  const goOff = () => h.page.evaluate(() => document.querySelector('#agegate [data-age=go]').disabled);
  check('13 to 17: Continue stays off until permission is ticked', await goOff());
  await dob('2011-05-01');
  check('13 to 17: the birth date shows with the reason, Continue still off', await goOff() && await h.page.evaluate(() => /extra rules for under-18s/.test(document.getElementById('agegate').innerText)));
  await h.page.click('#agegate [data-age=guard]');
  check('after the tick Continue is on', await h.page.evaluate(() => !document.querySelector('#agegate [data-age=go]').disabled));
  await h.page.click('#agegate [data-age=go]');
  check('the check closes and the answer is kept', !(await shown()) && await h.ev('settings.ageOk.band === "teen" && settings.ageOk.guardian === true && settings.dob === "2011-05-01" && settings.age === 15'));
  await h.ev('render()'); check('it does not come back', !(await shown()));
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();

  // an adult answers once
  h = await open({ now: '2026-12-18T09:00:00', settings: { ageOk: null } });
  await h.page.click('#agegate [data-age=adult]'); await h.page.click('#agegate [data-age=go]');
  check('18 or over: no permission needed', await h.ev('settings.ageOk.band === "adult" && !document.getElementById("agegate")'));
  await h.browser.close();

  // SG8: a 13-17 answer from before 20 Dec has no birth date: asked once
  h = await open({ now: '2026-12-18T09:00:00', settings: { age: 16, ageOk: { band: 'teen', guardian: true, at: '2026-12-18' } } });
  check('SG8: a teen with no birth date is asked for it', await h.page.evaluate(() => !!document.getElementById('ageDob')));
  await h.page.fill('#ageDob', '2010-03-02'); await h.page.dispatchEvent('#ageDob', 'change'); await h.page.waitForTimeout(150);
  check('SG8: the kept permission tick carries over', await h.page.evaluate(() => !document.querySelector('#agegate [data-age=go]').disabled));
  await h.page.click('#agegate [data-age=go]');
  check('SG8: the date is kept and the check closes', !(await shown()) && await h.ev('settings.dob === "2010-03-02" && isTeen()'));
  await h.browser.close();
  // SG8: 17 on Friday, 18 on Monday: the app counts it
  const born = { dob: '2008-12-20', age: 17, ageOk: { band: 'teen', guardian: true, at: '2026-12-01' } };
  h = await open({ now: '2026-12-18T09:00:00', settings: born });
  check('SG8: two days before the 18th birthday: still under 18', await h.ev('isTeen() && ageNow() === 17'));
  await h.browser.close();
  h = await open({ now: '2026-12-21T09:00:00', settings: born });
  check('SG8: the day after: 18, the 13-17 answer becomes adult, no age check', await h.ev('!isTeen() && ageNow() === 18 && settings.age === 18 && settings.ageOk.band === "adult"') && !(await shown()));
  await h.ev('(location.hash = "#me", 1)'); await h.page.waitForTimeout(600);
  check('SG8: Me shows the birth date', await h.ev('document.querySelector("#view [data-set=dob]")?.value === "2008-12-20"'));
  await h.browser.close();
  // SG8: an adult answer, then an under-18 birth date in Me: the permission check opens
  h = await open({ now: '2026-12-20T09:00:00', hash: '#me', settings: { age: 30 } }); await h.page.waitForTimeout(500);
  await h.ev(`(() => { const i = document.querySelector('#view [data-set="dob"]'); i.value = "2011-06-01"; i.dispatchEvent(new Event("change", { bubbles: true })); return 1; })()`); await h.page.waitForTimeout(300);
  check('SG8: an under-18 date in Me asks for permission', await shown() && await h.ev('settings.ageOk.band === "teen" && !settings.ageOk.guardian && isTeen()'));
  await h.browser.close();

  // SG8 (card option B): an adult with no birth date is asked once on Today
  h = await open({ now: '2026-12-20T09:00:00', hash: '#today', ls: { 'gl.dobAsked': 0 } }); await h.page.waitForTimeout(600);
  const dl = () => h.page.evaluate(() => !!document.querySelector('#view .dobline'));
  check('SG8: Today asks an adult with no birth date', await dl());
  await h.page.evaluate(() => { const i = document.getElementById('dobIn'); i.value = '1990-04-02'; i.dispatchEvent(new Event('change', { bubbles: true })); }); await h.page.waitForTimeout(400);
  check('SG8: the date is kept and the line goes', !(await dl()) && await h.ev('settings.dob === "1990-04-02" && ageNow() === 36'));
  await h.browser.close();
  h = await open({ now: '2026-12-20T09:00:00', hash: '#today', ls: { 'gl.dobAsked': 0 } }); await h.page.waitForTimeout(600);
  await h.page.click('#view .dobline [data-dobx]'); await h.page.waitForTimeout(300); await h.ev('render()');
  check('SG8: closing it counts as the answer', !(await dl()) && !(await h.ev('settings.dob')));
  check('SG8: no errors on Today', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
  h = await open({ now: '2026-12-20T09:00:00', hash: '#today', ls: { 'gl.dobAsked': 0 }, settings: { dob: '1990-04-02' } }); await h.page.waitForTimeout(600);
  check('SG8: a kept birth date: no line', !(await dl())); await h.browser.close();

  // someone who already answered never sees it
  h = await open({ now: '2026-12-18T09:00:00' });
  check('a kept answer skips the check', !(await h.page.evaluate(() => !!document.getElementById('agegate'))));
  // onboarding: birth date wheels (SG8); the year wheel ends at 13 years ago; under 18 needs the tick
  await h.ob('ls.set("gl.onboarded", false); obApi.showOnboarding(); ob.step = OB.indexOf("age"); obShow(true); 1');
  await h.page.waitForTimeout(300);
  await h.page.evaluate(() => { const w = document.getElementById("wh_by"), it = [...w.querySelectorAll(".wi")]; w.scrollTop = it.findIndex(x => x.textContent === "2011") * 44; });
  await h.page.waitForTimeout(300);
  check('onboarding under 18: Continue is off', await h.page.evaluate(() => document.getElementById('obGo').disabled));
  check('the permission tick shows', await h.page.evaluate(() => !document.getElementById('obGuard').hidden));
  await h.page.click('[data-ob=guard]');
  check('after the tick Continue is on', await h.page.evaluate(() => !document.getElementById('obGo').disabled));
  check('born 2011: age 15 and the date kept', await h.ev('ob.age === 15 && /^2011-/.test(ob.dob)'), await h.ev('ob.dob'));
  check('the year wheel ends at 13 years ago', await h.ev('AGE_MIN === 13 && /\\b2013\\b/.test(document.getElementById("wh_by").innerText) && !/\\b2014\\b/.test(document.getElementById("wh_by").innerText)'));
  check('the reason shows on the page', await h.page.evaluate(() => /extra rules for under-18s/.test(document.getElementById('onboard').innerText)));
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})();
