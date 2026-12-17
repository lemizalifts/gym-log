/* BS3: settings go to the "App settings" tab of the person's sheet; the newer change wins per key. */
const { open, check } = require('../lib.js');
const fake = async (h, rows) => { const st = { posts: [], add: 0 };
  await h.page.context().route(/sheets\.googleapis\.com/, route => { const q = route.request(), u = decodeURIComponent(q.url());
    if (q.method() === 'GET' && /App settings/.test(u)) return rows ? route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ valueRanges: [{ values: rows }] }) }) : route.fulfill({ status: 400, contentType: 'application/json', body: '{"error":{"message":"Unable to parse range"}}' });
    if (q.method() === 'POST' && /addSheet/.test(q.postData() || '')) { st.add++; return route.fulfill({ status: 200, contentType: 'application/json', body: '{}' }); }
    if (q.method() === 'POST') { st.posts.push(JSON.parse(q.postData())); return route.fulfill({ status: 200, contentType: 'application/json', body: '{}' }); }
    return route.abort(); }); return st; };
(async () => {
  // 1. Kyle's phone, set up, sheet has no tab yet: the tab is made and every setting goes up as text
  let h = await open({ token: true, settings: { name: 'Kyle', fatPct: 25 } }); let st = await fake(h, null);
  await h.ev('loadSettingsTab()'); await h.page.waitForTimeout(800);
  const d = st.posts.flatMap(p => p.data || []), body = d.find(x => /A2:C/.test(x.range));
  check('the tab is made once', st.add === 1, st.add);
  check('settings go up as text rows (key, JSON, time)', body && body.values.some(r => r[0] === 'fatPct' && r[1] === "'25") && body.values.some(r => r[0] === 'name' && r[1] === `'"Kyle"`), body && body.values.slice(0, 4));
  check('the sheet link stays out', body && !body.values.some(r => r[0] === 'sheetId'));
  st.posts.length = 0; await h.ev('settings.fatPct = 30; saveSettings()'); await h.page.waitForTimeout(2200);
  const b2 = st.posts.flatMap(p => p.data || []).find(x => /A2:C/.test(x.range)), row = b2 && b2.values.find(r => r[0] === 'fatPct');
  check('a change goes up by itself with a new time', row && row[1] === "'30" && +row[2].slice(1) > 1000, row);
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
  // 2. a new phone (not set up) signs in: the sheet values win
  h = await open({ token: true, ls: { 'gl.onboarded': false }, settings: { fatPct: 'auto' } }); st = await fake(h, [['fatPct', '25', '1797540000000'], ['name', '"Kyle"', '1'], ['sheetId', '"evil"', '9999999999999']]);
  const r = JSON.parse(await h.ev('loadSettingsTab().then(() => JSON.stringify([settings.fatPct, settings.name, settings.sheetId]))'));
  check('a new phone takes the settings from the sheet', r[0] === 25 && r[1] === 'Kyle', r);
  check('the sheet cannot change the sheet link', r[2] === 'x', r);
  await h.browser.close();
  // 3. a phone with a newer local change keeps it and sends it up
  h = await open({ token: true, settings: { fatPct: 30 }, ls: { 'gl.setT': { fatPct: 1797540000001 }, 'gl.setSnap': { fatPct: '30' } } }); st = await fake(h, [['fatPct', '25', '1797540000000']]);
  const r3 = JSON.parse(await h.ev('loadSettingsTab().then(() => JSON.stringify(settings.fatPct))')); await h.page.waitForTimeout(600);
  check('a newer local change is kept', r3 === 30, r3);
  check('and it is sent to the sheet', st.posts.flatMap(p => p.data || []).some(x => /A2:C/.test(x.range) && x.values.some(v => v[0] === 'fatPct' && v[1] === "'30")));
  await h.browser.close();
})();
