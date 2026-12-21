// #355 (deep checks 21 Dec): the app opens on a sheet that did not change since the last full load (SC15 skip).
// Settings and gyms must still sync, and the 04:00 Sunday review must run, in that session, with no extra sheet read.
const { open, check } = require('../lib.js');
(async () => {
  const h = await open({ now: '2026-12-21T09:00:00', hash: '#today', token: true, mut: D => { D.at = Date.parse('2026-12-21T08:00:00'); D.sid = 'x'; }, ls: { 'gl.mod': { x: 'M1' }, 'gl.tabsOk': { x: { set: 1, gym: 1 } } } });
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
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})();
