// Kyle 21 Dec: a set logged by mistake, paused, then cleared left "Session paused at 22:47 · Resume" on Train with 0 sets,
// and the Resume button text ran past its border.
const { open, check, logSet } = require('../lib.js');
(async () => {
  for (const w of [320, 390]) {
    const h = await open({ now: '2026-12-14T22:40:00', hash: '#train', vp: [w, 800] });
    await h.ev('curEx = 0; render()'); await h.page.waitForTimeout(200);
    const i = await h.ev('rows.indexOf(dayRows(week, day)[0])'); await logSet(h, i, 0, 8, 2, 100); await h.page.waitForTimeout(400);
    await h.ev('pauseSession(); render()'); await h.page.waitForTimeout(300);
    const b = await h.ev(`(() => { const b = document.querySelector('.pausebar button'); if (!b) return null; const r = b.getBoundingClientRect(); return { sw: b.scrollWidth, cw: b.clientWidth, right: r.right, vw: innerWidth }; })()`);
    check(`${w} px: paused session shows the bar, Resume text fits inside its button`, b && b.sw <= b.cw && b.right <= b.vw, b);
    await h.ev('openTools()'); await h.page.waitForTimeout(200);
    const t = await h.ev(`(() => { const r = document.querySelector('#tools [data-act=resume]'); const c = r && r.closest('.card'); return { h2: c && c.querySelector('h2').textContent, pause: !!document.querySelector('#tools [data-act=pause]') }; })()`);
    check(`${w} px: while paused, Session tools shows a "Session paused" card with Resume, not the pause offer`, t.h2 === 'Session paused' && !t.pause, t);
    await h.ev("document.querySelector('#tools [data-act=toolsclose]')?.click()"); await h.page.waitForTimeout(300);
    if (w === 390) {
      await h.ev(`(() => { const c = document.querySelector('.card[data-i="${i}"]'); const s = () => c.isConnected ? c : document.querySelector('.card[data-i="${i}"]'); s().querySelector('.set[data-k="0"] [data-a=save]').click(); setTimeout(() => s().querySelector('.set[data-k="0"] [data-a=save]').click(), 600); })()`);
      await h.page.waitForTimeout(1200);
      const o = await h.ev(`({ sets: dayRows(week, day).some(loggedSets), bar: !!document.querySelector('.pausebar'), sess: !!(ls.get('gl.sess', {}) || {})[sessKey()], clock: !!moClk() })`);
      check('clearing the only set drops the pause bar, the stored start and the clock', !o.sets && !o.bar && !o.sess && !o.clock, o);
    }
    check(`${w} px: no errors`, !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
  }
  // a start left from an earlier day (the state on Kyle's phone) shows no pause bar before the first set
  const h = await open({ now: '2026-12-15T09:00:00', hash: '#train' });
  await h.ev('curEx = 0; render()'); await h.page.waitForTimeout(200);
  const st = new Date('2026-12-14T22:40:00').getTime();
  await h.ev(`(() => { const m = {}; m[sessKey()] = { start: ${st}, end: ${st}, pausedAt: ${st + 60000} }; ls.set('gl.sess', m); render(); })()`); await h.page.waitForTimeout(200);
  check('an old paused start from yesterday shows no pause bar', !(await h.ev(`!!document.querySelector('.pausebar')`)));
  const i = await h.ev('rows.indexOf(dayRows(week, day)[0])'); await logSet(h, i, 0, 8, 2, 100); await h.page.waitForTimeout(500);
  const m = await h.ev(`(() => { const m = ls.get('gl.sess')[sessKey()]; return { start: m.start, paused: m.paused || 0, mins: sessMins(m) }; })()`);
  check('the first set the next day starts a fresh session (no 18-hour session)', m.start > st + 3600000 && !m.paused && m.mins <= 2, m);
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})();
