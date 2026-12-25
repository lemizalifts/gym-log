/* AF batch 2, the session pack in sess.js (loaded the first time Train opens): AF5 rest overtime and the real rest kept on the
   phone, AF9 hold timer for planks and other holds, AF13 glance view, AF16 next lift on the last rest of a lift, AF24 back-off
   sets from today's top set (App Feature Evidence Part 5.6). Also: Train works before sess.js loads, and 320 px fits. */
const { open, check, logSet } = require('../lib.js');
// D1 lift 1 = Squat (a competition lift), D1 lift 7 = Plank (reps column = seconds); weeks 2-4 logged, today = week 5 D1 (Mon 11 Jan)
const fill = (v, plain, load, sets) => { while (v.length < 47) v.push(''); v[2] = plain; v[26] = plain; v[7] = load; sets.forEach(([r, q], k) => { v[8 + 2 * k] = r; v[9 + 2 * k] = q; v[29 + k] = load; }); };
const mut = top => D => { for (let w = 1; w <= 5; w++) { const rs = D.log.filter(r => r[0] === String(w) && r[1] === 'D1'); if (!rs.length) continue;
  fill(rs[0], 'Squat', w > 1 && w < 5 ? String(top) : '', w > 1 && w < 5 ? [['3', '1'], ['5', '2'], ['5', '2']] : []); rs[0][4] = '3-5';
  if (w > 1 && w < 5) fill(rs[1], rs[1][26] || rs[1][2], '100', [['12', '2'], ['12', '2'], ['12', '2']]);
  const p = rs[rs.length - 1]; fill(p, 'Plank', '', w > 1 && w < 5 ? [['40', '2']] : []); p[4] = '30-45'; } };
