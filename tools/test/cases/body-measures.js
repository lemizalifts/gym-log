// K1-K8 (Body Composition Measures Part 9, Kyle MR51 22 Dec): 28-day weight trend, calorie advice, weight card, neutral
// weigh-in calendar, Scale Scout at 4, Tape sites and real-change gate, calm mode and teen gates. Checks from Part 9.4.
const { open, check } = require('../lib.js');
const fs = require('fs'), path = require('path');
const NOW = '2027-02-20T09:00:00';   // past the 24 Dec-8 Jan skip
// 4 weigh-ins a week (Mon, Tue, Thu, Sat) up to the test day, a 0.4 kg a week slope, seeded noise
const mut = D => { let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  D.daily.forEach((r, i) => { while (r.length < 60) r.push(''); r[8] = ''; r[9] = ''; }); D._wt = rnd; };
(async () => {
  const h = await open({ now: NOW, hash: '#progress/body', mut, settings: { goals: ['muscle'] } });
  // 1. wtRate on a known series: 0.4 kg/wk, SD 0.3, 4 a week, 28 days -> 0.4 ± 0.15; 11 weigh-ins -> null
  const r1 = await h.ev(`(() => { const t = dailyIndexFor(today0()); let s = 11; const g = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    const nz = () => { let u = 0; for (let k = 0; k < 12; k++) u += g(); return (u - 6) * 0.3; };
    const out = [];
    for (let run = 0; run < 50; run++) { const W = {}; for (let i = t - 27; i <= t; i++) if ([0, 1, 3, 5].includes((i - t + 28) % 7)) W[i] = 80 + 0.4 / 7 * (i - t) + nz(); out.push(wtRate(t, i => W[i] ?? null)); }
    const W2 = {}; let c = 0; for (let i = t - 27; i <= t && c < 11; i++) if ([0, 1, 3, 5].includes((i - t + 28) % 7)) { W2[i] = 80; c++; }
    const avg = out.reduce((a, b) => a + b.rate, 0) / out.length, hw = out.reduce((a, b) => a + b.hw, 0) / out.length;
    return { avg, hw, n: out[0].n, nul: wtRate(t, i => W2[i] ?? null) }; })()`);
  check('wtRate: 0.4 kg a week comes back as 0.4 (mean of 50 runs within 0.05)', Math.abs(r1.avg - 0.4) < 0.05, r1);
  check('wtRate: 95% half-width about 0.15 kg a week (0.08-0.22)', r1.hw > 0.08 && r1.hw < 0.22, r1.hw);
  check('wtRate: 11 weigh-ins = null with a reason', r1.nul.rate === null && /11 of 12/.test(r1.nul.why), r1.nul);
  // 2. calorie advice: 200 seeded runs on target (band 0.1-0.25) -> Keep >= 85%; 0.5% BW/wk over the band -> Take away >= 90%
  const r2 = await h.ev(`(() => { const t = dailyIndexFor(today0()); let s = 3; const g = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    const nz = () => { let u = 0; for (let k = 0; k < 12; k++) u += g(); return (u - 6) * 0.32; };
    const tg = D.targets, set = (l, v) => { const r = tg.find(x => x && String(x[0]).startsWith(l)); if (r) r[1] = String(v); };
    set("Target gain, low", 0.1); set("Target gain, high", 0.25); delete settings.calChg;
    const run = rate => { for (let i = t - 40; i <= t; i++) { const r = D.daily[i]; if (!r) continue; r[8] = [0, 1, 3, 5].includes((i - t + 28) % 7) ? (80 + rate / 7 * (i - t) + nz()).toFixed(2) : ""; } return calAdvice(t); };
    let keep = 0, take = 0; for (let k = 0; k < 200; k++) if (/Keep calories/.test(run(0.175))) keep++;
    for (let k = 0; k < 200; k++) if (/^Take away 150 kcal/.test(run(0.25 + 0.4))) take++;
    return { keep, take, wait: (settings.calChg = isoDay(addD(today0(), -10)), run(0.9)) }; })()`);
  check('calorie advice: on target says Keep in 85%+ of 200 runs', r2.keep >= 170, r2.keep);
  check('calorie advice: 0.5% BW a week over says Take away in 90%+ of 200 runs', r2.take >= 180, r2.take);
  check('calorie advice: waits 28 days after a change', /^Keep calories until/.test(r2.wait), r2.wait);
  // 3. weight card + calendar + DY6 colours, on a real render
  await h.ev(`(() => { delete settings.calChg; saveSettings(); const t = dailyIndexFor(today0()); for (let i = 0; i <= t; i++) { const r = D.daily[i]; if (!r) continue; const on = [0, 1, 3, 5].includes((i - t + 28) % 7); r[8] = on ? (80 + 0.2 / 7 * (i - t) + ((i * 37) % 7 - 3) * 0.08).toFixed(1) : ""; r[9] = (80 + 0.2 / 7 * (i - t)).toFixed(2); }
    const T = D.tape; T.forEach(v => { if (!v) return; const site = v[2]; const w = +v[0]; if (site === "Waist at navel" || site === "Arm R relaxed") { v[1] = ""; v[3] = String((site === "Waist at navel" ? 84 : 36) + (w >= 8 ? (site === "Waist at navel" ? 3 : 0.5) : 0)); v[4] = v[3]; v[5] = v[3]; } if (site === "Chest") { v[3] = "100"; v[4] = "100"; v[5] = String(100 + w); } });
    render(); })()`);
  await h.page.waitForTimeout(500);
  const c = await h.page.evaluate(() => { const v = document.getElementById('view'), cards = [...v.querySelectorAll('section.card')];
    const f = t => cards.find(x => x.querySelector('h2')?.textContent === t);
    const w = f('Body weight'), cal = f('Weigh-in calendar'), dy6 = f('Tape: change per site'), m = f('Measurements');
    const red = el => !el ? null : /var\(--(red|grn)\)/.test(el.outerHTML);
    return { w: w && w.textContent, wUp: w && !!w.querySelector('.kpi .v.up,.kpi .v.down'), cone: !!document.querySelector('.projcone'), cal: !!cal, calRed: red(cal), dy6: dy6 && dy6.textContent, dy6Red: red(dy6), m: m && m.textContent }; });
  check('weight card: 4-week trend KPI shows a number', c.w && /4-week trend, kg a week/.test(c.w), c.w && c.w.slice(0, 300));
  check('weight card: no up/down colour on the KPIs', c.w && !c.wUp);
  check('weight card: the projection is a cone', c.cone);
  check('weigh-in calendar shows and uses no var(--red) or var(--grn)', c.cal && c.calRed === false, c);
  check('DY6 tape chart: site order, labels say real or within spread', c.dy6 && /Waist at navel\+3 cm \(real\)/.test(c.dy6) && /Arm R relaxed\+0\.5 cm \(within measuring spread\)/.test(c.dy6), c.dy6);
  check('DY6 tape chart uses no var(--red) or var(--grn)', c.dy6Red === false);
  check('Chest and flexed sites are not charted or listed', c.dy6 && !/Chest|flexed|Shoulders/.test(c.dy6) && c.m && !/Chest|flexed|Shoulders/.test(c.m), c.m);
  check('Measurements card says the new timing', c.m && /Waist: every 2 weeks or more\. Arms, thighs, calves: every 4 weeks\./.test(c.m));
  // 4. tape: second limb entry inside 4 weeks replaces the first; limbs not before week 6; the sheet keeps both rows
  const t4 = await h.ev(`(() => { const T = [0, 2, 8].map(w => ({ site: "Calf R", week: w, rd: [w === 0 ? 38 : w === 2 ? 38.4 : 40, null, null], date: "" }));
    const u = tapeUse("Calf R", T).map(t => t.week), early = tapeChange("Calf R", T.slice(0, 2)), c2 = tapeChange("Calf R", T);
    return { u, early, d: c2 && +c2.d.toFixed(2) }; })()`);
  check('tape: a second limb entry inside 4 weeks replaces the first', JSON.stringify(t4.u) === '[2,8]', t4);
  check('tape: limbs are not compared before week 6', t4.early === null, t4);
  // 5. Scale Scout done at 4, and its text
  const m5 = await h.ev(`(() => { const wk = Math.max(1, (planFor(today0()) || {}).week || 1) - 1, i0 = riI0(wk); for (let k = 0; k < 7; k++) D.daily[i0 + k][8] = k < 4 ? "80" : ""; return { now: rvMissionNow("Weigh in every morning", wk), txt: rvMission("Weigh in every morning")[1] }; })()`);
  check('Scale Scout: done at 4 weigh-ins in a past week', /Mission done/.test(m5.now), m5);
  check('Scale Scout: asks for 4 or more mornings', m5.txt === 'Weigh in on 4 or more mornings this week.', m5.txt);
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
  // 6. calm mode and under 18: no weight, tape or mission text on Progress, Today or Me
  for (const [name, st] of [['calm mode', { calm: true }], ['under 18', { dob: '2011-03-01', ageOk: { band: 'teen', guardian: true, at: '2026-12-18' } }]]) {
    const g = await open({ now: NOW, hash: '#progress/body', settings: Object.assign({ rvFocus: { 1: 'Weigh in every morning', 2: 'Weigh in every morning' } }, st), mut: D => D.daily.forEach((r, i) => { r[8] = '80'; r[9] = '80'; }) });
    const txt = [];
    for (const hs of ['#progress/body', '#today', '#me']) { await g.page.evaluate(x => { location.hash = x; }, hs); await g.page.waitForTimeout(500); txt.push(await g.page.evaluate(() => document.getElementById('view').textContent)); }
    const all = txt.join(' ');
    const bad = ['Weigh-in calendar', 'Tape: change per site', 'Measurements', 'Scale Scout', 'Calorie advice', '7-day average', 'Since start'].filter(s => all.includes(s));
    if (name === 'calm mode') check(`${name}: no weight, tape or mission text`, !bad.length && !/4-week trend/.test(all), bad);
    else check(`${name}: no weight, tape or mission text (the 4-week trend only if calm mode is off)`, !bad.length, bad);
    check(`${name}: no errors`, !g.errs.length, g.errs.slice(0, 3)); await g.browser.close();
  }
  // 6b. worked-out calories: cal+ keeps the change as an offset, dates it, and sends no Targets!B write from the manual branch
  { const a = await open({ now: NOW, hash: '#me', token: true, settings: { nutri: 'auto', weight: 80, height: 180, age: 30, gender: 'male', goals: ['muscle'] } });
    await a.page.waitForTimeout(600); const n0 = a.writes.length;
    const r = await a.ev(`(() => { const t0 = tgt("Calorie target, now"); document.querySelector('[data-act="cal+"]')?.click(); return { adj: settings.kcalAdj, chg: settings.calChg, t0 }; })()`);
    await a.page.waitForTimeout(1500);
    const w = a.writes.slice(n0).join(' ');
    check('auto calories: cal+ adds 50 to the offset and dates the change', r.adj === 50 && r.chg === '2027-02-20', r);
    check('auto calories: cal+ does not also write the manual target to the sheet', !/Targets!B\d+","values":\[\[\d+\]\][^]*Targets!B\d+","values":\[\[\d+\]\]/.test(w) && !/"range":"Targets!B8","values":\[\[2250\]\]/.test(w), w.slice(0, 300));
    check('auto calories: no errors', !a.errs.length, a.errs.slice(0, 3)); await a.browser.close(); }
  // 6c. under 18 with calm mode off: the 4-week trend only; no calendar, tape or daily weights
  { const g = await open({ now: NOW, hash: '#progress/body', settings: { calm: false, dob: '2011-03-01', ageOk: { band: 'teen', guardian: true, at: '2026-12-18' } }, mut: D => D.daily.forEach(r => { r[8] = '80'; r[9] = '80'; }) });
    await g.page.waitForTimeout(600); const hs = await g.page.evaluate(() => [...document.querySelectorAll('#view h2')].map(e => e.textContent.trim()));
    const txt = await g.page.evaluate(() => document.getElementById('view').textContent);
    check('under 18, calm off: Body weight shows the 4-week trend only', hs.includes('Body weight') && /4-week trend/.test(txt) && !/7-day average|Since start/.test(txt), hs);
    check('under 18, calm off: no weigh-in calendar, tape card or tape chart', !hs.some(t => /Weigh-in calendar|Measurements|^Tape/.test(t)), hs);
    await g.browser.close(); }
  // 6d. lb user: the advice on Me › Calories is in lb
  { const l = await open({ now: NOW, hash: '#me', settings: { units: { w: 'lb' } } });
    const t = await l.ev(`(() => { const t = dailyIndexFor(today0()); for (let i = t - 40; i <= t; i++) if (D.daily[i]) D.daily[i][8] = [0, 1, 3, 5].includes((i - t + 28) % 7) ? (80 + 0.6 / 7 * (i - t)).toFixed(2) : ""; delete settings.calChg; render(); return kgText(calAdvice()); })()`);
    check('lb user: calorie advice text has no kg', /lb a week/.test(t) && !/\bkg\b/.test(t), t);
    await l.browser.close(); }
  // 7. template: Tape has the 7 sites only; Tape Summary real change uses the site default and x 1.5
  const t = JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', '..', 'template.json'))), sh = n => t.sheets.find(s => s.properties.title === n);
  const val = b => b.rowData[0].values.map(c => c.userEnteredValue ? Object.values(c.userEnteredValue)[0] : '');
  const sites = [...new Set(sh('Tape').data.filter(b => b.startRow >= 4).map(b => val(b)[2]))];
  check('template Tape: 7 sites, no flexed, chest or shoulders', sites.length === 7 && !sites.some(s => /flexed|Chest|Shoulders/.test(s)), sites);
  const ts = sh('Tape Summary').data.filter(b => b.startRow >= 4 && b.startRow <= 10).map(val);
  check('template Tape Summary: real change = max(default, 2.77 x TE x 1.5)', ts.length === 7 && /MAX\(2,2\.77\*B5\*1\.5\)/.test(ts[0][2]) && /MAX\(1\.5,2\.77\*B8\*1\.5\)/.test(ts[3][2]), ts.map(r => r[2]));
  const tg = sh('Targets').data.map(val).find(r => r[0] === 'Calorie advice');
  check('template Targets: Calorie advice is no longer the 2-week formula', tg && !/^=/.test(String(tg[1])), tg);
})();
