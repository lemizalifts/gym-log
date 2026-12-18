/* BS6: drive.file only + Google Picker. The real Picker cannot load here, so a stub stands in for google.picker. */
const fs = require('fs'), path = require('path'), { open, check } = require('../lib.js');
const STUB = `window.google = { picker: {
  ViewId: { SPREADSHEETS: 'ss' }, DocsViewMode: { LIST: 'list' }, Action: { PICKED: 'picked', CANCEL: 'cancel' },
  DocsView: class { constructor() { window.__pv = { ids: '' }; } setMode() { return this; } setFileIds(i) { window.__pv.ids = i; return this; } },
  PickerBuilder: class { constructor() { this.o = {}; } addView() { return this; } setOAuthToken(t) { this.o.t = t; return this; } setDeveloperKey(k) { this.o.k = k; return this; }
    setAppId(a) { this.o.a = a; return this; } setTitle(t) { this.o.title = t; return this; } setCallback(c) { this.c = c; return this; }
    build() { window.__pb = this.o; const c = this.c; return { setVisible: () => setTimeout(() => c(window.__pick ? { action: 'picked', docs: [{ id: window.__pick }] } : { action: 'cancel' }), 10) }; } } } };`;
(async () => {
  const root = path.join(__dirname, '../../..'), js = fs.readFileSync(path.join(root, 'app.js'), 'utf8'), html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  check('sign-in asks only for drive.file', /scope: "openid email " \+ FILE_SCOPE, state/.test(js) && !/auth\/spreadsheets/.test(js) && !/include_granted_scopes/.test(js));
  check('the security policy allows only the Picker script and frame', /script-src 'self' https:\/\/apis\.google\.com;/.test(html) && /frame-src [^;]*https:\/\/docs\.google\.com/.test(html));

  // the sheet cannot be opened any more (not picked yet): a banner asks to pick it
  let h = await open({ now: '2026-12-18T09:00:00', token: true });
  await h.page.context().route(/sheets\.googleapis\.com\/v4\/spreadsheets\/x(\/|\?|$)/, r => r.request().method() === 'GET' ? r.fulfill({ status: 404, contentType: 'application/json', body: '{"error":{"message":"Requested entity was not found."}}' }) : r.fulfill({ status: 200, body: '{}' }));
  await h.ev('refresh(true)'); await h.page.waitForTimeout(300);
  let ban = await h.page.evaluate(() => document.getElementById('banner').innerText);
  check('a 404 shows "Pick my sheet"', /Pick my sheet/i.test(ban), ban.slice(0, 120));
  // picking a different sheet keeps the banner
  await h.page.evaluate(STUB); await h.ev('window.__pick = "other"');
  await h.page.click('[data-act=repick]'); await h.page.waitForTimeout(200);
  check('the Picker opens on the current sheet', await h.ev('window.__pv.ids === "x" && window.__pb.k === CFG.pickerKey && window.__pb.a === "540297267904"'));
  ban = await h.page.evaluate(() => document.getElementById('banner').innerText);
  check('a different sheet is refused', /different sheet/i.test(ban), ban.slice(0, 120));
  // picking the right one clears it
  await h.page.context().unroute(/sheets\.googleapis\.com\/v4\/spreadsheets\/x(\/|\?|$)/);
  await h.ev('window.__pick = "x"'); await h.page.click('[data-act=repick]'); await h.page.waitForTimeout(400);
  check('the same sheet clears the banner', !/Pick my sheet/i.test(await h.page.evaluate(() => document.getElementById('banner').innerText)));
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();

  // the demo library falls back to the public text copy
  h = await open({ now: '2026-12-18T09:00:00', token: true });
  await h.page.context().route(/sheets\.googleapis\.com\/v4\/spreadsheets\/1PhV47/, r => r.fulfill({ status: 403, contentType: 'application/json', body: '{"error":{"message":"The caller does not have permission"}}' }));
  await h.page.context().route(/docs\.google\.com\/spreadsheets\/d\/1PhV47.*gviz/, r => r.fulfill({ status: 200, contentType: 'text/csv', body: '"Owner","Exercise","Machine","Tier","Clip"\n"GN","Bench press","","Setup","https://drive.google.com/file/d/abcdefghijklmnopqrstuvwxyz123/view"\n' }));
  await h.ev('demoLibLoad(true)'); await h.page.waitForTimeout(300);
  const rows = JSON.parse(await h.ev('JSON.stringify(demoLib.rows)'));
  check('public library rows load with no edit rights', rows.length === 1 && rows[0].row === 0 && rows[0].clip === 'abcdefghijklmnopqrstuvwxyz123', rows);
  // first-time setup offers the Picker, not a pasted link
  await h.ev('showSheetSetup()');
  check('setup has "Pick my sheet" and no link box', await h.page.evaluate(() => !!document.querySelector('[data-act=usesheet]') && /Pick my sheet/i.test(document.querySelector('[data-act=usesheet]').innerText) && !document.getElementById('sheetLink')));
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})();
