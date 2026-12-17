/* BS55: opt-in error reports go to the feedback form as "Error report", with no name; off by default; 3 a day at most. */
const { open, check } = require('../lib.js');
(async () => {
  const h = await open({ hash: '#me', settings: { sheetMode: 'own', name: 'Kyle' } }); const sent = [];
  await h.page.context().route(/docs\.google\.com\/forms/, r => { sent.push(r.request().postData()); r.fulfill({ status: 200, body: '' }); });
  await h.ev('errReport("Boom", "at x (http://gn.test/app.js:12:3)")'); await h.page.waitForTimeout(200);
  check('off by default: nothing is sent', sent.length === 0, sent.length);
  check('Me offers the setting', await h.page.evaluate(() => !!document.querySelector('[data-set="errReports"]')));
  await h.ev('settings.errReports = "1"; errReport("Boom", "at x (http://gn.test/app.js:12:3)"); errReport("Boom", "")'); await h.page.waitForTimeout(300);
  const b = decodeURIComponent((sent[0] || '').replace(/\+/g, ' '));
  check('on: one report with the message, file:line and kind, sent once', sent.length === 1 && /Error report/.test(b) && /Boom \(at app\.js:12:3\)/.test(b), b.slice(0, 300));
  check('no name in the report', !/Kyle/.test(b));
  await h.ev('errReport("A"); errReport("B"); errReport("C")'); await h.page.waitForTimeout(300);
  check('at most 3 a day', sent.length === 3, sent.length);
  await h.browser.close();
})();
