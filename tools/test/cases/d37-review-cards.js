// D37 (Kyle 18 Dec 23:12, D30 v2 "Yes, build all 14"): the 14 review cards under the Sunday review in Progress > Review, from
// real data, on the phone and on a PC. Checks the cards show with seeded data, the numbers come from that data, the missed-session
// reason and the focus are saved, the focus shows on Today, the month review shows only on the last Sunday of a month,
// and nothing throws when there is no data.
const { open, check, lines } = require('../lib.js');
const SEED = `(() => {
  const put = (i, c, v) => { const r = D.daily[i] || (D.daily[i] = []); const k = colIdx(c); while (r.length <= k) r.push(""); r[k] = String(v); };
  for (const w of [2, 3, 4]) for (const x of rows.filter(x => x.week === w && x.day !== "D6")) { x.load = x.load || "60"; x.s.forEach((z, k) => { if (k < 3) { z.reps = String(8 + (w === 4 ? 1 : 0)); z.rir = "2"; } }); x.hard = String(x.s.length); }
  const sq = rows.find(x => x.week === 4 && x.day === "D1"); sq.flag = "P4@shoulder-r";
  for (let i = 4; i <= 31; i++) { put(i, "U", 55 + (i % 7)); put(i, "V", 52 + (i % 3)); put(i, "AC", 7 + (i % 4) / 4); put(i, "AZ", 3 + (i % 2)); put(i, "K", 2100 + (i % 5) * 80); put(i, "L", 150 + (i % 4) * 8); put(i, "J", 80 + i / 30); }
  D.tape = [[1, "2026-12-14", "Waist at navel", 84, 84.2, 83.8], [3, "2026-12-28", "Waist at navel", 83.5, 83.5, 83.6]];
  D.cardio = [["2027-01-05", "Run", "30", "easy"], ["2027-01-07", "Bike", "40", "hard"]];
  for (const w of [1, 2, 3]) { const r = D.review[w] || (D.review[w] = []); while (r.length <= colIdx("BP")) r.push(""); r[colIdx(reviewGroups()[0][2])] = "ADD"; r[colIdx("BP")] = w === 2 ? "Travel week" : ""; }
  settings.pl = { date: "2027-03-13", name: "British Classic", fed: "British Powerlifting", goal: { squat: 180 }, start: { squat: 150, bench: 100, deadlift: 185 } };
  render(); return sq.plain; })()`;
