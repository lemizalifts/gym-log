// #355 (deep checks 21 Dec): the app opens on a sheet that did not change since the last full load (SC15 skip).
// Settings and gyms must still sync, and the 04:00 Sunday review must run, in that session, with no extra sheet read.
const { open, check } = require('../lib.js');
const LV = 99;   // above any LAYOUT_V this app has
(async () => {
  const h = await open({ now: '2026-12-21T09:00:00', hash: '#today', token: true, settings: { sessColFix: 1 }, mut: D => { D.at = Date.parse('2026-12-21T08:00:00'); D.sid = 'x'; }, ls: { 'gl.mod': { x: 'M1' }, 'gl.tabsOk': { x: { set: 1, gym: 1 } } } });
  // a phone that has synced before holds the snapshot of its settings, so the re-open below has no settings change of its own to send
  // (that send reads the App settings tab first, SH12). The first open here has no sheet, so it never took the snapshot: take it now.
  await h.ev('setStamp()');
  const reads = []; await h.page.route(/googleapis\.com/, route => { const u = decodeURIComponent(route.request().url()); if (/sheets.*spreadsheets\/x\//.test(u) && route.request().method() === 'GET') reads.push(u);
    if (/drive\/v3\/files\/x\?fields=modifiedTime/.test(u)) return route.fulfill({ status: 200, contentType: 'application/json', body: '{"modifiedTime":"M1"}' });
    if (route.request().method() === 'GET' && /App settings/.test(u)) return route.fulfill({ status: 200, contentType: 'application/json', body: '{"valueRanges":[{},{}]}' });
    return route.fallback(); });
  await h.page.reload(); await h.page.waitForTimeout(1500);
  const s = await h.ev(`({ skipped: !!D.chk && D.at === ${Date.parse('2026-12-21T08:00:00')}, setTab: String(setTab), gymTab: String(gymTab) })`);
  check('the full load was skipped (sheet unchanged), with no read of the person sheet', s.skipped && reads.length === 0, { s, reads });
  check('#355: settings and gyms count as read, so their sync and the 04:00 review are on', s.setTab === 'true' && s.gymTab === 'true', s);
  await h.ev(`(() => { settings.restDefault = 123; saveSettings(); })()`); await h.page.waitForTimeout(2500);
  check('#355: a setting changed in that session is written to the App settings tab', h.writes.some(w => /App settings/.test(w) && /restDefault/.test(w)), h.writes.length);
  // a newer app had raised the sheet's layout (App settings E2 = 2): the lock must hold when the older app re-opens on the unchanged sheet
  const h2 = await open({ now: '2026-12-21T09:00:00', hash: '#today', token: true, mut: D => { D.at = Date.parse('2026-12-21T08:00:00'); D.sid = 'x'; }, ls: { 'gl.mod': { x: 'M1' }, 'gl.tabsOk': { x: { set: 1, gym: 1, lv: LV } } } });
  await h2.page.route(/googleapis\.com/, route => /drive\/v3\/files\/x\?fields=modifiedTime/.test(decodeURIComponent(route.request().url())) ? route.fulfill({ status: 200, contentType: 'application/json', body: '{"modifiedTime":"M1"}' }) : route.fallback());
  await h2.page.reload(); await h2.page.waitForTimeout(1500);
  const l = await h2.ev('({ skipped: !!D.chk, v: sheetLayoutV, locked: layoutLocked() })');
  check('a newer layout seen in the last full load still holds this app back after a re-open', l.skipped && l.v === LV && l.locked, l);
  const h3 = await open({ now: '2026-12-21T09:00:00', hash: '#today', token: true }); await h3.page.waitForTimeout(800);
  await h3.page.route(/googleapis\.com/, route => route.request().method() === 'GET' && /App settings/.test(decodeURIComponent(route.request().url())) ? route.fulfill({ status: 200, contentType: 'application/json', body: '{"valueRanges":[{},{"values":[["2"]]}]}' }) : route.fallback());
  const f = await h3.ev('loadSettingsTab().then(() => ({ v: sheetLayoutV, saved: ((ls.get("gl.tabsOk", {}) || {})[settings.sheetId] || {}).lv }))');
  check('a settings read remembers the sheet layout for the next open', f.v === 2 && f.saved === 2, f);
  check('no errors', !h.errs.length && !h2.errs.length && !h3.errs.length, [...h.errs, ...h2.errs, ...h3.errs].slice(0, 3)); await h.browser.close(); await h2.browser.close(); await h3.browser.close();
})();
