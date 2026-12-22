/* Coach hunt 22 Dec (Kyle's break-the-app playbooks, coach part). Values the Train page never allows still reach the coach
   from the sheet and from imports, and some real patterns gave loads no one could lift. Each check is one case that failed on 1.274.0:
   RIR 99 or -3 and reps 9999 or -5 typed in the sheet; a 3x load saved past the "Are you sure?" question; 30 reps to failure in a
   6-10 range (+55% in one session); a month off with no "Done at" stamps (load still went up); the top of a machine reached
   30 reps but the slow-tempo stage asked for 10 reps at RIR 1; a pasted 2147483648 kg; NaN in the Plan session headline. */
const { open, check } = require('../lib.js');
const EX = /Incline press machine/;
const fill = (v, load, sets, at, flag) => { while (v.length < 48) v.push(''); v[7] = load; sets.forEach(([r, q], k) => { v[8 + 2 * k] = r; v[9 + 2 * k] = q; v[29 + k] = load; }); if (at) v[47] = at; if (flag) v[18] = flag; };
const S = (r, q, n = 3) => Array.from({ length: n }, () => [r, q]);
const coachAt = async (wk, now = '2026-12-30T09:00:00', ren) => {   // ren: the lift's new name in Log and Program (an assisted lift)
  const nm = v => ren ? v.map(c => typeof c === 'string' ? c.replace(EX, ren) : c) : v;
  const h = await open({ now, hash: '#today', mut: D => { D.log = D.log.map(nm); D.prog = D.prog.map(nm); D.log.forEach(r => { if (wk[r[0]] && (ren ? (r[2] || '').includes(ren) : EX.test(r[2] || ''))) fill(r, ...wk[r[0]]); }); } });
  const q = Math.max(...Object.keys(wk).map(Number)) + 1, rx = ren ? JSON.stringify(ren) : 'null';
  const c = JSON.parse(await h.ev(`JSON.stringify(coach(rows.find(x => (${rx} ? x.name.includes(${rx}) : /Incline press machine/.test(x.name)) && x.week === ${q})))`));
  c.errs = h.errs.slice(0, 2); await h.browser.close(); return c;
};
(async () => {
  let c = await coachAt({ 1: ['50', S('10', '99')] });
  check('RIR 99 typed in the sheet counts as RIR 5 (the e1RM model top), not +127.5 kg', c.load <= 60 && !c.errs.length, c);
  c = await coachAt({ 1: ['50', S('10', '-3')] });
  check('RIR -3 counts as 0', c.load === 52.5, c);
  c = await coachAt({ 1: ['50', S('9999', '2')] });
  check('reps 9999 are not a set: no load of 12,665 kg', c.none || c.load <= 60, c);
  c = await coachAt({ 1: ['50', S('-5', '2')] });
  check('reps -5 are not a set', c.none || c.load >= 50, c);
  c = await coachAt({ 1: ['2147483648', S('10', '2')] });
  check('a pasted 2147483648 kg is no base for a load', c.none, c);
  c = await coachAt({ 1: ['50', S('10', '2')], 2: ['150', S('10', '2')] });
  check('a 3x load after a normal session holds the load of the session before and says why', c.load === 50 && c.typo && /looks like a typo/.test(c.why), c);
  c = await coachAt({ 1: ['100', S('10', '2')], 2: ['40', S('10', '2')] });
  check('a lighter load on purpose (100 then 40) is followed, never answered with the old 100', !c.typo && c.load < 60, c);
  c = await coachAt({ 1: ['100', S('10', '2')], 2: ['40', S('10', '2')], 3: ['40', S('7', '2')] });
  check('an off day after a lighter load on purpose holds that load, not less (the drop is not the earlier bad day)', c.load >= 40 && c.load < 50, c);
  c = await coachAt({ 1: ['20', S('8', '2')], 2: ['45', S('8', '2')] }, undefined, 'Assisted dip machine');
  check('an assisted lift eased on purpose (stack 20 then 45) is followed, not answered with the old 20', !c.none && c.load >= 40, c);
  c = await coachAt({ 1: ['50', S('10', '2')], 2: ['150', S('10', '2')], 3: ['150', S('10', '2')] });
  check('a second session at the new load shows it was real: the coach follows it', c.load >= 150 && !c.typo, c);
  c = await coachAt({ 1: ['50', S('10', '2')], 2: ['150', S('10', '2')], 3: ['50', S('10', '2')] });
  check('back at 50 after a 150 typo: the 50 is not called a typo', c.load >= 50 && c.load < 60 && !c.typo, c);
  c = await coachAt({ 1: ['100', S('10', '2')], 2: ['45', S('10', '2'), '', 'P5'] });
  check('a lighter session with pain 5 is not a typo: the pain rule speaks', !c.typo && /^Pain/.test(c.why), c);
  c = await coachAt({ 0: ['30', S('10', '3')], 1: ['60', S('10', '2')] });
  check('week 1 at twice the light intro load is not a typo', !c.typo && c.load >= 60, c);
  c = await coachAt({ 1: ['50', S('30', '0')] });
  check('30 reps to failure in a 6-10 range: at most about 10% more in one session (was +27.5 kg)', c.load > 50 && c.load <= 55 && /high-rep sets/.test(c.why), c);
  c = await coachAt({ 1: ['50', S('12', '1')] });
  check('a normal top-of-range session still adds load as before', c.load === 52.5 || c.load === 55, c);

  // a month off with no "Done at" stamps (rows typed in the sheet, imported or older than 1.99.0)
  for (const stamp of [true, false]) {
    const h = await open({ now: '2027-01-25T09:00:00', hash: '#train', mut: D => D.log.forEach(r => { if (r[0] === '1') fill(r, '50', S('10', '2'), stamp ? `2026-12-${String(14 + ({ D1: 0, D2: 1, D3: 2, D4: 3, D5: 4, D6: 5 })[r[1]]).padStart(2, '0')}T10:00` : ''); }) });
    const r = JSON.parse(await h.ev(`JSON.stringify((() => { const p = planFor(today0()), x = rows.find(y => y.week === p.week && y.day === p.code && y.plain === "Pendulum squat"); return { gap: x.gap, sets: x.sets, base: x.setsBase }; })())`));
    r.card = await h.page.evaluate(() => [...document.querySelectorAll('.card[data-i]')].find(c => /Pendulum squat/.test(c.innerText))?.querySelector('.coach')?.innerText || '');
    check(`38 days off ${stamp ? 'with' : 'without'} stamps: half the sets and about 25% less load`, r.gap === 38 && r.sets === Math.round(r.base * 0.5) && /about 25% today/.test(r.card) && !h.errs.length, r);
    await h.browser.close();
  }

  // own training days Mon, Wed, Fri: an unstamped D3 row counts on Friday, not Wednesday
  { const h = await open({ now: '2026-12-30T09:00:00', hash: '#today', settings: { wdays: [0, 2, 4], days: 3, planDays: 3 }, mut: D => { D.prog.forEach(v => { if (v) v[1] = ''; }); D.log.forEach(r => { if (r[0] === '1') fill(r, '50', S('10', '2')); }); } });
    const d = await h.ev(`(() => { const x = rows.find(y => y.week === 1 && y.day === "D3" && loggedSets(y)), y2 = rows.find(y => y.week === 1 && y.day === "D2" && loggedSets(y)); const p = z => { const t = new Date(atMs(z)); t.setHours(0, 0, 0, 0); return (planFor(t) || {}).code; }; return [p(x), p(y2), x && new Date(atMs(x)).getDay(), JSON.stringify(codeDays()), JSON.stringify(trainOrder())]; })()`);
    check('an unstamped row is dated on a day the plan trains that code (own days Mon, Wed, Fri)', d[0] === 'D3' && d[1] === 'D2' && d[2] === 5 && d[3] === 'null', d);
    await h.browser.close(); }

  // a new block started on another phone: this phone's 04:00 marks and review steps of the old block do not count
  { const h = await open({ now: '2026-12-30T09:00:00', hash: '#today', settings: { lastBlock: { n: 1, at: '2026-12-13' } }, ls: { 'gl.rvauto': { 1: { at: 1, got: [['Chest', 'ADD']] }, _b: '2026-09-07' }, 'gl.rvsteps': { 1: { sets: 1 } } } });
    const r = await h.ev(`[rvAutoLine(1), JSON.stringify(lsBlk("gl.rvsteps")), (lsBlkSet("gl.rvauto", { 2: { got: [] } }), lsBlk("gl.rvauto")._b === isoOf(start)), (start = new Date(2027, 1, 1), JSON.stringify(lsBlk("gl.rvsteps")))]`);
    check('04:00 marks of another block read as empty; steps saved before the update are kept in their block but not in a later one; new ones carry the block', r[0] === '' && r[1] === '{"1":{"sets":1}}' && r[2] === true && r[3] === '{}', r);
    await h.browser.close(); }

  // isDl() named week 9 the deload week for every plan: a 6-week builder block coached its real deload week 6 as a normal
  // week (load up) and a 12-week block cut week 9 to deload loads (Periodisation book PZ8)
  for (const W of [6, 12]) {
    const h = await open({ now: '2026-12-15T09:00:00', hash: '#plan/build', token: true });
    const r = await h.ev(`(async () => { const o = pbDefaults(); o.weeks = ${W}; const p = pbBuild(o); try { await writePlan(p, { force: true }); } catch (e) {} return [p.weeks[p.weeks.length - 1].deload, isDl(${W}), isDl(9), settings.dlWeek]; })()`);
    check(`a ${W}-week builder block: week ${W} is the deload week and week 9 is not`, r[0] === true && r[1] === true && r[2] === false, r);
    await h.browser.close();
  }
  { const h = await open({ now: '2026-12-15T09:00:00', hash: '#plan/build', token: true });
    const r = await h.ev(`(async () => { const o = pbDefaults(); o.weeks = 9; const p = pbBuild(o); p.weeks.forEach(w => w.deload = false); try { await writePlan(p, { force: true }); } catch (e) {} return [isDl(9), settings.dlWeek]; })()`);
    check('an imported plan with no deload flag keeps week 9 as the deload week (the sheet still holds half sets there)', r[0] === true && r[1] === 9, r);
    await h.browser.close(); }
  { const h = await open({ now: '2026-12-15T09:00:00', hash: '#today' });
    check('a sheet with no plan record keeps week 9 as the deload week (the 9-week template)', await h.ev(`isDl(9) && !isDl(8)`));
    await h.browser.close(); }

  // machine at its heaviest setting: the slow-tempo stage moves on at 30 slow reps, so it must not ask for 10 at RIR 1
  { const h = await open({ now: '2026-12-21T09:00:00', hash: '#today', mut: D => D.log.forEach(r => { if (r[0] === '1' && EX.test(r[2] || '')) fill(r, '100', S('30', '0')); }) });
    const r = JSON.parse(await h.ev(`JSON.stringify((() => { const x = rows.find(y => /Incline press machine/.test(y.name) && y.week === 2); settings.mtop = { [mk(x)]: 100 }; return coach(x); })())`));
    check('machine maxed after 30 reps: slow lowering, target up to 30 reps (was 10 at RIR 1)', r.top && r.load === 100 && r.reps === 30 && /lower over 3 s/.test(r.why), r);
    await h.browser.close(); }

  // junk reps in the sheet: the Plan session headline said "× NaN"
  { const h = await open({ now: '2026-12-27T10:00:00', hash: '#plan', mut: D => D.log.forEach(r => { if (r[0] === '1' || r[0] === '2') fill(r, '50', [['about 10', '2'], ['9999', '1']]); }) });
    await h.page.waitForTimeout(600); const t = await h.page.evaluate(() => document.body.innerText);
    check('no NaN in the Plan session headlines with junk reps', !/NaN/.test(t) && !h.errs.length, (t.match(/[^\n]*NaN[^\n]*/) || [''])[0]);
    await h.browser.close(); }
  // U3: a coach code pasted with its message ("Coach code: gymbro123456789") lost its first letters to the box's 24-letter
  // limit and kept the words ("coachcodegymbro12"), so no clip ever matched
  { const h = await open({ now: '2026-12-20T18:00:00', hash: '#me/demos' }); await h.page.waitForTimeout(400);
    await h.page.focus('#pCoach'); await h.page.keyboard.insertText('Coach code: gymbro123456789 '); await h.page.keyboard.press('Tab'); await h.page.waitForTimeout(300);
    const r = await h.ev(`[settings.coach, JSON.parse(localStorage.getItem("gl.settings") || "{}").coach || null]`);
    await h.page.reload(); await h.page.waitForTimeout(600);
    const after = await h.ev(`settings.coach`);
    check('a pasted "Coach code: gymbro123456789" saves gymbro123456789 on this phone and after a reload', r[0] === 'gymbro123456789' && after === 'gymbro123456789', { r, after });
    await h.browser.close(); }
})();
