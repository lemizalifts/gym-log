/* SC23: Export everything = one zip with sets (Strong CSV layout), daily CSV and the phone's own data (no token). */
const { open, check } = require('../lib.js');
const fill = (v, load, sets) => { while (v.length < 47) v.push(''); v[7] = load; sets.forEach(([r, q], k) => { v[8 + 2 * k] = r; v[9 + 2 * k] = q; v[29 + k] = load; }); };
(async () => {
  const h = await open({ token: true, hash: '#me', mut: D => D.log.filter(r => r[0] === '1' && r[1] === 'D1').forEach(r => fill(r, '40', [['10', '2'], ['9', '1']])) });
  const csv = await h.imp('setsCsv()'), lines = csv.split('\n');
  check('the CSV starts with the Strong header', lines[0] === 'Date,Workout Name,Duration,Exercise Name,Set Order,Weight,Reps,Distance,Seconds,Notes,Workout Notes,RPE', lines[0]);
  check('each logged set is one row, with RPE = 10 - RIR', lines.length > 4 && /,1,40,10,,,.*,8$/.test(lines[1]), lines.slice(1, 3));
  const d = JSON.parse(await h.imp('JSON.stringify(exportData())'));
  check('the JSON has the phone data and no sign-in token', d.phone['gl.settings'] && !('gl.auth' in d.phone) && d.sheetCopy && d.sheetCopy.log, Object.keys(d.phone).slice(0, 5));
  const [dl] = await Promise.all([h.page.waitForEvent('download', { timeout: 8000 }), h.ev('exportAll()')]);
  check('the button downloads one zip', /^gym-nut-export-\d{4}-\d\d-\d\d\.zip$/.test(dl.suggestedFilename()), dl.suggestedFilename());
  check('Me shows the Export everything row', await h.page.evaluate(() => !!document.querySelector('[data-act="exportall"]')));
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})();
