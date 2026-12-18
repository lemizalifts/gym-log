/* SC17: sign out asks Google to revoke the token. */
const { open, check } = require('../lib.js');
(async () => {
  const h = await open({ token: true, hash: '#me' }); const got = [];
  await h.page.context().route(/oauth2\.googleapis\.com\/revoke/, r => { got.push(r.request().postData()); r.fulfill({ status: 200, body: '' }); });
  await h.ev('revokeToken()'); await h.page.waitForTimeout(300);
  check('revoke is sent with the token', got.length === 1 && got[0] === 'token=t', got);
  got.length = 0; await h.ev('ls.del(AUTH); revokeToken()'); await h.page.waitForTimeout(200);
  check('no call when there is no token', got.length === 0, got);
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})();
