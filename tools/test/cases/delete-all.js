/* SC24: Delete my data asks for a typed DELETE, exports first, deletes only the app's own tabs, revokes, clears the phone. */
const { open, check } = require('../lib.js');
const run = async (head, want, what) => {
  const h = await open({ token: true, hash: '#me', settings: { name: 'Kyle' } }); const req = []; let revoked = 0;
  await h.page.context().route(/googleapis\.com/, r => { const q = r.request(), u = q.url();
    if (/revoke/.test(u)) { revoked++; return r.fulfill({ status: 200, body: '' }); }
    if (q.method() === 'GET' && /fields=sheets/.test(u)) return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ sheets: [['Log', 1], ['App settings', 7], ['Gyms', 8], ['Daily', 3], ['Cards', 9]].map(([title, sheetId]) => ({ properties: { title, sheetId, gridProperties: { columnCount: 10 } } })) }) });
    if (/values:batchGet/.test(u) && /Cards/.test(decodeURIComponent(u))) return head ? r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ valueRanges: [{ values: [head] }] }) }) : r.abort();
    if (q.method() === 'POST') { req.push(q.postData()); return r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }); }
    r.abort(); });
  h.page.once('dialog', d => d.accept('no'));
  check('anything but DELETE stops it', JSON.parse(await h.ev('deleteAll()')) === false && revoked === 0);
  h.page.on('dialog', d => d.type() === 'prompt' ? d.accept('delete') : d.accept());
  const dl = h.page.waitForEvent('download', { timeout: 8000 });
  await h.ev('deleteAll()').catch(() => {}); const f = await dl.catch(() => null); await h.page.waitForTimeout(1200);
  check('an export is downloaded first', f && /gym-nut-export/.test(f.suggestedFilename()));
  const del = req.map(x => JSON.parse(x)).flatMap(x => x.requests || []).map(r => r.deleteSheet && r.deleteSheet.sheetId).filter(Boolean);
  check('only the app tabs are deleted: ' + what, del.sort().join() === want, del);
  check('access is revoked', revoked === 1, revoked);
  check('the phone is cleared', await h.page.evaluate(() => !localStorage.getItem('gl.auth') && !(JSON.parse(localStorage.getItem('gl.settings') || '{}').name)));
  await h.browser.close();
};
(async () => {
  await run(['Card', 'Locked at', 'Session date'], '7,8,9', "the app's own Cards tab goes too");
  await run(['Card', 'Year', 'Value'], '7,8', 'a Cards tab of their own stays');
  await run(null, '7,8', 'a Cards tab that cannot be read stays');
})();
