/* SC20: share the Next block plan as its own sheet; use a shared plan by link (copied into your own Next block tab). */
const { open, check } = require('../lib.js');
const nextRows = h => h.ev(`(() => { const p = pbBuild(pbDefaults()); const rows = [["note"], [], ["Week", "Day", "Session", "Exercise", "Sets", "Reps", "RIR", "Rest", "Muscle"]];
  p.weeks.forEach(w => w.sessions.forEach(s => s.ex.forEach(x => rows.push([w.w + (w.deload ? " (deload)" : ""), s.code, s.name, x.name, String(x.sets), String(x.reps), String(x.rir), String(x.rest), x.group])))); return rows; })()`);
(async () => {
  const h = await open({ token: true, hash: '#plan/build' }); const rowsNB = await nextRows(h); const calls = [];
  await h.page.context().route(/sheets\.googleapis\.com/, r => { const q = r.request(), u = decodeURIComponent(q.url()), m = q.method(); calls.push(m + ' ' + u.replace('https://sheets.googleapis.com/v4/spreadsheets', ''));
    const J = b => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(b) });
    if (m === 'GET' && /values:batchGet/.test(u) && /Next block/.test(u)) return J({ valueRanges: [{ values: rowsNB }] });
    if (m === 'POST' && /spreadsheets$/.test(u.split('?')[0])) return J({ spreadsheetId: 'NEWPLANSHEET0123456789abcdefgh' });
    if (m === 'GET' && /FRIENDSHEET/.test(u)) return /NOPLAN/.test(u) ? J({ values: [['x']] }) : J({ values: rowsNB });
    if (m === 'GET' && /fields=sheets/.test(u)) return J({ sheets: [{ properties: { title: 'Log' } }] });
    return J({}); });
  check('Plan > Build shows the share card', await h.page.evaluate(() => !!document.querySelector('#shpcard')));
  await h.ev('sharePlan()'); await h.page.waitForTimeout(300);
  const s = JSON.parse(await h.plan('JSON.stringify(shp)'));
  check('share makes a new sheet holding only the plan, and says how to share it', /NEWPLANSHEET/.test(s.url) && /Anyone with the link/.test(s.msg) && calls.some(c => /^PUT \/NEWPLANSHEET0123456789abcdefgh\/values\/'Next block'!A1/.test(c)), [s, calls.slice(-3)]);
  calls.length = 0;
  await h.ev('useSharedPlan("https://docs.google.com/spreadsheets/d/FRIENDSHEET0123456789abcdefghij/edit")'); await h.page.waitForTimeout(300);
  const u = JSON.parse(await h.plan('JSON.stringify(shp)'));
  check('using a link copies the plan into your Next block tab (made first)', /^Copied: \d+ weeks/.test(u.msg) && calls.some(c => /addSheet|:batchUpdate/.test(c)) && calls.some(c => /values:batchUpdate/.test(c)), [u.msg, calls]);
  await h.ev('useSharedPlan("https://docs.google.com/spreadsheets/d/FRIENDSHEETNOPLAN0123456789abcdef/edit")'); await h.page.waitForTimeout(300);
  check('a sheet with no plan is refused in plain words', /has no "Next block" tab with a plan/.test(JSON.parse(await h.plan('JSON.stringify(shp.msg)'))));
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})();
