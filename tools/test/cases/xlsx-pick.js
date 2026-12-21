/* An Excel file picked at first setup: the app copies it as a new Google Sheet (Drive files.copy with the Google Sheets
   type) and sets up that copy. The Excel file itself is not opened with the Sheets API. */
const fs = require('fs'), path = require('path'), { open, check } = require('../lib.js');
const STUB = fs.readFileSync(path.join(__dirname, 'bs6-picker.js'), 'utf8').match(/const STUB = `([\s\S]*?)`;/)[1]
  .replace("docs: [{ id: window.__pick }]", "docs: [{ id: window.__pick, mimeType: window.__mime, name: 'Workout Plan.xlsx' }]");
const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
(async () => {
  // 1. convert works: the copy id becomes the sheet
  let h = await open({ now: '2026-12-18T09:00:00', token: true });
  const tabs = JSON.parse(await h.ev('fetch("template.json").then(r => r.json()).then(t => JSON.stringify(t.sheets.map(s => s.properties.title)))'));
  let xlCalls = 0, copyBody = null;
  await h.page.context().route(/sheets\.googleapis\.com\/v4\/spreadsheets\/xl(\/|\?|$)/, r => { xlCalls++; r.fulfill({ status: 400, contentType: 'application/json', body: '{"error":{"message":"This operation is not supported for this document"}}' }); });
  await h.page.context().route(/googleapis\.com\/drive\/v3\/files\/xl\/copy/, r => { copyBody = JSON.parse(r.request().postData() || '{}');
    r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'gnxl', mimeType: 'application/vnd.google-apps.spreadsheet' }) }); });
  await h.page.context().route(/sheets\.googleapis\.com\/v4\/spreadsheets\/gnxl/, r => { const u = r.request().url();
    if (/values:batchGet/.test(u)) return r.fulfill({ status: 200, contentType: 'application/json', body: '{"valueRanges":[]}' });
    if (/fields=sheets\.properties/.test(u)) return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ sheets: [...tabs].map((t, k) => ({ properties: { title: t, sheetId: k } })) }) });
    return r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }); });
  await h.ev('settings.sheetId = ""; settings.sheetFrom = ""; saveSettings(); showSheetSetup()');
  check('setup says an Excel file works', await h.page.evaluate(() => (t => /Excel/.test(t) && /copied as a new Google Sheet/i.test(t))(document.querySelector('.splash').innerText)));
  await h.page.evaluate(STUB); await h.ev(`window.__pick = "xl"; window.__mime = "${XLSX}"; sessionStorage.said = "[]"; const _ss = setupSay; setupSay = (t, r) => { sessionStorage.said = JSON.stringify([...JSON.parse(sessionStorage.said), t]); _ss(t, r); }`);
  await Promise.all([h.page.waitForNavigation(), h.page.click('[data-act=usesheet]')]); await h.page.waitForTimeout(500);
  const st = await h.page.evaluate(() => { const g = JSON.parse(localStorage.getItem('gl.settings') || '{}'); return { id: g.sheetId, from: g.sheetFrom, said: JSON.parse(sessionStorage.said || '[]') }; });
  check('Drive is asked for a Google Sheets copy with a clear name', copyBody && copyBody.mimeType === 'application/vnd.google-apps.spreadsheet' && copyBody.name === 'Workout Plan (Gym Nut)', copyBody);
  check('the user sees "Converting your Excel file"', st.said.some(t => /Converting your Excel file/.test(t)), st.said);
  check('the copy becomes the sheet', st.id === 'gnxl', st);
  check('the Excel file is never opened with the Sheets API', xlCalls === 0, xlCalls);
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();

  // 2. convert fails: clear message with the manual steps, nothing saved
  h = await open({ now: '2026-12-18T09:00:00', token: true });
  await h.page.context().route(/googleapis\.com\/drive\/v3\/files\/xl\/copy/, r => r.fulfill({ status: 500, contentType: 'application/json', body: '{}' }));
  await h.ev('settings.sheetId = ""; settings.sheetFrom = ""; saveSettings(); showSheetSetup()');
  await h.page.evaluate(STUB); await h.ev(`window.__pick = "xl"; window.__mime = "${XLSX}"`);
  await h.page.click('[data-act=usesheet]'); await h.page.waitForTimeout(400);
  const txt = await h.page.evaluate(() => (document.querySelector('.splash .msg') || {}).innerText || '');
  check('a failed copy gives the "Save as Google Sheets" steps', /could not convert/i.test(txt) && /Save as Google Sheets/i.test(txt), txt.slice(0, 160));
  check('nothing is saved as the sheet', await h.ev('!settings.sheetFrom && !settings.sheetId'));
  check('"Pick my sheet" is still there', await h.page.evaluate(() => !!document.querySelector('[data-act=usesheet]')));
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();

  // 3. the "Pick my sheet" banner (sheet already in use) refuses an Excel file without converting
  h = await open({ now: '2026-12-18T09:00:00', token: true });
  let copies = 0; await h.page.context().route(/drive\/v3\/files\/.*\/copy/, r => { copies++; r.fulfill({ status: 500, body: '{}' }); });
  await h.ev('pickBanner()'); await h.page.evaluate(STUB); await h.ev(`window.__pick = "xl"; window.__mime = "${XLSX}"`);
  await h.page.click('[data-act=repick]'); await h.page.waitForTimeout(300);
  const ban = await h.page.evaluate(() => document.getElementById('banner').innerText);
  check('the banner says it is an Excel file and makes no copy', /Excel file/i.test(ban) && copies === 0, { ban: ban.slice(0, 100), copies });
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})().catch(e => { console.error(e); process.exit(1); });
