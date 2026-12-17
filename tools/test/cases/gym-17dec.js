// Kyle's gym notes 17 Dec: (1) a stretch-hold tap wiped typed reps and RIR; (2) the rest timer was gone after the phone closed the app.
const { open, check } = require('../lib.js');
(async () => {
  let h = await open({ now: '2026-12-14T09:00:00', hash: '#train' });
  await h.ev('curEx = 0; render()'); await h.page.waitForTimeout(200);
  const o = await h.ev(`(() => { const x = dayRows(week, day)[0], i = rows.indexOf(x); x.name += ' [RP] [LP] [SH]'; render();
    const c = document.querySelector('.card[data-i="' + i + '"]'), set = c.querySelector('.set[data-k="0"]');
    set.querySelector('[data-a=reps]').value = '9'; set.querySelector('.rir button[data-v="1"]').classList.add('on');
    const b = c.querySelector('input[data-fnum="SH"]'); if (!b) return { nob: true }; b.value = '12'; b.dispatchEvent(new Event('change', { bubbles: true }));
    const c2 = document.querySelector('.card[data-i="' + i + '"]'), boxes = c2.querySelectorAll('.finall input[data-fnum]').length, strips = c2.querySelectorAll('.roll').length, lbl = c2.querySelector('.finall').innerText, s2 = c2.querySelector('.set[data-k="0"]');
    return { boxes, strips, lbl, flag: x.flag, reps: s2.querySelector('[data-a=reps]').value, rir: (s2.querySelector('.rir .on') || {}).dataset?.v }; })()`);
  check('F6 = C: rest-pause, partials and stretch hold show at once as number boxes, no strips, "seconds" written out', o.boxes === 3 && !o.strips && /stretch hold, seconds/i.test(o.lbl) && !/\bs\b/i.test(o.lbl.replace(/seconds/i, '')), o);
  check('stretch hold 12 s is set', /SH12/.test(o.flag || ''), o);
  check('typed reps and RIR stay after the stretch-hold tap', o.reps === '9' && o.rir === '1', o);
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
  const now = new Date('2026-12-14T09:00:00').getTime();
  const st = async rest => { const h = await open({ now: '2026-12-14T09:00:00', hash: '#train', ls: { 'gl.rest': rest } }); await h.page.waitForTimeout(500);
    const s = await h.ev(`({ on: $("timer").classList.contains("on"), go: $("timer").classList.contains("go"), txt: $("tX").textContent })`); s.errs = h.errs; await h.browser.close(); return s; };
  let s = await st({ end: now + 60000, txt: 'Set 3 next · Seated row' });
  check('a running rest comes back after a reload', s.on && !s.go && /Set 3 next/.test(s.txt), s);
  s = await st({ end: now - 3 * 60000, txt: 'Set 3 next · Seated row' });
  check('a rest that ended 3 min ago comes back as Go', s.on && s.go && /Rest over · Set 3 next/.test(s.txt), s);
  s = await st({ end: now - 20 * 60000, txt: 'Set 3 next · Seated row' });
  check('a rest that ended 20 min ago does not come back', !s.on, s);
  check('no errors', !s.errs.length, s.errs.slice(0, 3));
})();
