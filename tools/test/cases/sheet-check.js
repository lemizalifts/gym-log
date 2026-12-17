/* BS90: sheet health check against template.json plus the app's own columns. */
const { open, check } = require('../lib.js');
const KY = { // Kyle's real header rows on 17 Dec (shortened where the test does not need them)
  Log: ["Week","Day","Exercise","Sets","Reps","RIR","Last week","Load kg"], Daily: null, Library: null, Machines: null, Program: null, 'Weekly Review': null };
(async () => {
  const h = await open({ token: true, hash: '#me' });
  const exp = JSON.parse(await h.ev('hcExpect().then(e => JSON.stringify(e))'));
  check('expected Log row has 48 headers (template 45 + 3 app columns)', exp.Log.filter(Boolean).length === 48, exp.Log.filter(Boolean).length);
  check('Daily ends with the app columns BL, BM, BN', exp.Daily[63] === 'Hunger 1-5' && exp.Daily[65] === 'Enjoyment (1-5, app)');
  const ok = JSON.parse(await h.ev(`JSON.stringify(hcCompare(${JSON.stringify(exp)}, ${JSON.stringify(Object.fromEntries(Object.entries(exp).map(([k, v]) => [k, v.map(x => x || '')])))}).bad)`));
  check('a sheet that matches has no problems', ok.length === 0, ok.slice(0, 2));
  const moved = JSON.parse(JSON.stringify(exp)); moved.Log.splice(7, 0, 'My column');   // a column put in before H
  moved.Daily[64] = ''; delete moved.Machines;
  const got = Object.fromEntries(Object.entries(moved).map(([k, v]) => [k, v.map(x => x || '')])); got.Machines = null;
  const bad = JSON.parse(await h.ev(`JSON.stringify(hcCompare(${JSON.stringify(exp)}, ${JSON.stringify(got)}).bad)`));
  check('an inserted column is named, with where the header went', bad.some(b => /Log: from column H on, \d+ headers sit 1 column to the right/.test(b.msg)), bad.slice(0, 2).map(b => b.msg));
  check('an empty app header can be fixed', bad.some(b => b.fix && b.c === 'BM' && b.want === 'Day marks (app)'));
  check('a missing tab is named', bad.some(b => /The tab "Machines" is missing/.test(b.msg)));
  check('a renamed header is not offered as a fix', !bad.some(b => b.fix && b.t === 'Log'));
  await h.ev('hcRes = { bad: [{ msg: "x", fix: true }], at: 1 }; meOpen.add("sheetchk"); render()'); await h.page.waitForTimeout(300);
  const t = await h.page.evaluate(() => document.querySelector('#ms-sheetchk')?.innerText || '');
  check('Me shows the result and a Fix button for empty headers only', /1 problem found/i.test(t) && /Fix 1 empty header/i.test(t), t.slice(0, 200));
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})();
