/* GC16 (1.144.0): coach changes in Me. A person sees only notes that touch their goals or what they track; a dot until opened. */
const { open, check } = require('../lib.js');
(async () => {
  let h = await open({ now: '2026-12-18T09:00:00', hash: '#me', settings: { goals: ['muscle'] } });
  let t = await h.page.evaluate(() => document.querySelector('[data-ms=coachlog]')?.innerText || '');
  check('Me has Coach changes with new notes', /Coach changes/i.test(t) && /new/.test(t), t.slice(0, 80));
  const mine = JSON.parse(await h.ev('JSON.stringify(myCoachNotes().map(n => n[0]))'));
  check('muscle goal sees the muscle notes', mine.includes('1.137.0') && mine.includes('1.107.0'), mine);
  check('muscle goal does not see cardio-only notes', !mine.includes('1.116.0') && !mine.includes('1.138.0'), mine);
  await h.page.evaluate(() => { const d = document.querySelector('[data-ms=coachlog]'); d.open = true; }); await h.page.waitForTimeout(200);
  check('opening marks them read', await h.ev('ls.get("gl.notesSeen") === myCoachNotes()[0][0]'));
  await h.ev('render()'); await h.page.waitForTimeout(200);
  t = await h.page.evaluate(() => document.querySelector('[data-ms=coachlog] summary').innerText);
  check('no dot after reading', !/new/.test(t), t);
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();

  h = await open({ now: '2026-12-18T09:00:00', hash: '#me', settings: { goals: ['cardio'], cplan: { start: '2026-12-14', goal: 'cardio' } } });
  const c = JSON.parse(await h.ev('JSON.stringify(myCoachNotes().map(n => n[0]))'));
  check('cardio goal sees the cardio notes, not the muscle ones', c.includes('1.116.0') && c.includes('1.138.0') && !c.includes('1.137.0') && !c.includes('1.107.0'), c);
  check('notes for everyone show for all', c.includes('1.125.0'), c);
  check('notes are newest first', await h.ev('COACH_NOTES.every((n, k, a) => !k || verNum(a[k - 1][0]) >= verNum(n[0]))'));
  await h.browser.close();
})();