const NOW = '2027-01-11T18:00:00', POWER = { goals: ['strength'], styles: ['power'], exp: '1to3', trMode: 'str' };
const card = (h, i) => h.page.evaluate(i => (document.querySelector(`.card[data-i="${i}"]`) || {}).innerText || '', i);
(async () => {
  let h = await open({ now: NOW, hash: '#train', mut: mut(140), settings: POWER }); const P = h.page; await P.waitForTimeout(900);
  check('sess.js loads the first time Train opens', await h.ev('!!sessApi && !!document.querySelector("script[src^=\\"sess.js\\"]")'));
  const sq = await h.ev('rows.indexOf(dayRows(week, day).find(x => x.plain === "Squat"))'), pk = await h.ev('rows.indexOf(dayRows(week, day).find(x => x.plain === "Plank"))');
  check('seeded lifts are on today\'s session', sq >= 0 && pk >= 0, [sq, pk]);

  // AF24: opt-in only (an on-by-default would need a COACH_V bump); turned on here for squat; set 1 is the top set
  check('AF24 off by default and the coach version stays 1: no back-off line before set 1', !/Back-off/i.test(await card(h, sq)) && await h.ev('COACH_V === 1'));
  await h.ev('settings.boff = { Squat: 1 }; render()');
  check('AF24 before set 1: says set 1 is the top set', /Set 1 is your top set/.test(await card(h, sq)));
  await logSet(h, sq, 0, 3, 1, 140); await P.waitForTimeout(400);
  const b = JSON.parse(await h.ev(`JSON.stringify(sessApi.backoff(rows[${sq}]))`));
  const want = await h.ev(`(() => { const x = rows[${sq}], e = setE1(140, 3, effQ(1), e1Kind("Squat"), null).e; return loadFor(e, countedReps(5, 2), e1Kind("Squat")); })()`);
  check('AF24 back-off load = top-set e1RM x %1RM at 5 reps + 2 RIR, rounded down to 2.5 kg', b.W % 2.5 === 0 && b.W <= want && b.W > want - 2.5 && b.bR === 5 && b.bQ === 2, [b, want]);
  check('AF24 back-off inside the guards (75-97% of the top set)', b.W <= 140 * 0.97 && b.W >= 140 * 0.75, b.W);
  check('AF24 card line names the weight and the sets', new RegExp(`3 back-off sets of 5 reps at ${b.W} kg, 2 reps in reserve`).test(await card(h, sq)), await card(h, sq));
  const lb = await h.ev(`(() => { const x = rows[${sq}], m = mk(x); saveMach(m, { 9: "lb" }); const t = sessApi.card(x).replace(/<[^>]*>/g, ""); saveMach(m, { 9: "kg" }); return t; })()`);
  check('AF24 a lift logged in lb says lb, not kg', /estimated max at [\d.]+ lb/.test(lb) && !/ kg/.test(lb), lb);
  await P.evaluate(i => document.querySelector(`.card[data-i="${i}"] [data-sess=bouse]`).click(), sq); await P.waitForTimeout(200);
  check('AF24 the back-off line takes the place of the coach line', await P.evaluate(i => getComputedStyle(document.querySelector(`.card[data-i="${i}"] .coach`)).display === 'none', sq));
  check('AF24 "Use" puts the back-off weight in the load box', await P.evaluate(([i, w]) => +document.querySelector(`.card[data-i="${i}"] [data-a=load]`).value === w, [sq, b.W]));
  await logSet(h, sq, 1, 5, 4, b.W); await P.waitForTimeout(400);
  const b2 = JSON.parse(await h.ev(`JSON.stringify(sessApi.backoff(rows[${sq}]))`));
  check('AF24 an easy back-off set (RIR target + 2) adds about 2.5% once', b2.W > b.W && b2.W <= b.W * 1.025 + 2.5 && /easy/.test(b2.note), b2);

  // AF5: the rest counts up past zero in another colour; the real rest is kept on the phone
  await P.clock.runFor(200 * 1000); await P.waitForTimeout(300);
  const ov = await P.evaluate(() => ({ t: document.querySelector('#tT').textContent, over: document.querySelector('#timer').classList.contains('over'), bg: getComputedStyle(document.querySelector('#timer')).backgroundColor }));
  check('AF5 rest overtime: "+m:ss" and class over', /^\+\d+:\d\d$/.test(ov.t) && ov.over, ov);
  check('AF5 overtime has its own colour', ov.bg === 'rgb(242, 179, 61)', ov.bg);
  await P.evaluate(() => document.querySelector('#tSkip').click()); await P.waitForTimeout(200);
  const rr = await h.ev('ls.get("gl.rr", {})["2027-01-11|Squat"]');
  check('AF5 real rest after set 2 kept on this phone', rr && rr.length === 1 && rr[0][0] === 1 && rr[0][1] >= 195 && rr[0][1] < 400, rr);
  await h.ev('render()'); await P.waitForTimeout(200);
  check('AF5 the card shows the rest taken', /Rest taken \d+:\d\d after set 2/i.test(await card(h, sq)), await card(h, sq));

  // AF16: rest after the last set of the squat names the next lift and its first weight
  await logSet(h, sq, 2, 5, 2, b2.W); await P.waitForTimeout(200); await logSet(h, sq, 3, 5, 2, b2.W); await P.waitForTimeout(400);
  const nx = await P.evaluate(() => (document.querySelector('#tNx') || {}).textContent || '');
  check('AF16 last rest of a lift: "Next: <lift>, first set <weight>."', /^Next: .+, first set [\d.]+ kg\.$/.test(nx) && !/Squat/.test(nx), nx);
  const gp = await h.ev(`(() => { const y = dayRows(week, day)[1], g0 = y.gap; y.gap = 20; sessApi.rest(rows[${sq}], 3, 60); const t = $("tNx").textContent, L = coach(y).load, w = fmtL(mk(y), gapLoad(y, L, 20)); y.gap = g0; return { t, w, full: fmtL(mk(y), L) }; })()`);
  check('AF16 a lift that starts lighter after a gap: the line names the lighter load, as the card does', gp.t.endsWith(`first set ${gp.w}.`) && gp.w !== gp.full, gp);
  await P.evaluate(() => document.querySelector('#tSkip').click()); await P.waitForTimeout(150);
  check('AF16 the line goes with the rest', !(await P.evaluate(() => !!document.querySelector('#tNx'))));
  check('AF24 no back-off line once every set is logged', !/Back-off sets/i.test(await card(h, sq)));

  // AF9: Plank card says Seconds and has a hold timer that writes the seconds into the next set
  check('AF9 hold lift: column says Seconds, Hold timer button', await P.evaluate(i => { const c = document.querySelector(`.card[data-i="${i}"]`); return /Seconds/.test(c.querySelector('.sh').textContent) && !!c.querySelector('[data-sess=hold]'); }, pk));
  check('AF9 lifts with reps keep "Reps"', await P.evaluate(i => /Reps/.test(document.querySelector(`.card[data-i="${i}"] .sh`).textContent), sq));
  await P.evaluate(i => document.querySelector(`.card[data-i="${i}"] [data-sess=hold]`).click(), pk); await P.waitForTimeout(200);
  check('AF9 hold timer opens with 10 s to get ready', await P.evaluate(() => !document.querySelector('#shold').hidden && /Get ready/.test(document.querySelector('#shold').innerText) && /0:1\d|0:0\d/.test(document.querySelector('#shold .sbig').textContent)));
  await P.clock.runFor(10000 + 37000); await P.waitForTimeout(300);
  check('AF9 past the 30 s goal it counts up', await P.evaluate(() => document.querySelector('#shold').dataset.k === 'over' && /^\+0:0[67]$/.test(document.querySelector('#shold .sbig').textContent)), await P.evaluate(() => document.querySelector('#shold .sbig').textContent));
  await P.evaluate(() => document.querySelector('[data-sess=hstop]').click()); await P.waitForTimeout(200);
  check('AF9 Stop writes the seconds into the first empty set', await P.evaluate(i => document.querySelector('#shold').hidden && ['37', '36', '38'].includes(document.querySelector(`.card[data-i="${i}"] [data-a=reps]`).value), pk), await P.evaluate(i => document.querySelector(`.card[data-i="${i}"] [data-a=reps]`).value, pk));
  // a slow press: the 250 ms clock runs between finger down and finger up, and the press must still count
  const slow = async sel => { const b = await P.locator(sel).boundingBox(); await P.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await P.mouse.down(); await P.clock.runFor(1100); await P.mouse.up(); await P.waitForTimeout(100); };
  const openHold = async () => { await P.evaluate(i => document.querySelector(`.card[data-i="${i}"] [data-sess=hold]`).click(), pk); await P.waitForTimeout(100); };
  await openHold(); await slow('#shold [data-sess=hstop]');
  check('AF9 a slow press on Cancel closes the hold timer', await P.evaluate(() => document.querySelector('#shold').hidden));
  if (await P.evaluate(() => !document.querySelector('#shold').hidden)) await P.keyboard.press('Escape');
  await openHold(); await slow('#shold [data-sess=hgo]');
  check('AF9 a slow press on Start now starts the hold, and only Stop is left, with the focus on it', await P.evaluate(() => { const b = [...document.querySelectorAll('#shold .sbtns .btn')].filter(x => x.offsetParent); return document.querySelector('#shold').dataset.k === 'work' && b.length === 1 && b[0].textContent === 'Stop and log' && document.activeElement === b[0]; }));
  await P.clock.runFor(4000); await slow('#shold [data-sess=hstop]');
  const held = await P.evaluate(i => { const r = [...document.querySelectorAll(`.card[data-i="${i}"] [data-a=reps]`)][1], v = r && r.value; if (r) { r.value = ''; r.dispatchEvent(new Event('input', { bubbles: true })); } return { shut: document.querySelector('#shold').hidden, v }; }, pk);
  check('AF9 a slow press on Stop closes the timer and writes the seconds into the next set', held.shut && +held.v >= 5 && +held.v <= 7, held);
  if (!held.shut) await P.keyboard.press('Escape');
  check('AF9 a lift with reps has no hold timer', !(await P.evaluate(i => !!document.querySelector(`.card[data-i="${i}"] [data-sess=hold]`), sq)));
  check('AF9 a hang clean or snatch is a lift with reps, not a hold', await h.ev('["Hang clean", "Hang power clean", "Hang snatch", "Dumbbell hang snatch", "Hang high pull"].every(n => !sessApi.hold({ plain: n })) && sessApi.hold({ plain: "Dead hang" }) && sessApi.hold({ plain: "Hang" })'));
  check('AF9 a fast double tap on Start now does not end the hold', await h.ev(`(() => { sessApi.holdOpen(${sq}); const q = s => document.querySelector("#shold [data-sess=" + s + "]"); q("hgo").click(); q("hstop").click(); const on = !$("shold").hidden; document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })); return on && $("shold").hidden; })()`));
  check('AF9 hold names: plank, dead hang, farmer carry yes; plank shoulder tap, side plank hip dip no', await h.ev('["Plank", "Dead hang", "Farmer carry", "Side plank", "Bear plank hold"].every(n => sessApi.hold({ plain: n })) && !["Plank shoulder tap", "Side plank hip dip", "Body saw", "Leg press (feet low)"].some(n => sessApi.hold({ plain: n }))'));

  // AF13: glance view from the card pill; a tap anywhere or Escape closes it
  const li = await h.ev('rows.indexOf(dayRows(week, day)[1])');
  await P.evaluate(i => document.querySelector(`.card[data-i="${i}"] [data-sess=glance]`).click(), li); await P.waitForTimeout(300);
  const g = await P.evaluate(() => { const e = document.querySelector('#sglance'), l = e.querySelector('.sline'); return { on: !e.hidden, t: l.innerText, fs: parseFloat(getComputedStyle(l.children[1]).fontSize) }; });
  const gt = await P.evaluate(i => { const c = document.querySelector(`.card[data-i="${i}"]`), n = [...c.querySelectorAll('.set')].find(s => !s.classList.contains('saved')); return { card: n && n.querySelector('[data-a=reps]').placeholder, glance: document.querySelector('#sglance .sline span:nth-child(3)').textContent }; }, li);
  check('AF13 glance view shows the target of the next set, as the card does', gt.glance === '× ' + gt.card, gt);
  check('AF13 glance view: lift, weight, reps and rest on one huge line (64 px)', g.on && /Leg press/i.test(g.t) && /kg/.test(g.t) && /×/.test(g.t) && g.fs === 64, g);
  // the rest clock changes between finger down and finger up, on the text and on the close button
  for (const sel of ['#sglance .sline span:last-child', '#sglance .sx']) {
    if (await P.evaluate(() => document.querySelector('#sglance').hidden)) await P.evaluate(i => document.querySelector(`.card[data-i="${i}"] [data-sess=glance]`).click(), li);
    await h.ev('(tEnd = Date.now() + 60000, tTot = 60000, tLast = 0, $("timer").classList.remove("go", "over"), $("timer").classList.add("on"), clearInterval(tInt), tInt = setInterval(tick, 250), tick(), 1)');
    await P.clock.runFor(300); await slow(sel);
    check(`AF13 a slow press closes the glance view while a rest runs (${sel})`, await P.evaluate(() => document.querySelector('#sglance').hidden));
  }
  await P.evaluate(i => { if (document.querySelector('#sglance').hidden) document.querySelector(`.card[data-i="${i}"] [data-sess=glance]`).click(); }, li);
  await P.mouse.click(200, 300); await P.waitForTimeout(150);
  check('AF13 a tap anywhere closes it', await P.evaluate(() => document.querySelector('#sglance').hidden));
  await P.evaluate(i => document.querySelector(`.card[data-i="${i}"] [data-sess=glance]`).click(), li); await P.evaluate(() => { location.hash = '#today'; }); await P.waitForTimeout(400);
  check('AF13 a move to another page closes the glance view', await P.evaluate(() => document.querySelector('#sglance').hidden));
  await P.evaluate(() => { location.hash = '#train'; }); await P.waitForTimeout(400);
  await P.evaluate(i => document.querySelector(`.card[data-i="${i}"] [data-sess=glance]`).click(), li); await P.keyboard.press('Escape'); await P.waitForTimeout(150);
  check('AF13 Escape closes it', await P.evaluate(() => document.querySelector('#sglance').hidden));

  // AF24 switch: Turn off keeps the choice in settings
  await h.ev(`rows[${sq}].s.forEach(z => { z.reps = ""; z.rir = ""; z.v = ""; }); render()`); await P.waitForTimeout(200);
  await P.evaluate(i => document.querySelector(`.card[data-i="${i}"] [data-sess=booff]`).click(), sq); await P.waitForTimeout(200);
  check('AF24 Turn off is kept per lift and the line goes', await h.ev('settings.boff.Squat === 0') && !/Back-off/.test(await card(h, sq)));

  // Train works with no sess.js (before it loads, or if it fails)
  await h.ev('sessApi = null; render()'); await P.waitForTimeout(200);
  await logSet(h, li, 0, 10, 2, 100); await P.waitForTimeout(300);
  check('Train works without sess.js: cards draw, a set saves, the rest timer runs', await h.ev(`loggedSets(rows[${li}]) === 1`) && await P.evaluate(() => document.querySelector('#timer').classList.contains('on') && !document.querySelector('#view [data-sess]')));
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();

  // AF5 review fixes (PR 428): the rest ends when the next set starts, not at the next save; "Your plan says" is the plan's
  // rest, not the smart-rest time; a superset walk (15 s) is not kept as a rest
  h = await open({ now: NOW, hash: '#train', mut: mut(140), settings: POWER }); await h.page.waitForTimeout(900);
  { const P = h.page, lp = await h.ev('rows.indexOf(dayRows(week, day)[1])'), rr = () => h.ev(`ls.get("gl.rr", {})["2027-01-11|" + rows[${lp}].plain] || null`);
    // smart rest moves this rest off the plan's: a compound at RIR 1 gets 3 min against a 2 min plan, another lift at RIR 2 gets 2 min against 3 min
    const cmp = await h.ev(`restIsComp(rows[${lp}])`), PL = cmp ? 120 : 180, SR = cmp ? 180 : 120, Q = cmp ? 1 : 2, mm = s => Math.floor(s / 60) + ':00';
    await h.ev(`(prog[rows[${lp}].plain] = prog[rows[${lp}].plain] || {}).rest = "${PL / 60} min"; D.prog.filter(v => v && v[16] === rows[${lp}].orig).forEach(v => { v[13] = "${PL / 60} min"; }); settings.smartRest = true; render()`); await P.waitForTimeout(200);
    await logSet(h, lp, 0, 10, Q, 100); await P.waitForTimeout(200);
    const r0 = await h.ev('JSON.stringify({ plan: (ls.get("gl.rr0", null) || {}).plan, tot: Math.round(tTot / 1000) })');
    check('AF5 "Your plan says" uses the plan\'s rest, not the smart rest on the timer', r0 === `{"plan":${PL},"tot":${SR}}`, r0);
    await P.clock.runFor(SR * 1000); await P.clock.runFor(45 * 1000);   // the full rest, then a 45 s set with no tap on the phone
    await logSet(h, lp, 1, 10, Q, 100); await P.waitForTimeout(200);
    check('AF5 a rest that ends only at the next save is not kept (it would count the 45 s set as rest)', (await rr()) === null, await rr());
    await P.clock.runFor(100 * 1000); await P.focus(`.card[data-i="${lp}"] [data-a=load]`); await P.waitForTimeout(100);   // 1:40 rest, then the load box for the next set
    await P.clock.runFor(45 * 1000); await P.evaluate(() => document.activeElement.blur());
    await logSet(h, lp, 2, 10, Q, 100); await P.waitForTimeout(200);
    const v = await rr();
    check('AF5 the rest ends at the first touch on the next set\'s load box: 1:40, not 2:25', v && v.length === 1 && v[0][0] === 1 && v[0][1] >= 99 && v[0][1] <= 102 && v[0][2] === PL, v);
    await h.ev('render()'); await P.waitForTimeout(200);
    check('AF5 card: "Rest taken 1:40 after set 2. Your plan says <plan>."', new RegExp(`Rest taken 1:4[01] after set 2\\. Your plan says ${mm(PL)}\\.`, 'i').test(await card(h, lp)), await card(h, lp));
    await P.evaluate(() => document.querySelector('#tSkip').click());
    // a round of a superset: startRest gets "straight into" the partner (ssNext stands in for a seeded superset)
    const ss = await h.ev('(() => { const a = dayRows(week, day).filter(x => loggedSets(x) === 0 && !/Plank|Squat/.test(x.plain)).slice(0, 2); const o = ssNext; ssNext = x => x === a[0] ? { y: a[1], round: false, n: 2 } : o(x); return a.map(x => rows.indexOf(x)); })()'); await logSet(h, ss[0], 0, 10, 2, 50); await P.waitForTimeout(200);
    const g = await h.ev('JSON.stringify({ rr0: ls.get("gl.rr0", null), tot: Math.round(tTot / 1000) })');
    check('AF5 the 15 s superset walk is not kept as a rest', g === '{"rr0":null,"tot":15}', [ss, g]);
    check('no errors (rest end)', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close(); }

  // AF24 readiness: a top set 5%+ under the last sessions = one back-off set fewer at RIR 2+; off by default for the Muscle type
  h = await open({ now: NOW, hash: '#train', mut: mut(150), settings: { ...POWER, boff: { Squat: 1 } } }); await h.page.waitForTimeout(900);
  await logSet(h, sq, 0, 3, 1, 135); await h.page.waitForTimeout(400);
  const r = JSON.parse(await h.ev(`JSON.stringify(sessApi.backoff(rows[${sq}]))`));
  check('AF24 readiness: top set under the last sessions = 1 back-off set fewer', r.down >= 5 && r.n === 2 && r.bQ >= 2 && /under your last sessions/.test(await card(h, sq)), r);
  await h.browser.close();
  h = await open({ now: NOW, hash: '#train', mut: mut(140), settings: POWER }); await h.page.waitForTimeout(900);
  await logSet(h, sq, 0, 3, 1, 140); await h.page.waitForTimeout(400);
  check('AF24 Strength type on squat: after set 1 (RIR 1) the card offers "Turn on", nothing is on by itself', /Work out the weight of your next sets from this top set/.test(await card(h, sq)) && !/back-off sets? of \d+ reps at/.test(await card(h, sq)));
  await h.browser.close();
  h = await open({ now: NOW, hash: '#train', mut: mut(140), settings: { styles: ['pump'], exp: '1to3' } }); await h.page.waitForTimeout(900);
  check('AF24 Muscle type: no back-off line by default', !/Back-off/.test(await card(h, sq)));
  await h.page.evaluate(i => { const c = document.querySelector(`.card[data-i="${i}"]`), s = c.querySelector('[data-k="0"]'), ld = c.querySelector('[data-a=load]');
    ld.value = '140'; ld.dispatchEvent(new Event('input', { bubbles: true })); const r = s.querySelector('[data-a=reps]'); r.value = '2'; r.dispatchEvent(new Event('input', { bubbles: true }));
    s.querySelector('.rir button[data-v="S"]').click(); s.querySelector('[data-a=save]').click(); }, sq); await h.page.waitForTimeout(400);
  check('AF24 a strength set (STR) as set 1 offers "Turn on"', /Work out the weight of your next sets from this top set/.test(await card(h, sq)));
  await h.page.evaluate(i => document.querySelector(`.card[data-i="${i}"] [data-sess=boon]`).click(), sq); await h.page.waitForTimeout(300);
  check('AF24 Turn on shows the back-off weight', await h.ev('settings.boff.Squat === 1') && /back-off sets? of \d+ reps at/.test(await card(h, sq)));
  await h.browser.close();

  // 320 px: no sideways scroll on Train or in the glance view
  h = await open({ now: NOW, hash: '#train', mut: mut(140), settings: POWER, vp: [320, 640] }); await h.page.waitForTimeout(900);
  await logSet(h, sq, 0, 3, 1, 140); await h.page.waitForTimeout(400);
  const wide = () => h.ev(`[...document.querySelectorAll("#deck > *")[curEx].querySelectorAll(".sbo, .srest, .shl, .sgl, .sbo .btn"), document.querySelector("#tNx"), document.querySelector("#timer .wrap"), ...document.querySelectorAll("#sglance:not([hidden]) :is(.sbox, .sline span, .sx)")].filter(e => e && (e.scrollWidth > e.clientWidth + 1 || e.getBoundingClientRect().right > innerWidth + 1 || e.getBoundingClientRect().left < -1)).map(e => e.className || e.id).concat(document.documentElement.scrollWidth > innerWidth ? ["page"] : [])`);
  await logSet(h, sq, 1, 5, 2, 130); await h.page.waitForTimeout(300);
  check('320 px: the new lines on the card, the timer and the next-lift line fit', !(await wide()).length && await h.ev('document.querySelectorAll("#deck > *")[curEx].querySelectorAll(".sbo, .srest").length') >= 1, await wide());
  await h.page.evaluate(i => document.querySelector(`.card[data-i="${i}"] [data-sess=glance]`).click(), sq); await h.page.waitForTimeout(200);
  check('320 px: glance view fits', !(await wide()).length && await h.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), await wide());
  check('no errors (320)', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})();
