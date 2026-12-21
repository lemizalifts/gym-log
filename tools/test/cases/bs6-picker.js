/* BS6: drive.file only + Google Picker. The real Picker cannot load here, so a stub stands in for google.picker. */
const fs = require('fs'), path = require('path'), { open, check } = require('../lib.js');
const STUB = `window.google = { picker: {
  ViewId: { SPREADSHEETS: 'ss' }, DocsViewMode: { LIST: 'list' }, Action: { PICKED: 'picked', CANCEL: 'cancel' },
  DocsView: class { constructor() { window.__pv = { ids: '' }; } setMode() { return this; } setFileIds(i) { window.__pv.ids = i; return this; } setMimeTypes(m) { window.__pv.mimes = m; return this; } setOwnedByMe() { return this; } },
  DocsUploadView: class { constructor() { window.__up = true; } },
  PickerBuilder: class { constructor() { this.o = { views: 0 }; } addView() { this.o.views++; return this; } setSelectableMimeTypes(m) { this.o.sel = m; return this; } setOAuthToken(t) { this.o.t = t; return this; } setDeveloperKey(k) { this.o.k = k; return this; }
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
  check('setup says what to do when Google says "no access" (browser blocks Google sign-in in the frame)', await h.page.evaluate(() => /Enhanced Tracking Protection/i.test((document.querySelector('.pktip') || {}).innerText || '')));
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();

  // picking a sheet the app made opens it as it is: no "Copying" step and no reading of its tabs
  h = await open({ now: '2026-12-18T09:00:00', token: true });
  const tabs = JSON.parse(await h.ev('fetch("template.json").then(r => r.json()).then(t => JSON.stringify(t.sheets.map(s => s.properties.title)))'));
  let tabReads = 0;
  await h.page.context().route(/sheets\.googleapis\.com\/v4\/spreadsheets\/gn/, r => { const u = r.request().url();
    if (/values:batchGet/.test(u)) { tabReads++; return r.fulfill({ status: 200, contentType: 'application/json', body: '{"valueRanges":[]}' }); }
    if (/fields=sheets\.properties/.test(u)) return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ sheets: [...tabs, 'My old plan'].map((t, k) => ({ properties: { title: t, sheetId: k } })) }) });
    return r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }); });
  await h.ev('settings.sheetId = ""; settings.sheetFrom = ""; saveSettings(); showSheetSetup()');
  await h.page.evaluate(STUB); await h.ev('window.__pick = "gn"; sessionStorage.said = "[]"; const _ss = setupSay; setupSay = (t, r) => { sessionStorage.said = JSON.stringify([...JSON.parse(sessionStorage.said), t]); _ss(t, r); }');
  await Promise.all([h.page.waitForNavigation(), h.page.click('[data-act=usesheet]')]); await h.page.waitForTimeout(500);
  const st = await h.page.evaluate(() => { const g = JSON.parse(localStorage.getItem('gl.settings') || '{}'); return { id: g.sheetId, ready: g.sheetReady, onb: localStorage.getItem('gl.onboarded'), said: JSON.parse(sessionStorage.said || '[]') }; });
  check('an app-made sheet is opened as it is', st.id === 'gn' && st.ready === true, st);
  check('a returning user skips onboarding', !!st.onb && st.onb !== '0', st.onb);
  check('no "Copying your old sets" and no tab import for it', !st.said.some(t => /Copying/.test(t)) && tabReads === 0, { said: st.said, tabReads });
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})();
