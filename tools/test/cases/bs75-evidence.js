/* BS75 (Kyle 18 Dec, decisions page A): each coach line has one chip naming the Hypertrophy Encyclopedia section and its
   grade; a tap opens a short summary. Each coach reason maps to one section. */
const { open, check } = require('../lib.js');
(async () => {
  const h = await open({ now: '2026-12-18T18:00:00' });
  const k = (co, dl) => h.ev(`evKey(${JSON.stringify(co)}, { week: ${dl ? 'weeks.findIndex((_, i) => isDl(i))' : 1} })`);
  check('no history: proximity to failure (1.3)', await k({ none: true }) === '1.3');
  check('load up: progressive overload (7.1)', await k({ why: '↑ +2.5 kg · you had more in the tank' }) === '7.1');
  check('hold: progressive overload (7.1)', await k({ why: 'Hold · match last time' }) === '7.1');
  check('deload line: deloads (7.2)', await k({ why: 'Deload · same load, stop at RIR 3–4, no finisher' }) === '7.2');
  check('back after a gap: deloads and time off (7.2)', await k({ why: '↓ about 10% today · quads last trained 12 days ago' }) === '7.2');
  check('pain: joint and tendon pain (6.5)', await k({ why: 'Pain last time · hold, or use the first alternative' }) === '6.5');
  check('form gave out: range of motion (2.1)', await k({ why: 'Hold · form gave out last time. Own the full rep first' }) === '2.1');
  check('off day: recovery markers (6.2)', await k({ why: 'Hold · last time looks like an off day' }) === '6.2');
  check('first set low today: recovery markers (6.2)', await k({ why: '↓ 5–10% for the rest of today · first set came in under your recent sessions' }) === '6.2');
  check('short sleep: sleep (5.8)', await k({ why: 'Hold the load · your sleep averaged 5.5 h over the last 7 nights', r6: true }) === '5.8');
  check('stress: stress outside the gym (5.9)', await k({ why: 'Hold the load · your stress has been above your normal for 2 weeks', r6: true }) === '5.9');
  check('stalled: exercise variation (2.4)', await k({ why: 'Hold · match last time · Stalled 3 sessions: try a swap or a new rep range', stalled: true }) === '2.4');
  check('every key has a summary and a grade', await h.ev('fetch("evb.json").then(r => r.json()).then(T => ["1.3","1.4","2.1","2.4","5.8","5.9","6.2","6.5","7.1","7.2"].every(q => EVB[q] && /^[A-D](-[A-D])?$/.test(EVB[q][1]) && T[q].length > 60))'));
  check('the grade key marks both ends of a range grade (A-B marks A and B)', await h.ev('(evKeyHtml("A-B").match(/class="on"/g) || []).length') === 2 && await h.ev('(evKeyHtml("C").match(/class="on"/g) || []).length') === 1);
  // on the Train tab
  await h.ev('location.hash = "#train"; render()'); await h.page.waitForTimeout(400);
  const n = await h.ev('document.querySelectorAll(".card .coach .evchip").length'), c = await h.ev('document.querySelectorAll(".card .coach").length');
  check('every coach line on the Train tab has one chip', n > 0 && n === c, [n, c]);
  check('the chip reads "Research · grade X" and its label names the book section (W8, 22 Dec)', /^Research · grade [A-D]/.test(await h.ev('document.querySelector(".evchip").textContent')) && /book section \d\.\d/.test(await h.ev('document.querySelector(".evchip").getAttribute("aria-label")')));
  await h.ev('document.querySelector(".evchip").click()'); await h.page.waitForSelector('#evsheet.on', { timeout: 5000 });   // evSheet() fetches evb.json and exev.json before it makes the sheet; 200 ms was too short under CI load
  const t = await h.ev('document.getElementById("evsheet").innerText');
  // spec change 19 Dec (gym note 13:17): the grade text became a compact A-D key row
  check('a tap opens the summary with the section, the grade and what the grade means', /section \d\.\d/i.test(t) && /Strong\s*B?\s*Moderate/i.test(t.replace(/\n/g, ' ')) && /not medical advice/i.test(t), t.slice(0, 200));
  await h.ev('document.querySelector("#evsheet [data-act=evclose]").click()');
  check('Close shuts it', !(await h.ev('document.getElementById("evsheet").classList.contains("on")')));
  await h.ev('SW_ON = { evidence: false }; render()'); await h.page.waitForTimeout(200);
  check('the remote switch turns the chips off', await h.ev('document.querySelectorAll(".evchip").length') === 0);
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})().catch(e => { console.error(e); process.exit(1); });
