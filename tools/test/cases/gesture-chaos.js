/* T22, T26, U15 (Kyle 22 Dec): two fingers on Save and Close at once, the keyboard opening while a sheet slides shut,
   and pocket taps (random taps on an unlocked phone) on every main screen. */
const { open, check, logSet } = require('../lib.js');
const SHEETS = [   // [screen, open, sheet id, a field, save, close, what Save keeps]
  ['#me', 'openFeedback()', 'fbsheet', '#fbtext', 'fbsend', 'fbclose'],
  ['#progress/body', 'openTape()', 'tapesheet', '#tapesheet input[inputmode]', 'tapesave', 'tapeclose'],
  ['#train', 'openVoice()', 'voice', '#vtext', 'voicesave', 'voiceclose'],
  ['#plan/machines', 'openCal(rows[0].plain)', 'calsheet', '#calsheet input[inputmode]', 'calsave', 'calclose'],
  ['#plan/program', 'openPlanEdit(D.prog[0][0], D.prog[0][16])', 'planedit', '#planedit input', 'pesave', 'peclose'],
  ['#plan/program', 'openPlanEditor()', 'pled', '#pled input', 'pedsave', 'pedclose'],
];
const rnd = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(22);
(async () => {
  const h = await open({ token: true, hash: '#train', now: '2026-12-14T09:00:00' }); await h.page.waitForTimeout(300);
  const i = await h.ev('rows.indexOf(dayRows(week, day)[0])'); await logSet(h, i, 0, 8, 2, 100); await h.page.waitForTimeout(600);
  h.page.on('dialog', d => d.dismiss());   // a pocket cannot read and confirm a dialog
  for (const [hash, fn, id, inp, save, close] of SHEETS) {
    for (const order of [[save, close], [close, save]]) {
      await h.page.evaluate(x => location.hash = x, hash); await h.page.waitForTimeout(300);
      const okOpen = await h.ev(fn + '; !!document.getElementById("' + id + '")').catch(() => false); await h.page.waitForTimeout(500);
      if (!okOpen) { check('T22 ' + id + ': sheet opens', false); continue; }
      const e0 = h.errs.length;
      // T26: a field takes focus (keyboard opens), then Save and Close land in the same moment
      const r = await h.page.evaluate(([id, inp, order]) => new Promise(res => { const f = document.querySelector(inp); if (f) { f.focus(); if (f.tagName === 'TEXTAREA' || !f.inputMode) f.value = 'two finger note'; }
        for (const a of order) document.querySelector('#' + id + ' [data-act=' + a + ']')?.click();
        setTimeout(() => { if (f) f.focus(); setTimeout(() => { const el = document.getElementById(id); res({ on: el.classList.contains('on'), inside: el.contains(document.activeElement) && !el.classList.contains('on') }); }, 700); }, 80); }), [id, inp, order]);
      await h.page.waitForTimeout(1200);
      check(`T22 ${id} ${order.join('+')}: no page error`, h.errs.length === e0, h.errs.slice(e0, e0 + 2));
      check(`T26 ${id} ${order.join('+')}: a field in the closed sheet does not keep focus (keyboard)`, !r.inside, r);
      await h.page.evaluate(id => document.getElementById(id)?.classList.remove('on'), id); await h.page.waitForTimeout(500);
    }
  }
  // Left out: a disabled button (a finger cannot press it, a made click can) and the new-user preview (it starts with an empty log).
  // A random tap can hit Connect Google or a button that reloads the app: the page stays (204), and after a reload the taps go on.
  await h.page.route('https://accounts.google.com/**', r => r.fulfill({ status: 204 }));
  // U15: 150 pocket taps per screen at random spots; logged sets stay, no write blanks a logged set, no page error
  const before = await h.ev('JSON.stringify(rows.filter(loggedSets).map(x => [x.r, x.s.filter(z => z.reps !== "").length]))');
  for (const hash of ['#today', '#today', '#train', '#progress', '#progress/review', '#plan', '#plan/cardio', '#me']) {
    await h.page.evaluate(x => location.hash = x, hash); await h.page.waitForTimeout(400); const e0 = h.errs.length, w0 = h.writes.length;
    for (let k = 0; k < 150; k++) {
      const x = Math.floor(rnd() * 390), y = Math.floor(rnd() * 844);
      await h.page.evaluate(([x, y]) => { const t = document.elementFromPoint(x, y); if (t && !t.closest('a[href^="http"],[data-act=signout],[data-act=deleteall],[data-act=pvstart],[download],:disabled')) t.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, clientX: x, clientY: y })); }, [x, y]).catch(async e => { if (!/context was destroyed/.test(e.message)) throw e; await h.page.waitForLoadState(); await h.page.waitForTimeout(800); });
      if (k % 25 === 0) await h.page.waitForTimeout(60);
    }
    await h.page.waitForTimeout(800);
    const blank = h.writes.slice(w0).some(w => { try { return (JSON.parse(w).data || []).some(d => /^Log!H\d+:/.test(d.range) && d.values[0].slice(0, 3).every(v => v === '')); } catch (_) { return false; } });
    check(`U15 ${hash}: 150 pocket taps cause no page error`, h.errs.length === e0, h.errs.slice(e0, e0 + 2));
    check(`U15 ${hash}: no pocket tap writes a blank logged set to the Log`, !blank);
    await h.page.evaluate(() => document.querySelectorAll('.sheet.on').forEach(s => s.classList.remove('on')));
  }
  const after = await h.ev('JSON.stringify(rows.filter(loggedSets).map(x => [x.r, x.s.filter(z => z.reps !== "").length]))');
  check('U15: the logged sets are all still there after the pocket taps', after === before, { before, after });
  await h.page.reload(); await h.page.waitForTimeout(800);
  check('U15: and after a reload', (await h.ev('JSON.stringify(rows.filter(loggedSets).map(x => [x.r, x.s.filter(z => z.reps !== "").length]))')) === before);
  await h.browser.close();
})();
