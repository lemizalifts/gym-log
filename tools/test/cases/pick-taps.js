/* claude-build-520: (1) Today's closed "Food and day" line names only boxes the person has (no steps or strain without a
   wearable, calm mode too). (2) Setup "Pick my sheet": fast taps open one Google file window until it closes or fails, and
   a part sheet (no app tabs) gets the app's tabs once. A stand-in replaces Google's file window; it stays open until the
   test closes it. */
const { open, check } = require('../lib.js');
const STUB = `window.__cbs = []; window.google = { picker: {
  ViewId: { SPREADSHEETS: 'ss' }, DocsViewMode: { LIST: 'list' }, Action: { PICKED: 'picked', CANCEL: 'cancel', ERROR: 'error' },
  DocsView: class { setMode() { return this; } setFileIds() { return this; } setMimeTypes() { return this; } setOwnedByMe() { return this; } },
  DocsUploadView: class {},
  PickerBuilder: class { addView() { return this; } setSelectableMimeTypes() { return this; } setOAuthToken() { return this; } setDeveloperKey() { return this; }
    setAppId() { return this; } setTitle() { return this; } setCallback(c) { this.c = c; return this; }
    build() { const c = this.c; return { setVisible: () => window.__cbs.push(c) }; } } } };`;
const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
(async () => {
  // 1. the closed "Food and day" line
  let h = await open({ now: '2026-12-18T20:00:00', token: true });
  const sub = async (src, calm) => { await h.ev(`settings.source = ${JSON.stringify(src)}; settings.calm = ${calm}; render()`); await h.page.waitForTimeout(150);
    return h.page.evaluate(() => (document.querySelector('[data-sec=day] summary .sub') || {}).innerText || ''); };
  for (const calm of [false, true]) {
    const none = await sub('None', calm), w = await sub('Whoop', calm);
    check(`no wearable${calm ? ', calm mode' : ''}: the Food and day line has no steps or strain`, none && !/steps|strain/i.test(none), none);
    check(`wearable${calm ? ', calm mode' : ''}: the Food and day line is there`, !!w, w);
  }
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();

  // 2. fast taps on "Pick my sheet"
  h = await open({ now: '2026-12-18T09:00:00', token: true });
  let addTabs = 0, newFiles = 0;
  await h.page.context().route(/googleapis\.com\/drive\/v3\/files\/xl\/copy/, r => r.fulfill({ status: 500, contentType: 'application/json', body: '{}' }));
  await h.page.context().route(/sheets\.googleapis\.com\/v4\/spreadsheets(\/part|\?|$)/, r => { const q = r.request(), u = q.url();
    if (q.method() === 'POST' && /spreadsheets(\?|$)/.test(u)) { newFiles++; return r.fulfill({ status: 200, contentType: 'application/json', body: '{"spreadsheetId":"made"}' }); }
    if (/fields=sheets\.properties/.test(u)) return r.fulfill({ status: 200, contentType: 'application/json', body: '{"sheets":[{"properties":{"title":"My plan","sheetId":0}}]}' });
    if (q.method() === 'POST' && /addSheet/.test(q.postData() || '')) { addTabs++; const n = JSON.parse(q.postData()).requests.length;
      return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ replies: Array.from({ length: n }, (_, k) => ({ addSheet: { properties: { sheetId: k + 1 } } })) }) }); }
    if (/values/.test(u) && q.method() === 'GET') return r.fulfill({ status: 200, contentType: 'application/json', body: '{"valueRanges":[],"values":[]}' });
    return r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }); });
  await h.ev('settings.sheetId = ""; settings.sheetFrom = ""; saveSettings(); showSheetSetup()');
  await h.page.evaluate(STUB);
  const tap5 = () => h.page.evaluate(() => { for (let k = 0; k < 5; k++) document.querySelector('[data-act=usesheet]').click(); });
  const wins = () => h.page.evaluate(() => window.__cbs.length);
  // every window still open gets the same answer, so on main each extra window runs the setup again
  const close = d => h.page.evaluate(d => { const c = window.__cbs.slice(window.__done || 0); window.__done = window.__cbs.length; c.forEach(f => f(d)); }, d);
  await tap5(); await h.page.waitForTimeout(300);
  let n = await wins(); check('5 fast taps open 1 file window', n === 1, n);
  await close({ action: 'cancel' }); await h.page.waitForTimeout(100);
  await h.page.dblclick('[data-act=usesheet]'); await h.page.waitForTimeout(300);
  check('after the window is closed, a double tap opens 1 more window', await wins() - n === 1, await wins() - n); n = await wins();
  await close({ action: 'picked', docs: [{ id: 'xl', mimeType: XLSX, name: 'Plan.xlsx' }] }); await h.page.waitForTimeout(500);
  check('a failed pick says so', /could not convert/i.test(await h.page.evaluate(() => (document.querySelector('.splash .msg') || {}).innerText || '')));
  await tap5(); await h.page.waitForTimeout(300);
  check('after a failed pick, 5 fast taps open 1 more window', await wins() - n === 1, await wins() - n);
  n = await wins(); await close({ action: 'error' }); await h.page.waitForTimeout(100);
  check('Google reports an error: the app says so', /did not open/i.test(await h.page.evaluate(() => (document.querySelector('.splash .msg') || {}).innerText || '')));
  await tap5(); await h.page.waitForTimeout(300);
  check('after an error in the window, 5 fast taps open 1 more window', await wins() - n === 1, await wins() - n); n = await wins();
  await h.page.waitForTimeout(2200); await tap5(); await h.page.waitForTimeout(300);
  check('a window that never answers: 2 s later the button works again', await wins() - n === 1, await wins() - n);
  // now 2 windows are open and both get the same file: the setup below must still run once
  await Promise.all([h.page.waitForNavigation({ timeout: 20000 }).catch(() => {}), close({ action: 'picked', docs: [{ id: 'part', mimeType: 'application/vnd.google-apps.spreadsheet' }] })]);
  await h.page.waitForTimeout(1500);
  await h.page.waitForTimeout(300);
  const st = await h.page.evaluate(() => JSON.parse(localStorage.getItem('gl.settings') || '{}'));
  check('a part sheet gets the app tabs once and no new file', addTabs === 1 && newFiles === 0, { addTabs, newFiles });
  check('the part sheet is the sheet', st.sheetId === 'part' && st.sheetReady === true, { id: st.sheetId, ready: st.sheetReady });
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();

  // 3. no signal: Google's file window cannot load; the tap fails with a message and the next tap tries again
  h = await open({ now: '2026-12-18T09:00:00', token: true });
  let loads = 0; await h.page.context().route(/apis\.google\.com\/js\/api\.js/, r => { loads++; r.abort(); });
  await h.ev('settings.sheetId = ""; settings.sheetFrom = ""; saveSettings(); showSheetSetup()');
  await tap5(); await h.page.waitForTimeout(800);
  check('no signal: 5 fast taps ask for the file window once and say why it failed', loads === 1 && /did not load/i.test(await h.page.evaluate(() => (document.querySelector('.splash .msg') || {}).innerText || '')), loads);
  await h.page.click('[data-act=usesheet]'); await h.page.waitForTimeout(800);
  check('no signal: the next tap tries again', loads === 2, loads);
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})().catch(e => { console.error(e); process.exit(1); });
