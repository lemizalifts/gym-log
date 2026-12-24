/* BS97: one quiet line on Today when the privacy page changed; it goes once read or closed. BS96: 12 months on the page. */
const { open, check } = require('../lib.js'); const fs = require('fs'), path = require('path');
(async () => {
  const pv = fs.readFileSync(path.join(__dirname, '..', '..', '..', 'privacy.html'), 'utf8');
  check("the privacy page says feedback is kept 12 months and how to ask for deletion", /kept for 12 months/.test(pv) && /ask to see or delete your feedback/.test(pv));
  check('the privacy page names the App settings tab and Sign out and clear', /App settings/.test(pv) && /Sign out and clear/.test(pv));
  check('the privacy page gives the contact address', /mailto:lemizalifts@gmail\.com/.test(pv) && !/support email/.test(pv));
  const h = await open({ hash: '#today' });
  check('Today shows the line to a person who was here before', await h.page.evaluate(() => /privacy page (changed|updated)/i.test(document.querySelector('.privline')?.innerText || '')));   // spec change 21 Dec (look A): the phone card says "updated"
  await h.page.evaluate(() => document.querySelector('.privline .x').click()); await h.page.waitForTimeout(300);
  check('closing it hides it for good', await h.page.evaluate(() => !document.querySelector('.privline')) && JSON.parse(await h.ev('JSON.stringify(ls.get("gl.privacySeen"))')) === await h.ev('PRIVACY_AT'));   // spec change 20 Dec (SG8): the date follows PRIVACY_AT
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})();
