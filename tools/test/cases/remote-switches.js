/* BS94: switches.json turns a feature off on every phone; a missing file leaves everything on. */
const { open, check } = require('../lib.js');
(async () => {
  let h = await open({ hash: '#me' });
  await h.ev('loadSwitches()'); await h.page.waitForTimeout(300);
  check('the shipped switches.json turns nothing off', JSON.parse(await h.ev('JSON.stringify([featOn("effects"), featOn("sheetCheck"), featOn("practice")])')).every(Boolean));
  await h.page.route(/switches\.json/, r => r.fulfill({ status: 200, contentType: 'application/json', body: '{"off":["sheetCheck","effects"]}' }));
  await h.ev('loadSwitches().then(() => render())'); await h.page.waitForTimeout(400);
  check('a switched-off feature is gone', JSON.parse(await h.ev('JSON.stringify([featOn("sheetCheck"), featOn("effects"), featOn("practice")])')).join() === 'false,false,true');
  check('Me no longer shows the sheet check', await h.page.evaluate(() => !document.querySelector('#ms-sheetchk')));
  check('the last good file is kept on the phone', JSON.parse(await h.ev('JSON.stringify(ls.get("gl.switches"))')).sheetCheck === false);
  await h.page.unroute(/switches\.json/); await h.page.route(/switches\.json/, r => r.fulfill({ status: 404, body: '' }));
  await h.ev('loadSwitches()'); await h.page.waitForTimeout(300);
  check('a missing file keeps the last good switches (no crash)', JSON.parse(await h.ev('featOn("sheetCheck")')) === false);
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})();