const cards = async h => (await lines(h), await h.page.evaluate(() => Object.fromEntries([...document.querySelectorAll('#view .rix')].map(e => [e.dataset.ri, e.innerText.replace(/\s+/g, ' ')]))));
(async () => {
  // no data: the cards render with plain empty lines and no errors
  let h = await open({ now: '2027-01-10T10:00:00', hash: '#progress/review', token: true }); await h.page.waitForTimeout(600);
  let c = await cards(h);
  check('no data: cards show, empty ones say so', c[1] && /No food was logged this week/.test(c[4] || '') && /No pain was logged/.test(c[6] || ''), Object.keys(c));
  check('no data: RI5 waits for the first session and never says "missed"', /once you log the first one/.test(c[5] || '') && !/missed/i.test(c[5] || ''), c[5]);
  check('no data: no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
  // seeded week 4 (Sunday 10 Jan 2027), phone
  h = await open({ now: '2027-01-10T10:00:00', hash: '#progress/review', token: true }); await h.page.waitForTimeout(500);
  const sq = await h.ev(SEED); await h.page.waitForTimeout(500); c = await cards(h);
  check('all cards that have data show (13 of 14; month review waits for the last Sunday)', ['1','2','3','4','5','6','7','8','9','10','11','12','14'].every(k => c[k]) && !c[13], Object.keys(c));
  check('RI1 week report: 5 of 6 sessions, same as week 3', /Sessions 5 of 6 same/.test(c[1]), c[1].slice(0, 120));
  check('RI2 next week loads come from the coach', /exercises change/.test(c[2]) && /\d+(\.\d)? kg × \d+/.test(c[2]), c[2].slice(0, 160));
  check('RI3 recovery trend has charts and a normal band', await h.page.evaluate(() => document.querySelectorAll('[data-ri="3"] polyline').length >= 3 && document.querySelectorAll('[data-ri="3"] .riband').length >= 3));
  check('RI4 food week: 7 of 7 days logged', /Days logged 7 of 7/.test(c[4]), c[4].slice(0, 200));
  check('RI5: 5 of 6 planned sessions done, Saturday open with reason chips, no "missed"', /5 of 6 planned sessions done/.test(c[5]) && /Sat ·/.test(c[5]) && !/missed/i.test(c[5]), c[5].slice(0, 100));
  check('RI6 pain check names the lift, the side and lights the body model', c[6].includes('Shoulder (right) · 4 of 10') && await h.page.evaluate(() => /fill="var\(--red\)"/.test(document.querySelector('[data-ri="6"] .ribody').innerHTML)), c[6].slice(0, 160));
  check('RI7 deload check shows the R7 signs, not a score', /of 2 signs/.test(c[7]) && /Readiness check-ins: 14 of 14 days/.test(c[7]) && /next planned deload is week 9/.test(c[7]), c[7].slice(0, 200));
  check('RI8 goal progress: squat goal and the meet', /Squat 150 of 180 kg/.test(c[8]) && /British Classic · British Powerlifting/.test(c[8]) && /9 weeks left/.test(c[8]), c[8]);
  check('RI9 block progress: week 4 of 9, week 9 deload', /Week 4 of 9/.test(c[9]) && /Week 9 is a deload week/.test(c[9]), c[9]);
  check('RI11 cardio week: 70 minutes, 1 hard', /Minutes 70/.test(c[11]) && /Hard sessions 1/.test(c[11]), c[11].slice(0, 120));
  check('RI12 tape compare: the waist of weeks 1 and 3 shows, and 2 weeks is too soon for a change', /Week 3 against week 1/.test(c[12]) && /Waist at navel 84 83.5 too soon/.test(c[12]), c[12]);
  check('RI14 past reviews list earlier decisions and notes', /Week 3 ADD/.test(c[14]) && /Travel week/.test(c[14]), c[14]);
  // missed reason and focus are saved
  await h.page.click('[data-ri="5"] [data-rimiss][data-v="travel"]'); await h.page.waitForTimeout(200);
  await h.page.click('[data-ri="10"] [data-rifoc][data-v="Log every set"]'); await h.page.waitForTimeout(200);
  const s = await h.ev('JSON.stringify([settings.rvMiss, settings.rvFocus])');
  check('missed reason and focus are saved in settings', s === JSON.stringify([{ '4|D6': 'travel' }, { 5: 'Log every set' }]), s);
  // spec change 21 Dec (Kyle, look G1): the picked mission tile turns ink with card-coloured text, every tile has a colour icon
  check('the picked mission tile is ink with card-coloured text', await h.page.evaluate(() => { const on = document.querySelector('[data-ri="10"] .on'), off = document.querySelector('[data-ri="10"] button:not(.on)'); return getComputedStyle(on).backgroundColor === getComputedStyle(off).color && getComputedStyle(on).color === getComputedStyle(off).backgroundColor; }));
  check('every mission tile has an icon, a name and an exact line', await h.page.evaluate(() => [...document.querySelectorAll('[data-ri="10"] .rimsn button')].every(b => b.querySelector('i svg') && b.querySelector('b').textContent && /this week\.$/.test(b.querySelector('small').textContent))));
  // past review opens that week
  await h.page.click('[data-ri="14"] [data-riwk="3"]'); await h.page.waitForTimeout(300);
  check('a past review opens that week', await h.ev('pWeek') === 3);
  check('phone: no PC layout', !(await h.page.evaluate(() => document.documentElement.classList.contains('dsk'))));
  check('seeded: no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
  // focus shows on Today in week 5
  h = await open({ now: '2027-01-12T10:00:00', hash: '#today', token: true, settings: { rvFocus: { 5: 'Log every set' } } }); await h.page.waitForTimeout(600);
  check('the goal shows on Today the next week as a mission name and an exact line', /Mission this week Paper Trail Log every set of every session this week\./i.test(await h.page.evaluate(() => (document.querySelector('#view .rvfocus') || {}).innerText?.replace(/\s+/g, ' ') || '')));   // spec change 21 Dec (Kyle): mission name + exact line
  await h.browser.close();
  // month review on the last Sunday of January, on a PC
  h = await open({ now: '2027-01-31T10:00:00', hash: '#progress/review', token: true }); await h.page.setViewportSize({ width: 1440, height: 900 }); await h.page.waitForTimeout(500);
  await h.ev(SEED); await h.page.waitForTimeout(500); c = await cards(h);
  check('RI13 month review shows on the last Sunday of the month', /Month review January: weeks 3 to 7/.test(c[13] || ''), c[13]);
  const L = await h.page.evaluate(() => { const v = document.getElementById('view'), a = v.firstElementChild.getBoundingClientRect(), R = [...v.querySelectorAll('.rix')], r = R.map(e => Math.round(e.getBoundingClientRect().x)); return { dsk: document.documentElement.classList.contains('dsk'), rw: Math.round(a.width), cw: Math.round(R[0].getBoundingClientRect().width), xs: [...new Set(r)].length }; });
  check('PC: Sunday review spans the page, the cards sit in 2 columns', L.dsk && L.rw > 1.8 * L.cw && L.xs === 2, L);
  check('PC: no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})();
