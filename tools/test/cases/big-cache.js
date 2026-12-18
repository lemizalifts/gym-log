/* SC16: a sheet copy over 3.5 MB moves to IndexedDB and is read back on the next open. */
const { open, check } = require('../lib.js');
(async () => {
  const h = await open({ hash: '#today' });
  check('a normal copy stays in localStorage', await h.page.evaluate(() => !!localStorage.getItem('gl.cache') && !localStorage.getItem('gl.cacheIdb')));
  await h.ev('D.pad = "x".repeat(2e6); ls.set("gl.cache", D)'); await h.page.waitForTimeout(500);
  check('a big copy leaves localStorage and is marked', await h.page.evaluate(() => !localStorage.getItem('gl.cache') && localStorage.getItem('gl.cacheIdb') === '1'));
  await h.page.reload(); await h.page.waitForTimeout(1200);
  const n = JSON.parse(await h.ev('JSON.stringify([D && D.log && D.log.length, D && D.pad && D.pad.length])'));
  check('after a reload the copy is read back from IndexedDB', n[0] > 10 && n[1] === 2e6, n);
  check('screens still render', await h.page.evaluate(() => document.querySelector('main, #app, body').innerText.length > 50));
  await h.ev('ls.del("gl.cache")'); await h.page.waitForTimeout(300);
  check('deleting the copy clears the mark', await h.page.evaluate(() => !localStorage.getItem('gl.cacheIdb')));
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})();
