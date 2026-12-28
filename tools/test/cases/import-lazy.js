/* App split step 4 (22 Dec): the import, export and delete code lives in import.js and loads on first use.
   It must not load at start, each button must work on the first tap, and a file that cannot load must say so and lose nothing. */
const { open, check, until } = require('../lib.js');
const csv = { name: 'log.csv', mimeType: 'text/csv', buffer: Buffer.from('Date,Exercise,Weight,Reps\n2026-12-01,Bench Press,80,8\n') };
const click = (h, a) => h.page.evaluate(a => { const b = document.createElement('button'); b.dataset.act = a; document.querySelector('#view').append(b); b.click(); }, a);
(async () => {
  const h = await open({ hash: '#today', now: '2026-12-14T09:00:00', token: true, sheet: true }), asked = [];
  h.page.on('request', r => { if (/\/import\.js/.test(r.url())) asked.push(r.url()); });
  for (const r of ['train', 'plan/week', 'plan/import', 'progress', 'me/import']) { await h.page.evaluate(x => { location.hash = '#' + x; }, r); await h.page.waitForTimeout(200); }
  check('import.js does not load at start or when a page opens', !asked.length && await h.ev('impApi === null'), asked);
  await h.page.setInputFiles('#histFile', csv); await until(h, '/1 sets? over/.test(histMsg)');
  check('Choose file: the first pick loads import.js and saves the set', /1 sets? over 1 workout day/.test(await h.ev('histMsg')) && asked.length === 1, [await h.ev('histMsg'), asked.length]);
  await click(h, 'histplan'); await until(h, 'location.hash === "#plan/import"');
  check('Make it my plan opens the plan', await h.ev('!!(imp && imp.plan) && location.hash === "#plan/import"'));
  for (const [a, f] of [['dailycsv', /^gym-nut-daily-2026-12-14\.csv$/], ['exportall', /^gym-nut-export-2026-12-14\.zip$/]]) {
    const [d] = await Promise.all([h.page.waitForEvent('download', { timeout: 15000 }), click(h, a)]);
    check(`${a} downloads its file`, f.test(d.suggestedFilename()), d.suggestedFilename()); }
  check('import.js loads one time only', asked.length === 1, asked.length); check('no page error', !h.errs.length, h.errs.slice(0, 2)); await h.browser.close();

  // the file cannot load (no signal and no saved copy), then the signal comes back
  let cut = true, said = [];
  const o = await open({ hash: '#me/import', now: '2026-12-14T09:00:00', token: true, sheet: true, route: p => p.route(/\/import\.js/, r => cut ? r.abort() : r.fallback()) });
  o.page.on('dialog', d => { said.push(d.type()); d.dismiss(); });
  await until(o, 'D && D.at'); await o.page.waitForTimeout(300);   // the redraw after the first sheet read takes the file box away, and a pick in that moment is lost
  await o.page.setInputFiles('#histFile', csv); await until(o, '/did not load/.test(histMsg)');
  check('a history file: the page says that this part did not load', /did not load/.test(await o.page.innerText('#histStatus')), await o.ev('histMsg'));
  await o.ev('importWhoop(new File(["x"], "x.csv"))'); check('a wearable file: the same', /did not load/.test(await o.ev('whoopMsg')));
  for (const a of ['exportall', 'dailycsv', 'deleteall']) { await o.page.evaluate(() => { document.querySelector('#banner').innerHTML = ''; }); await click(o, a); await o.page.waitForTimeout(400);
    check(`${a}: a message shows`, /did not load/.test(await o.page.innerText('#banner'))); }
  check('exportAll fails loudly, so "Use another sheet" asks before it removes data', await o.ev('exportAll().then(() => false, () => true)'));
  check('nothing is deleted and the phone copy stays', !said.length && await o.ev('!!ls.get("gl.cache") && !!settings.sheetId'), said);
  await o.page.evaluate(() => { location.hash = '#plan/import'; }); await until(o, 'plApi && /Bring in your own plan/i.test(document.querySelector("#view").innerText)');   // plan.js has the handler of this button
  await click(o, 'impscan'); await until(o, '/did not load/.test(document.querySelector("#view").innerText)');
  check('Plan, "Read my sheet again": a message shows', /did not load/.test(await o.page.innerText('#view')), (await o.page.innerText('#view')).slice(0, 300));
  await o.page.evaluate(() => { location.hash = '#me/import'; }); await o.page.waitForTimeout(300);
  cut = false; await o.page.setInputFiles('#histFile', csv); await until(o, '/1 sets? over/.test(histMsg)');
  check('with signal again the same pick works, no reload', /1 sets? over/.test(await o.ev('histMsg')), await o.ev('histMsg'));
  // setup, "Pick my sheet": stop before the sheet changes, or their old sets are never copied and nothing says so
  cut = true; await o.ev('(() => { impApi = null; impApiLoad.p = null; window.__set = 0; pickSheet = async () => "old"; setupSheet = async () => { window.__set++; return false; }; })()');
  await click(o, 'usesheet'); await o.page.waitForTimeout(600);
  check('setup: a message shows and the sheet is not changed', await o.ev('window.__set === 0') && /did not load/.test(await o.page.innerText('#view')) && !!await o.page.$('#view [data-act=usesheet]'), await o.ev('window.__set'));
  check('no page error (file missing)', !o.errs.length, o.errs.slice(0, 2)); await o.browser.close();
})().catch(e => { console.error(e); process.exit(1); });
