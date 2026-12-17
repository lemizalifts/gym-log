/* SC5: "Sign out and clear" removes this phone's settings, queue and data; it asks first when changes still wait. */
const { open, check } = require('../lib.js');
(async () => {
  const h = await open({ token: true, hash: '#me', settings: { name: 'Kyle' }, mode: 'offline' });
  await h.page.context().route(/oauth2\.googleapis\.com/, r => r.fulfill({ status: 200, body: '' }));
  check('Me shows the clear button', await h.page.evaluate(() => !!document.querySelector('[data-act="signoutall"]')));
  await h.ev('queue.push({ data: [{ range: "Log!H5", values: [["1"]] }], t: 1 }); ls.set("gl.queue", queue)');
  let asked = ''; h.page.once('dialog', d => { asked = d.message(); d.dismiss(); });
  await h.ev('signOutAll()'); await h.page.waitForTimeout(400);
  check('with a waiting change it asks first and names the count', /1 change is not in your sheet yet/.test(asked), asked);
  check('saying no keeps everything', await h.page.evaluate(() => !!localStorage.getItem('gl.settings') && !!localStorage.getItem('gl.queue')));
  h.page.once('dialog', d => d.accept());
  await h.ev('signOutAll()').catch(() => {}); await h.page.waitForTimeout(1200);
  const left = await h.page.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith('gl.') && !['gl.settings'].includes(k)));
  const st = await h.page.evaluate(() => JSON.parse(localStorage.getItem('gl.settings') || '{}'));
  check('after yes: no name, no queue, no token, no cache on the phone', !st.name && !left.some(k => /queue|auth|cache|email/.test(k)), { left, st });
  await h.browser.close();
})();
