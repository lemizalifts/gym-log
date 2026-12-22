// Kyle 22 Dec: testers act out real user mistakes on Train (wrong day, old edits, two tabs, rage taps, typed numbers,
// redraws that wipe typed sets). Each check failed on 1.274.0. Friend profiles (friends.js) and the owner's phone.
const { open, check, logSet } = require('../lib.js');
const { PROFILES, onboard } = require('../friends.js');
const goto = (h, w, d) => h.ev(`week=${w}; day="${d}"; curEx=0; render()`);
const first = h => h.ev('rows.indexOf(dayRows(week, day)[0])');
const type1 = (h, i, k, reps, rir) => h.page.evaluate(([i, k, reps, rir]) => { const s = document.querySelector(`.card[data-i="${i}"] .set[data-k="${k}"]`), r = s.querySelector('[data-a=reps]');
  r.value = reps; r.dispatchEvent(new Event('input', { bubbles: true })); s.querySelector(`.rir button[data-v="${rir}"]`).click(); r.blur(); }, [i, k, reps, rir]);
const typed = (h, i, k) => h.ev(`(() => { const s = document.querySelector('.card[data-i="${i}"] .set[data-k="${k}"]'); return s ? { reps: s.querySelector('[data-a=reps]')?.value, rir: s.querySelector('.rir .on')?.dataset.v || null } : null; })()`);
const logW1 = D => D.log.forEach(r => { if (+r[0] === 1) { while (r.length < 48) r.push(''); r[7] = '60'; [[10, 2], [9, 1], [8, 1]].forEach(([a, b], k) => { r[8 + 2 * k] = String(a); r[9 + 2 * k] = String(b); r[29 + k] = '60'; }); } });
const friend = PROFILES.find(p => p.name === 'new-friend');
(async () => {
  // 1. an edit to a set of last week's session keeps that session's time
  { const s0 = new Date('2026-12-14T09:00:00').getTime();
    const h = await open({ now: '2026-12-21T10:00:00', hash: '#train', mut: logW1, ls: { 'gl.sess': { '1|D1': { start: s0, end: s0 + 62 * 60000 } }, 'gl.fin': { '1|D1': 1 } } });
    await goto(h, 1, 'D1'); await h.ev('sdOpen.add(sessKey()); render()'); await h.page.waitForTimeout(200);
    await logSet(h, await first(h), 0, 11, 1); await h.page.waitForTimeout(600);
    const o = await h.ev(`({ mins: sessMins(ls.get('gl.sess', {})['1|D1']), reps: dayRows(1, 'D1')[0].s[0].reps })`);
    check('an edit to last week\'s set keeps that session at 62 minutes (was reset to 1)', o.mins === 62 && o.reps === '11', o);
    check('1: no errors', !h.errs.length, h.errs.slice(0, 2)); await h.browser.close(); }
  // 1b. a missed session trained the next day is still timed
  { const h = await open({ now: '2026-12-15T10:00:00', hash: '#train' }); await goto(h, 1, 'D1'); await h.page.waitForTimeout(200);
    const i = await first(h); await logSet(h, i, 0, 8, 2, 100); await h.page.waitForTimeout(400); await h.page.clock.fastForward(5 * 60000); await logSet(h, i, 1, 8, 2, 100); await h.page.waitForTimeout(400);
    const m = await h.ev(`ls.get('gl.sess', {})['1|D1'] || null`);
    check('Monday\'s missed session trained on Tuesday gets a start and keeps counting', !!m && m.end - m.start >= 5 * 60000, m);
    await h.page.clock.fastForward(24 * 3600000); await h.ev('render()'); await goto(h, 1, 'D1'); await h.ev('sdOpen.add(sessKey()); render()'); await h.page.waitForTimeout(200);
    await logSet(h, i, 2, 8, 2, 100); await h.page.waitForTimeout(400);
    const m2 = await h.ev(`ls.get('gl.sess', {})['1|D1'] || null`);
    check('a new set on the same missed session a day later is timed again', !!m2 && m2.end > m.end, m2);
    await h.browser.close(); }
  // 2. two tabs: a set saved in one tab is not wiped by the other tab's next save
  { const h = await open({ now: '2026-12-14T10:00:00', hash: '#train' }); await h.ev('curEx=0; render()');
    const p2 = await h.page.context().newPage(); await p2.goto('http://gn.test/#train'); await p2.waitForTimeout(600);
    const h2 = { page: p2, ev: s => p2.evaluate(x => window.__ev(x), s) }; await h2.ev('curEx=0; render()');
    const i = await first(h); await logSet(h, i, 0, 8, 2, 100); await h.page.waitForTimeout(600);
    await logSet(h2, i, 1, 7, 1, 100); await p2.waitForTimeout(600);
    await h.page.reload(); await h.page.waitForTimeout(800);
    const s = await h.ev(`rows[${i}].s.map(z => z.reps)`);
    check('two tabs: set 1 from tab A and set 2 from tab B are both kept', s[0] === '8' && s[1] === '7', s);
    await h.browser.close(); }
  // 3. Train used on Monday, the app opened again on Thursday: Thursday's session opens, not Monday's (left open for days: clock-chaos.js, PR 385)
  { const h = await open({ now: '2026-12-14T10:00:00', hash: '#train' }); await h.ev('curEx=0; render()');
    await logSet(h, await first(h), 0, 8, 2, 100); await h.page.waitForTimeout(500);
    await h.page.clock.fastForward(3 * 24 * 3600000);
    await h.page.reload(); await h.page.waitForTimeout(800); await h.ev("location.hash = '#train'"); await h.page.waitForTimeout(400);
    const o2 = await h.ev('({ week, day, want: defaultPick() })');
    check('a reload on a new day opens that day\'s session', o2.week === o2.want[0] && o2.day === o2.want[1], o2);
    // a day picked by hand today stays picked
    await goto(h, 1, 'D1'); await h.ev("location.hash = '#today'"); await h.page.waitForTimeout(300); await h.ev("location.hash = '#train'"); await h.page.waitForTimeout(300);
    check('a session picked by hand today stays open', (await h.ev('day')) === 'D1');
    await h.browser.close(); }
  // 4. typed but unsaved sets survive + set, Pause, Later, Today and back, and a reload (friend and owner)
  for (const who of ['owner', 'new-friend']) {
    for (const [name, code] of [['+ set', i => `document.querySelector('.card[data-i="${i}"] [data-a=setmore]')?.click()`], ['Pause', () => `(openTools(), document.querySelector('#tools [data-act=pause]')?.click())`],
      ['Later on another lift', () => `(openTools(), document.querySelectorAll('#tools [data-busy]')[1]?.click(), document.querySelector('#tools [data-act=toolsclose]')?.click())`],
      ['Today and back', () => `(location.hash = '#today')`], ['reload', null]]) {
      const h = who === 'owner' ? await open({ now: '2026-12-14T10:00:00', hash: '#train' }) : await open(Object.assign({}, friend.opt, { hash: '#today' }));
      if (who !== 'owner') { await onboard(h); await h.ev("location.hash = '#train'"); await h.page.waitForTimeout(400); }
      await h.ev('curEx=0; render()'); await h.page.waitForTimeout(200); const i = await first(h);
      if (i < 0) { check(`${who}: has a session to log`, false); await h.browser.close(); continue; }
      await logSet(h, i, 0, 8, 2, 100); await h.page.waitForTimeout(500); await type1(h, i, 1, '9', 1); await h.page.waitForTimeout(400);
      if (code) await h.ev(code(i)); else await h.page.reload();
      await h.page.waitForTimeout(500); if (name === 'Today and back' || !code) { await h.ev("location.hash = '#train'"); await h.page.waitForTimeout(500); }
      const t = await typed(h, i, 1);
      check(`${who}: typed set 2 (9 reps, RIR 1) survives ${name}`, t && t.reps === '9' && t.rir === '1', t);
      check(`${who} ${name}: no errors`, !h.errs.length, h.errs.slice(0, 2)); await h.browser.close();
    }
  }
  // 5. numbers as people type them; 6. rage taps on Save do not clear the set; 7. 0 reps asks first
  { const h = await open({ now: '2026-12-14T10:00:00', hash: '#train' }); await h.ev('curEx=0; render()'); const i = await first(h);
    for (const [reps, load, want] of [['8', '1,000', null], ['8', '82,5', '82.5'], ['8', '80kg', '80'], ['8', '80 kg', '80'], ['8', '\u200b100', '100'], ['08', '100.', '100'], ['8', '£50', '50'], ['8', '1.000,5', null], ['8', '1.000', 'refused']]) {
      await h.ev(`rows[${i}].s = rows[${i}].s.map(() => ({ reps: '', rir: '', load: '', split: '', part: '', side: '', v: '' })); rows[${i}].load = ''; render()`); await h.page.waitForTimeout(100);
      const r = await h.page.evaluate(([i, reps, load]) => { const c = document.querySelector(`.card[data-i="${i}"]`), s = c.querySelector('.set[data-k="0"]'), f = (e, t) => e.dispatchEvent(new Event(t, { bubbles: true }));
        const l = c.querySelector('[data-a=load]'); l.value = load; f(l, 'input'); const r = s.querySelector('[data-a=reps]'); r.value = reps; f(r, 'input'); s.querySelector('.rir button[data-v="2"]').click(); s.querySelector('[data-a=save]').click();
        return { odd: !!document.querySelector(`.card[data-i="${i}"] .oddask`) }; }, [i, reps, load]);
      await h.page.waitForTimeout(300); const z = await h.ev(`rows[${i}].s[0]`);
      if (want === 'refused') check(`load "${load}" is refused with a question (1 or 1000), not saved`, z.reps === '' && /1 or 1000/.test(await h.ev(`document.querySelector('.card[data-i="${i}"] .err')?.textContent || ''`)), z);
      else if (want) check(`reps "${reps}", load "${load}" saves ${z.reps} x ${want}`, z.reps === '8' && z.load === want, z);
      else check(`load "${load}" is read as a thousand and asks first, not saved as 1 kg`, r.odd && z.reps === '', { r, z });
    }
    await h.ev(`rows[${i}].s = rows[${i}].s.map(() => ({ reps: '', rir: '', load: '', split: '', part: '', side: '', v: '' })); render()`); await h.page.waitForTimeout(100);
    await logSet(h, i, 0, 8, 2, 100); for (let n = 0; n < 6; n++) await h.page.evaluate(i => document.querySelector(`.card[data-i="${i}"] .set[data-k="0"] [data-a=save]`)?.click(), i);
    await h.page.waitForTimeout(600);
    check('6 fast taps on the tick right after Save keep the set', (await h.ev(`rows[${i}].s[0].reps`)) === '8');
    await h.page.clock.fastForward(1200); for (let n = 0; n < 2; n++) await h.page.evaluate(i => document.querySelector(`.card[data-i="${i}"] .set[data-k="0"] [data-a=save]`)?.click(), i);
    await h.page.waitForTimeout(600);
    check('two taps on the tick later still clear the set', (await h.ev(`rows[${i}].s[0].reps`)) === '');
    await logSet(h, i, 0, 0, 2, 100); await h.page.waitForTimeout(300);
    check('0 reps asks before it saves', !!(await h.ev(`document.querySelector('.card[data-i="${i}"] .oddask')`)) && (await h.ev(`rows[${i}].s[0].reps`)) === '');
    const nums = await h.ev(`[setNum("\u0661\u0660\u0660"), setNum("\u06f1\u06f0\u06f0"), setNum("\u0967\u0966\u0966"), setNum("1.000"), setNum("82.5"), setNum("80 lbs", "lb")]`);
    check('digits from other scripts read as 100; "1.000" is left as typed (1 or 1000) so it is refused', JSON.stringify(nums) === '["100","100","100","1.000","82.5","80"]', nums);
    // one-side lift: L and R are cleaned too
    await goto(h, 1, 'D4'); await h.page.waitForTimeout(200); const j = await h.ev(`rows.findIndex(x => x.week === 1 && x.day === 'D4' && isUni(x))`);
    if (j >= 0) { await h.page.evaluate(j => { const s = document.querySelector(`.card[data-i="${j}"] .set[data-k="0"]`), f = (e, t) => e.dispatchEvent(new Event(t, { bubbles: true }));
        const L = s.querySelector('[data-a=repsL]'), R = s.querySelector('[data-a=repsR]'); L.value = '08'; f(L, 'input'); R.value = '\u200b10'; f(R, 'input'); s.querySelector('.rir button[data-v="2"]').click(); s.querySelector('[data-a=save]').click(); }, j);
      await h.page.waitForTimeout(400); const z = await h.ev(`rows[${j}].s[0]`);
      check('one-side lift "08" and "10" with a pasted space saves 8 reps and side 8/10', z.reps === '8' && z.side === '8/10', z); }
    else check('a one-side lift is on this day for the L/R check', false);
    const acc = await h.ev(`[qHit("Barbell bench press", "bénch"), qHit("Barbell bench press", "BENCH"), qHit("Barbell bench press", "bench("), qHit("Barbell bench press", "squat")]`);
    check('exercise search ignores accents and brackets ("bénch" finds bench press)', JSON.stringify(acc) === '[true,true,true,false]', acc);
    check('5-7: no errors', !h.errs.length, h.errs.slice(0, 2)); await h.browser.close(); }
})();
