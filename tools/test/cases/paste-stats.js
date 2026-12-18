/* Paste stats on Today (Kyle 18 Dec 10:41): a pasted table or list fills the matching Daily fields of the day on screen. */
const { open, check } = require('../lib.js');
const KYLE = `| Stat | Value |
|---|---:|
| Workout Strain | 13.8 |
| Average HR | 120 bpm |
| Calories | 575 kcal |
| HR zones 4–5 | 0.1 min |
| Duration | 104 min |
| Max HR | 166 bpm |
| HR zones 1–3 | 86.6 min |`;
(async () => {
  const h = await open({ now: '2026-12-18T19:00:00', hash: '#today', token: true });
  // Kyle's exact paste: workout block, so "Calories" is the workout's calories
  const m = JSON.parse(await h.ev(`JSON.stringify(pasteParse(${JSON.stringify(KYLE)}).map(r => [r.label, r.col, r.col && pasteVal(r.col, r.raw)]))`));
  const want = { 'Workout Strain': ['AP', '13.8'], 'Average HR': ['AR', '120'], 'Calories': ['AT', '575'], 'HR zones 4-5': ['AV', '0.1'], 'Duration': ['AQ', '104'], 'Max HR': ['AS', '166'], 'HR zones 1-3': ['AU', '86.6'] };
  check("Kyle's table: all 7 rows go to the right workout fields", m.length === 7 && m.every(([l, c, v]) => want[l] && want[l][0] === c && want[l][1] === v), m);
  // other shapes
  const o = JSON.parse(await h.ev(`JSON.stringify(pasteParse("Recovery: 67%\\nHRV 54 ms\\nResting heart rate 58 bpm\\nHours of sleep 7h 22m\\nBedtime 11:45 pm\\nDeep sleep 1:30\\nSteps 10,512\\nDay strain 12.1\\nCalories burned 2,431").map(r => [r.col, pasteVal(r.col, r.raw)]))`));
  check('"Label: value" and "Label value" lines, times, hours, thousands', JSON.stringify(o) === JSON.stringify([['T','67'],['U','54'],['V','58'],['AC','7.37'],['Z','23:45'],['AJ','1.5'],['AX','10512'],['AO','12.1'],['AW','2431']]), o);
  const f = JSON.parse(await h.ev(`JSON.stringify(pasteParse("Calories\\t2200\\nProtein\\t160 g\\nCarbs\\t250\\nFat\\t60").map(r => r.col))`));
  check('a food list copied from a spreadsheet: Calories is food', JSON.stringify(f) === '["K","L","M","N"]', f);
  // the daily Whoop list Kyle asks the Whoop coach for (Labels: value): every line must find its field
  const wp = require('fs').readFileSync(require('path').join(__dirname, 'whoop-paste.txt'), 'utf8');
  const wr = JSON.parse(await h.ev(`JSON.stringify(pasteParse(${JSON.stringify(wp)}).map(r => [r.label, r.col, r.col && pasteVal(r.col, r.raw)]))`));
  const cols = wr.map(r => r[1]);
  check('the daily Whoop list: all 29 lines map, each to its own field', wr.length === 29 && wr.every(r => r[1] && r[2] != null) && new Set(cols).size === 29, wr.filter(r => !r[1] || r[2] == null));
  check('Whoop list: workout and day calories stay apart', cols.includes('AT') && cols.includes('AW') && !cols.includes('K'));
  // UI: open, paste, read, fill yesterday
  await h.ev('tDay = tDay - 1; render()');
  await h.page.evaluate(() => { document.querySelector('details.sec[data-sec=training]').open = true; }); await h.page.click('details.sec[data-sec=training] [data-act=pasteopen]'); await h.page.fill('#pastebox', KYLE); await h.page.click('[data-act=pasteread]');
  const btn = await h.page.textContent('[data-act=pastefill]');
  check('the preview shows 7 rows and the day', (await h.page.$$('.pstrow')).length === 7 && /Fill 7 fields for/i.test(btn), btn);
  // change one row to "Do not fill"
  await h.page.selectOption('[data-pastecol="2"]', ''); 
  check('a row can be set to "Do not fill"', /Fill 6 fields/i.test(await h.page.textContent('[data-act=pastefill]')));
  await h.page.click('[data-act=pastefill]'); await h.page.waitForTimeout(400);
  const vals = JSON.parse(await h.ev('JSON.stringify(["AP","AQ","AR","AS","AT","AU","AV"].map(c => dval(tDay, c)))'));
  check('the values are in the day on screen', JSON.stringify(vals) === JSON.stringify(['13.8','104','120','166','','86.6','0.1']), vals);
  const w = h.writes.join('\n');
  check('they are written to the Daily row of that day', /Daily!AP\d+/.test(w) && /13\.8/.test(w) && !/Daily!AT\d+/.test(w), w.slice(0, 200));
  // a filled field is kept unless Replace is ticked
  await h.page.evaluate(() => { document.querySelector('details.sec[data-sec=training]').open = true; }); await h.page.click('details.sec[data-sec=training] [data-act=pasteopen]'); await h.page.fill('#pastebox', 'Workout strain 9.9\nCalories 400'); await h.page.click('[data-act=pasteread]');
  check('a filled field is kept by default', /Fill 1 field /i.test(await h.page.textContent('[data-act=pastefill]')) && /Keeps 13\.8/.test(await h.page.textContent('.pstrows')));
  await h.page.check('[data-act=pasterepl]');
  check('"Replace" fills it too', /Fill 2 fields/i.test(await h.page.textContent('[data-act=pastefill]')));
  check('the pasted text stays in the box', /9\.9/.test(await h.page.inputValue('#pastebox')));
  // easy to find: a button at the top of the Morning and Training sections (Kyle 18 Dec 19:39)
  await h.ev('tDay = dailyIndexFor(today0()); pasteOpen = false; render()');
  const secs = await h.page.evaluate(() => [...document.querySelectorAll('details.sec')].map(d => d.dataset.sec + ':' + !!d.querySelector('.secbody > .pastetile')));
  check('Morning and Training each start with a "Paste stats" button', secs.includes('morning:true') && secs.includes('training:true') && secs.includes('day:false'), secs);
  await h.page.evaluate(() => { const d = document.querySelector('details.sec[data-sec=training]'); d.open = true; });
  await h.page.click('details.sec[data-sec=training] .pastetile'); await h.page.waitForTimeout(300);
  check('the button opens the paste box inside that section', !!(await h.page.$('details.sec[data-sec=training] #pastebox')));
  check('Disturbances is no longer a Today field (Whoop app has no number for it)', !(await h.ev('Object.values(F).flat().some(f => f[0] === "AN")')));
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})().catch(e => { console.error(e); process.exit(1); });
