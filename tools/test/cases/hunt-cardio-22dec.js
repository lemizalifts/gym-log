// Hunt 22 Dec (Kyle's break-the-app playbooks), Cardio quick log on Train › Cardio and Plan › Cardio. Codes T1 T2 T60 U1 U2 C4
// (minutes, heart rate, steps), T3 T5-T9 U3 C2 (detail text), C21 (sideways scroll) and C22 (taps on things that are not buttons).
// Each input is followed to the screen, the sheet write, the phone copy, the Cardio numbers, a reload and a second phone.
const { open, check, lines } = require('../lib.js');
const NOW = '2026-12-21T09:00:00';
const setv = (h, id, v) => h.page.evaluate(([id, v]) => { const e = document.getElementById(id); if (!e) return; e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); }, [id, v]);
const click = (h, sel) => h.page.evaluate(s => document.querySelector(s)?.click(), sel);
const rowOf = w => { const m = w.match(/"range":"Cardio!A(\d+):J\d+","values":\[(\[[^\]]*\])\]/); return m ? JSON.parse(m[2]) : null; };
(async () => {
  let h = await open({ now: NOW, hash: '#train', token: true, settings: { trMode: 'cardio' } }); await h.page.waitForTimeout(1500); const p = h.page;
  const save = async (min, hr = '', det = '', work = '') => { await setv(h, 'cdMin', min); await setv(h, 'cdHr', hr); await setv(h, 'cdDet', det); await setv(h, 'cdWork', work);
    const n = h.writes.length; await click(h, '[data-act=cdsave]'); await p.waitForTimeout(900); let o; const get = async () => ({ row: rowOf(h.writes.slice(n).join(' ')), msg: await h.ev('($("cdmsg") || {}).textContent || ""') });
    for (let i = 0; i < 25; i++) { o = await get(); if (o.row || o.msg) break; await p.waitForTimeout(200); } return o; };   // a loaded CI machine can take longer than 900 ms
  // T1 T2 U1 U2 C4: minutes
  for (const bad of ['about 1 hour', '80-85', '45 kg', '-20', '0', '2147483648', 'NaN', 'Infinity', 'none', '5:30', '1.5', '4' + ' '.repeat(200000) + '5 min']) {
    const r = await save(bad); check(`minutes "${bad.slice(0, 30)}" is not saved, and the form says what to type`, !r.row && /for example 45 or 90/.test(r.msg), r);
  }
  let r; for (const [v, want] of [['3O', 30], ['l5', 15], ["I'm not sure, maybe around 45?", 45]]) { r = await save(v); check(`minutes "${v}" are saved as ${want}, the same rule as the food and weight boxes (numIn)`, r.row && r.row[2] === want, r); }
  r = await save('1:30'); check('minutes "1:30" are saved as 90, not 130', r.row && r.row[2] === 90, r.row);
  r = await save('1h 30'); check('minutes "1h 30" are saved as 90', r.row && r.row[2] === 90, r.row);
  r = await save('45,5'); check('minutes "45,5" (comma decimal) are saved as 46', r.row && r.row[2] === 46, r.row);
  // heart rate
  for (const bad of ['-5', '2147483648', '5', 'fast']) { r = await save('20', bad); check(`heart rate "${bad}" is not saved`, !r.row && /heart rate/.test(r.msg), r); }
  r = await save('20', 'l45'); check('heart rate "l45" (letter l) is saved as 145', r.row && r.row[5] === 145, r.row);
  r = await save('20', '145 bpm'); check('heart rate "145 bpm" is saved as 145', r.row && r.row[5] === 145, r.row);
  r = await save('20', '', '', 'lots'); check('workload "lots" is not saved', !r.row && /Workload/.test(r.msg), r);
  r = await save('20', '', '', '180 kcal'); check('workload "180 kcal" is not saved as 180 W', !r.row && /Workload/.test(r.msg), r);
  r = await save('20', '', '', '7,5 km/h'); check('workload "7,5 km/h" is saved as 7.5 km/h', r.row && r.row[7] === '7.5 km/h', r.row);
  // detail text: T5 zero-width, T6 spaces, T7 emoji, T8 right-to-left override, T9 Zalgo, C2 placeholders, T3 a huge paste
  const dets = [['\u200b\u200b', ''], ['    ', ''], ['none', ''], ['N/A', ''], ['\u202eesrever 5 km', 'esrever 5 km'], ['Hill' + '\u0301\u0302\u0303\u0304\u0305\u0306'.repeat(5), 'Hill\u0301\u0302'], ['Park run 👨‍👩‍👧 ❤️', 'Park run 👨‍👩‍👧 ❤️'], ['Hill\trepeats x6', 'Hill repeats x6']];
  for (const [d, want] of dets) { r = await save('20', '', d); check(`detail ${JSON.stringify(d).slice(0, 14)} is saved as ${JSON.stringify(want)}`, r.row && r.row[4] === want, r.row && r.row[4]); }
  await setv(h, 'cdMin', '20'); await p.focus('#cdDet'); await p.evaluate(() => { document.getElementById('cdDet').value = ''; });
  await p.keyboard.insertText('War and Peace. '.repeat(70000));
  check('T3 a 1 MB paste into Details keeps 80 characters', (await h.ev('$("cdDet").value.length')) <= 80, await h.ev('$("cdDet").value.length'));
  // the numbers on the Cardio page use what was saved
  const view = await h.ev('$("view").innerText');
  check('the session list shows 90 min, never 130 min or "-5 bpm"', /Incline walk · 90 min/.test(view) && !/130 min/.test(view) && !/-5 bpm/.test(view), view.slice(0, 300));
  const kpi = await h.ev('(D.cardio || []).filter(r => r[0] >= "2026-12-21").reduce((a, r) => a + (num(r[2]) || 0), 0)');
  check('cardio minutes this week are the sum of the saved rows', new RegExp(`\\b${kpi}\\b`).test(view) && kpi === 30 + 15 + 45 + 90 * 2 + 46 + 20 * 11, kpi);
  // steps (Type in steps)
  const steps = async v => { await p.evaluate(v => { const d = document.querySelector('#cdSteps'); d.closest('details').open = true; d.value = v; }, v); const n = h.writes.length; await click(h, '[data-act=cdsteps]'); await p.waitForTimeout(500); return h.writes.slice(n).join(' ').match(/"Daily!AX\d+","values":\[\[(\d+)\]\]/); };
  for (const bad of ['-500', '-8k', 'lots', '2147483648', '8.5']) { const w = await steps(bad); check(`steps "${bad}" are not saved`, !w, w && w[1]); }
  for (const [v, want] of [['8.5k', 8500], ['8,500', 8500], ['12 000', 12000]]) { const w = await steps(v); check(`steps "${v}" are saved as ${want}`, w && +w[1] === want, w && w[1]); }
  check('the Cardio page shows 12,000 steps today', /12,000/.test(await h.ev('$("view").innerText')));
  // C21: nothing scrolls sideways; C22: taps on text, numbers and headings do nothing
  for (const w of [320, 390]) { await p.setViewportSize({ width: w, height: 800 }); await p.waitForTimeout(200);
    const sx = await p.evaluate(() => { scrollTo(400, 0); return [document.documentElement.scrollWidth, innerWidth, scrollX]; });
    check(`C21 Cardio at ${w} px: no sideways scroll`, sx[0] <= sx[1] && sx[2] === 0, sx); }
  await lines(h); const n0 = h.writes.length, v0 = await h.ev('$("view").innerText');
  for (const sel of ['#view .stlb h2, #view h2:not(.stl h2)', '.kpi .v', '.kpi .l', '.cditem b', '.cditem .sub', '.cl-lab', '.nutlabel', '#cdTalk']) await click(h, sel);
  check('C22 taps on headings, numbers, labels and the session text write nothing and change nothing', h.writes.length === n0 && (await h.ev('$("view").innerText')) === v0, h.writes.length - n0);
  check('no page errors', !h.errs.length, h.errs.slice(0, 2));
  // a reload keeps the saved rows; a second phone that reads the same rows shows the same numbers
  let rows = await h.ev('JSON.stringify(D.cardio)');
  await p.reload(); await p.waitForTimeout(1500);
  check('after a reload the saved rows are on the phone with the minutes as typed', (await h.ev('JSON.stringify(D.cardio)')) === rows, [rows.length, (await h.ev('JSON.stringify(D.cardio)')).length]);
  // the sheet cannot be read after the reload (no signal in the gym): the next session goes on a new row, never over one saved before
  const nRows = JSON.parse(rows).length; r = await save('25');
  const wr = h.writes[h.writes.length - 1] || '';
  check(`after a reload with no sheet read, the next session is written to row ${nRows + 2}, not over row 2`, new RegExp(`Cardio!A${nRows + 2}:J`).test(wr), (wr.match(/Cardio!A\d+:J\d+/) || [])[0]);
  rows = await h.ev('JSON.stringify(D.cardio)'); await h.browser.close();
  h = await open({ now: NOW, hash: '#train', token: true, settings: { trMode: 'cardio' }, mut: D => { D.cardio = JSON.parse(rows); } }); await h.page.waitForTimeout(1500); await lines(h);
  const v2 = await h.ev('$("view").innerText');
  const kpi2 = JSON.parse(rows).filter(r => r[0] >= '2026-12-21').reduce((a, r) => a + (+r[2] || 0), 0);
  check('a second phone with the same Cardio rows shows 90 min sessions and the same week total', /Incline walk · 90 min/.test(v2) && kpi2 === kpi + 25 && new RegExp(`\\b${kpi2}/150`).test(v2.replace(/\n/g, ' ')), [kpi2, v2.match(/\d+\n?\/150/)]);
  await h.browser.close();
  // no signal and double taps (codes T40, C22): one row on the phone, one send when the signal is back, a delete sent once
  h = await open({ now: NOW, hash: '#train', token: true, settings: { trMode: 'cardio' } }); await h.page.waitForTimeout(1500);
  const dbl = sel => h.page.evaluate(s => { const b = document.querySelector(s); if (!b) return; b.click(); (document.querySelector(s) || b).click(); }, sel);
  const live = () => h.ev('(D.cardio || []).filter(r => r[0]).length'), c0 = await live();
  h.state.mode = 'offline'; await h.page.context().setOffline(true);
  await setv(h, 'cdMin', '30'); await dbl('[data-act=cdsave]'); await h.page.waitForTimeout(6000);
  check('no signal, Save session tapped twice: one row, kept on the phone', (await live()) - c0 === 1 && (await h.ev('JSON.parse(localStorage.getItem("gl.cache")).cardio.filter(r => r[0]).length')) - c0 === 1, (await live()) - c0);
  await h.page.evaluate(() => { const d = document.querySelector('#cdSteps'); d.closest('details').open = true; d.value = '9000'; }); await dbl('[data-act=cdsteps]'); await h.page.waitForTimeout(600);
  await h.page.context().setOffline(false); h.state.mode = 'ok'; await h.page.evaluate(() => window.dispatchEvent(new Event('online'))); await h.page.waitForTimeout(4000);
  const sentRows = h.writes.join(' ').match(/"range":"Cardio!A\d+:J\d+"/g) || [], sentSteps = h.writes.join(' ').match(/"Daily!AX\d+","values":\[\[9000\]\]/g) || [];
  check('signal back: the session is sent once and the steps are 9000', sentRows.length === 1 && sentSteps.length >= 1 && !h.errs.length, [sentRows, sentSteps.length, h.errs.slice(0, 1)]);
  const w0 = h.writes.length; await dbl('[data-cddel]'); await h.page.waitForTimeout(800);
  check('Delete tapped twice removes one session and sends one blank row', (await live()) === c0 && (h.writes.slice(w0).join(' ').match(/"range":"Cardio!A\d+:K\d+"/g) || []).length === 1, (await live()) - c0);
  await h.browser.close();
})();
