// The rest alert outside the app (Kyle 24 Dec 2026): weight first, "Rest over", and never a weight the card does not show.
const { open, check } = require('../lib.js');
const W = { 'Hack squat': 100, 'Seated cable row': 60, 'Single-arm cable pulldown (half-kneeling)': 25, 'Weighted dip (torso forward)': 10, 'Weighted pull-up': 0, 'Standing calf raise': 80, 'Cable lateral raise': 10, 'Romanian deadlift': 102.5 };
const mut = D => { D.log.forEach(r => { const w = +r[0], p = Object.keys(W).find(k => String(r[2]).replace(/ (\(SS-|\[).*$/, '') === k); if (!(w >= 5 && w <= 6) || !p) return;
  while (r.length < 47) r.push(''); const L = String(W[p]), n = Math.min(3, +r[4] || 3); r[7] = L; for (let k = 0; k < n; k++) { r[8 + 2 * k] = '8'; r[9 + 2 * k] = '1'; r[29 + k] = L; } }); };
(async () => {
  const h = await open({ now: '2027-01-28T10:00:00', hash: '#train', mut }); await h.page.waitForTimeout(1200);
  const go = (d, n) => h.ev(`(() => { week = 7; day = ${JSON.stringify(d)}; const x = dayRows(7, day).find(y => y.plain === ${JSON.stringify(n)}); curEx = slideIx(dayRows(7, day), x); render(); return rows.indexOf(x); })()`);
  const log = async (i, k, reps) => { await h.page.evaluate(([i, k, reps]) => { const s = document.querySelectorAll(`.card[data-i="${i}"] .set`)[k]; s.querySelectorAll('[data-a=reps],[data-a=repsL],[data-a=repsR]').forEach(b => { b.value = reps; b.dispatchEvent(new Event('input', { bubbles: true })); }); s.querySelector('.rir button[data-v="1"]').click(); s.querySelector('[data-a=save]').click(); }, [i, k, String(reps)]); await h.page.waitForTimeout(700); };
  const alert = () => h.ev('exApi.restBody()'), box = i => h.page.inputValue(`.card[data-i="${i}"] [data-a=load]`);
  const at = (d, n) => h.ev(`(x => sessApi.restAlert({ r: x.r, k: restKey(x) }))(rows.find(y => y.week === 7 && y.day === ${JSON.stringify(d)} && y.plain === ${JSON.stringify(n)}))`);
  const setBox = (i, v) => h.page.evaluate(([i, v]) => { const l = document.querySelector(`.card[data-i="${i}"] [data-a=load]`); l.value = v; l.dispatchEvent(new Event('change', { bubbles: true })); }, [i, v]);
  let a; const all = []; const ok = (name, a, title, body) => { all.push(a); check(name, a && a.title === title && a.body === body, a); };

  let i = await go('D4', 'Seated cable row'), w = await box(i); await log(i, 0, 9);
  ok('same lift: the weight on the card, the plan reps, the set and its RIR', await alert(), `Rest over: ${w} kg × 8 to 12`, 'Seated cable row, set 2 of 4. RIR 0 to 1');
  check('the row had a coach weight', +w >= 60, w);
  await setBox(i, '72.5');
  ok('a weight changed during the rest is the one in the alert', await alert(), 'Rest over: 72.5 kg × 8 to 12', 'Seated cable row, set 2 of 4. RIR 0 to 1');
  await setBox(i, '');
  ok('an empty weight box: no weight in the alert', await alert(), 'Rest over: 8 to 12 reps', 'Seated cable row, set 2 of 4. RIR 0 to 1');
  await h.ev('(render(), route = "today", render(), 1)');
  ok('from another tab: what the card showed', await alert(), `Rest over: ${w} kg × 8 to 12`, 'Seated cable row, set 2 of 4. RIR 0 to 1');
  await h.ev('(route = "train", render(), 1)');
  await h.ev('(restKeep(), tRow = null, restRestore(), 1)');
  ok('after a restart of the app during the rest', await alert(), `Rest over: ${w} kg × 8 to 12`, 'Seated cable row, set 2 of 4. RIR 0 to 1');

  // away from Train the alert is the one the card gave: a first set that came in low, a typed weight, a sheet read
  const today = () => h.ev('(route = "today", render(), digest(), render(), 1)'), away = async (js, name) => { const a = await h.ev(`(() => { ${js}; return exApi.restBody(); })()`); check(name, a && a.title === 'Rest over' && !/ of /.test(a.body), a); }, train = () => h.ev('(route = "train", render(), 1)');
  await log(i, 0, 4); await h.ev('(() => { const x = dayRows(7, "D4").find(y => y.plain === "Seated cable row"); setR3(x, "cut"); applyMode(); render(); })()'); w = await box(i);
  check('the lighter weight is on the card', +w < 60, w); const low = await alert(); check('the lighter weight is in the alert', low.title.startsWith(`Rest over: ${w} kg`), low);
  await today(); a = await alert(); check('the lighter weight stays from another tab, also after a sheet read', a.title === low.title && a.body === low.body, [low, a]);
  await h.page.waitForTimeout(400); await h.ev('(tRow = null, tAl = null, restRestore(), 1)'); a = await alert(); check('and after a restart there', a.title === low.title, a);
  await away('window.__s = JSON.stringify(D.log[tRow.r - 5]); D.log[tRow.r - 5][10] = "8"; D.log[tRow.r - 5][11] = "1"; D.log[tRow.r - 5][30] = "65"; digest(); render()', 'a set from another phone while away: no weight');
  await h.ev('(D.log[tRow.r - 5] = JSON.parse(window.__s), digest(), render(), 1)'); a = await alert(); check('the same data again: the weight is back', a.title === low.title, a);
  await away('window.__m = ls.get("gl.mode", {}); ls.set("gl.mode", { ...window.__m, "7|D4": { energy: 60 } })', 'today made lighter while away: no weight');
  await h.ev('(ls.set("gl.mode", window.__m), 1)');
  await train(); check('back on Train the kept alert is dropped', await h.ev('tAl === null'));
  await h.ev('(document.querySelectorAll("#view .card[data-i]").forEach(c => c.remove()), 1)'); await today(); await away('', 'Train left with no cards on it (session finished): no old alert'); await train();
  await h.ev('(digest(), 1)'); a = await alert(); check('rows read again and not drawn yet: no weight', a.title === 'Rest over' && a.body === 'Seated cable row, set 2', a);
  await h.ev('(render(), 1)'); a = await alert(); check('drawn again: the weight is back', a.title === low.title, a);
  await h.ev('(tRow = { r: tRow.r + 1, k: tRow.k }, 1)'); a = await alert(); check('another lift on the row (sheet sorted): no weight', a.title === 'Rest over', a);
  await h.ev('(setR3(dayRows(7, "D4").find(y => y.plain === "Seated cable row"), null), applyMode(), render(), 1)');

  // the last set of a lift: the next lift with its own weight
  i = await go('D3', 'Romanian deadlift'); for (let k = 0; k < 3; k++) await log(i, k, 8);
  const j = await h.ev('rows.indexOf(dayRows(7, "D3").find(y => y.plain === "Hack squat"))');
  ok('the next lift: its own weight', await alert(), `Rest over: ${await box(j)} kg × 8 to 12`, 'Next: Hack squat, set 1 of 5');

  await setBox(j, '80'); await today(); a = await alert(); check('a weight typed for the next lift, from another tab', a.title === 'Rest over: 80 kg × 8 to 12', a); await train();

  // a superset round: the partner is next, not the same lift
  i = await go('D3', 'Standing calf raise'); if (await h.ev('!!ssNext(dayRows(7, "D3").find(y => y.plain === "Standing calf raise"))') === false) await h.ev('(ssStore()[ssKey("Standing calf raise", "Cable lateral raise")] = "keep", render(), 1)');
  await log(i, 0, 8);
  { const y = await h.ev('rows.indexOf(dayRows(7, "D3").find(y => y.plain === "Cable lateral raise"))'); ok('a superset: the partner is next', await alert(), `Rest over: ${await box(y)} kg × 12 to 20`, 'Next: Cable lateral raise, set 1 of 5'); }

  i = await go('D4', 'Single-arm cable pulldown (half-kneeling)'); w = await box(i);
  ok('one side at a time', await at('D4', 'Single-arm cable pulldown (half-kneeling)'), `Rest over: ${w} kg × 10 to 15`, 'Single-arm cable pulldown, set 1 of 5, each side. RIR 0 to 1');
  i = await go('D6', 'Weighted dip (torso forward)'); w = await box(i);
  ok('added weight on a bodyweight lift', await at('D6', 'Weighted dip (torso forward)'), `Rest over: +${w} kg × 6 to 12`, 'Weighted dip, set 1 of 3, added weight. RIR 1');
  i = await go('D6', 'Weighted pull-up'); await setBox(i, '0');
  ok('no added weight: bodyweight', await at('D6', 'Weighted pull-up'), 'Rest over: bodyweight × 6 to 10', 'Weighted pull-up, set 1 of 4. RIR 1');
  await go('D5', 'Belt squat');
  ok('a lift with no known weight', await at('D5', 'Belt squat'), 'Rest over: 8 to 12 reps', 'Belt squat, set 1 of 5. RIR 1');

  // a pounds user: the number in the alert is the number in the box
  i = await go('D3', 'Hack squat'); await h.ev('(settings.units = { w: "lb" }, render(), 1)'); w = await box(i);
  { const a = await at('D3', 'Hack squat'); check('a pounds user: the same number as in the box', a && a.title.startsWith(`Rest over: ${w} `), { w, a }); }
  await h.ev('(settings.units = { w: "kg" }, render(), 1)');

  // back-off sets switched on: the weight of the back-off line, not of the top set
  i = await go('D3', 'Hack squat'); await h.ev('(settings.boff = { "Hack squat": 1 }, render(), 1)'); await log(i, 0, 8);
  { const use = await h.page.evaluate(i => (document.querySelector(`.card[data-i="${i}"] [data-sess=bouse]`) || {}).textContent, i), a = await alert();
    check('back-off sets: the weight the card offers', use && a && a.title.includes(use.replace('Use ', '') + ' × '), { use, a }); }
  await h.ev('(delete settings.boff, dayRows(7, "D3").find(y => y.plain === "Hack squat").s[0].reps = "", render(), 1)');

  // units, holds, long names, last set to failure, deload, end of the session
  await go('D3', 'Hack squat');
  const as = (js, undo) => h.ev(`(() => { const x = rows.find(y => y.week === 7 && y.plain === "Hack squat"), o = { ...x, s: x.s }; const m = machOf; ${js}; const a = sessApi.restAlert({ r: x.r, k: restKey(x) }); ${undo || ''}; Object.assign(x, o); return a; })()`);
  w = await box(j);
  for (const [u, t] of [['lb', `${w} lb`], ['pin', `pin ${w}`], ['num', `number ${w}`]]) { await h.ev(`(D.mach.push(["Hack squat", "", "", "", "", "", "", "", "", "${u}"]), 1)`); const a = await as(''); check(`unit ${u}`, a && a.title === `Rest over: ${t} × 8 to 12`, a); await h.ev('(D.mach.pop(), 1)'); }
  a = await as('x.plain = x.name = "Side plank hold"; x.reps = "30-45 s"'); check('a hold is in seconds', a && / 30 to 45 s$/.test(a.title), a);
  a = await as('x.reps = "20-30 s"'); check('plan reps in seconds on any lift', a && / 20 to 30 s$/.test(a.title), a);
  a = await as('x.plain = x.name = "Prone band hip internal and external rotation"'); check('a long name ends at a whole word', a && /^Prone band hip internal and external, set 1 of 5, each side\./.test(a.body), a);
  a = await as('x.rir = "1, last set F"; x.sets = 1'); check('the last set to failure', a && /set 1 of 1\. To failure$/.test(a.body), a);
  a = await h.ev('(() => { const x = rows.find(y => y.week === 7 && y.plain === "Hack squat"), r = x.reps; x.reps = "AMRAP"; const a = sessApi.restAlert({ r: x.r, k: restKey(x) }); x.reps = r; return a; })()'); check('reps that are not a number stay as in the plan', a && /AMRAP$|AMRAP reps$/.test(a.title), a);
  a = await h.ev('(() => { const d = dayRows(7, "D3"), k = d.map(x => x.sets); d.forEach(x => { x.sets = loggedSets(x); }); const a = sessApi.restAlert({ r: d[0].r, k: restKey(d[0]) }); d.forEach((x, i) => { x.sets = k[i]; }); return a; })()');
  ok('the last set of the session', a, 'Rest over', 'Every set of this session is logged.');
  check('every title fits one line on an iPhone (34 characters)', all.every(a => a && a.title.length <= 34), all.map(a => a && a.title));
  check('no errors', !h.errs.length, h.errs); await h.browser.close();
})();
