/* Age rule (Kyle 18 Dec 12:23): 13+; 13 to 17 need permission from a parent, guardian or supervisor. */
const { open, check } = require('../lib.js');
(async () => {
  // a person who joined before the rule: one check, full screen
  let h = await open({ now: '2026-12-18T09:00:00', settings: { ageOk: null } });
  const shown = () => h.page.evaluate(() => !!document.getElementById('agegate'));
  check('the age check shows when no answer is kept', await shown());
  await h.page.click('#agegate [data-age=u13]');
  check('under 13: a stop message and no Continue', await h.page.evaluate(() => /13 and over, so you cannot use it yet/.test(document.getElementById('agegate').innerText) && !document.querySelector('#agegate [data-age=go]')));
  await h.page.click('#agegate [data-age=teen]');
  check('13 to 17: Continue stays off until permission is ticked', await h.page.evaluate(() => document.querySelector('#agegate [data-age=go]').disabled));
  await h.page.click('#agegate [data-age=guard]');
  check('after the tick Continue is on', await h.page.evaluate(() => !document.querySelector('#agegate [data-age=go]').disabled));
  await h.page.click('#agegate [data-age=go]');
  check('the check closes and the answer is kept', !(await shown()) && await h.ev('settings.ageOk.band === "teen" && settings.ageOk.guardian === true'));
  await h.ev('render()'); check('it does not come back', !(await shown()));
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();

  // an adult answers once
  h = await open({ now: '2026-12-18T09:00:00', settings: { ageOk: null } });
  await h.page.click('#agegate [data-age=adult]'); await h.page.click('#agegate [data-age=go]');
  check('18 or over: no permission needed', await h.ev('settings.ageOk.band === "adult" && !document.getElementById("agegate")'));
  await h.browser.close();

  // someone who already answered never sees it
  h = await open({ now: '2026-12-18T09:00:00' });
  check('a kept answer skips the check', !(await h.page.evaluate(() => !!document.getElementById('agegate'))));
  // onboarding: the wheel starts at 13 and under 18 needs the tick
  await h.ev('ls.set("gl.onboarded", false); showOnboarding(); ob.step = OB.indexOf("age"); obShow(true); obWheel("age", 15)');
  await h.page.waitForTimeout(300);
  check('onboarding under 18: Continue is off', await h.page.evaluate(() => document.getElementById('obGo').disabled));
  check('the permission tick shows', await h.page.evaluate(() => !document.getElementById('obGuard').hidden));
  await h.page.click('[data-ob=guard]');
  check('after the tick Continue is on', await h.page.evaluate(() => !document.getElementById('obGo').disabled));
  check('the age wheel starts at 13', await h.ev('AGE_MIN === 13 && /\\b13\\b/.test(document.getElementById("wh_age").innerText) && !/\\b12\\b/.test(document.getElementById("wh_age").innerText)'));
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})();
