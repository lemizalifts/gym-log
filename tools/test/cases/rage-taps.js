/* T21 / U6 / U15 (Kyle 22 Dec): rage taps, "elevator button" taps during a slow save and pocket taps on the buttons that
   write or delete data. Taps land where a finger would: on whatever element is at the button's spot at that moment, so a
   tap after a redraw hits the new screen's button. */
const { open, check, logSet } = require('../lib.js');
const tapAt = (h, sel, n, gap) => h.page.evaluate(async ([sel, n, gap]) => {
  const e = document.querySelector(sel); e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2, hit = [];
  for (let i = 0; i < n; i++) { const t = document.elementFromPoint(x, y), b = t && t.closest('button,a,[data-act]'); hit.push(b ? (b.dataset.act || b.dataset.a || b.textContent.trim().slice(0, 20)) : ''); if (t) t.click(); await new Promise(z => setTimeout(z, gap)); }
  return hit; }, [sel, n, gap]);
const slowWrites = async (h, ms) => h.page.context().route(/sheets\.googleapis/, async r => { if (r.request().method() === 'GET') return r.abort(); h.writes.push(r.request().postData()); await new Promise(z => setTimeout(z, ms)); r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }); });
const typeSet = (h, sel) => h.page.evaluate(s => { const set = document.querySelector(s), f = (el, t) => el.dispatchEvent(new Event(t, { bubbles: true })); const ld = set.closest('.card').querySelector('[data-a=load]'); if (ld) { ld.value = '20'; f(ld, 'input'); f(ld, 'change'); } const r = set.querySelector('[data-a=reps]'); r.value = '8'; f(r, 'input'); set.querySelector('.rir button[data-v="2"]').click(); }, sel);
(async () => {
  { // Send feedback: 6 taps while the sheet write takes 1.5 s
    const h = await open({ token: true, hash: '#me' }); await slowWrites(h, 1500);
    await h.ev('openFeedback()'); await h.page.waitForTimeout(300); await h.page.fill('#fbtext', 'rage note');
    await tapAt(h, '#fbsheet [data-act=fbsend]', 6, 60); await h.page.waitForTimeout(5000);
    const rows = h.writes.filter(w => /rage note/.test(w)).map(w => JSON.parse(w).values.length).reduce((a, b) => a + b, 0);
    check('T21 send feedback: 6 taps during a slow save write the note to the Feedback tab once', rows === 1, rows);
    check('T21 send feedback: nothing is left in the phone queue to send again', (await h.ev('JSON.stringify(ls.get("gl.fbq", []))')) === '[]');
    // a second note sent while the first one is still on its way is kept, not wiped by the first answer
    await h.ev('openFeedback()'); await h.page.waitForTimeout(300); await h.page.fill('#fbtext', 'note A'); await h.page.click('#fbsheet [data-act=fbsend]');
    await h.page.waitForTimeout(950); await h.ev('openFeedback()'); await h.page.waitForTimeout(150); await h.page.fill('#fbtext', 'note B'); await h.page.click('#fbsheet [data-act=fbsend]'); await h.page.waitForTimeout(5000);
    const ab = h.writes.flatMap(w => { try { return JSON.parse(w).values || []; } catch (_) { return []; } }).map(v => v[4]).filter(t => /^note [AB]$/.test(t));
    check('T21 send feedback: two notes sent close together each reach the sheet once', ab.sort().join() === 'note A,note B', ab);
    check('no page errors (feedback)', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
  }
  { // Save on a set: 3 fast taps (double-tap habit, pocket) must not clear the set just logged
    const h = await open({ token: true, hash: '#train', now: '2026-12-14T09:00:00' }); await h.page.waitForTimeout(300);
    const i = await h.ev('rows.indexOf(dayRows(week, day)[0])'), sel = '.card[data-i="' + i + '"] .set[data-k="0"]';
    await typeSet(h, sel); await tapAt(h, sel + ' [data-a=save]', 3, 120); await h.page.waitForTimeout(800);
    const s0 = JSON.parse(await h.ev('JSON.stringify(rows[' + i + '].s[0])'));
    check('T21/U6 Train: 3 fast taps on Save keep the set (reps 8)', s0.reps === '8', s0);
    await h.page.waitForTimeout(1500); const last = h.writes.map(w => { try { return JSON.parse(w); } catch (_) { return {}; } }).flatMap(w => w.data || []).filter(d => /^Log!H\d+:/.test(d.range)).pop();
    check('T21/U6 Train: the last Log write still holds the set', !!last && last.values[0][1] === '8', last && last.range);
    // the clear still works with a real second tap after a pause
    await h.page.waitForTimeout(200); await tapAt(h, sel + ' [data-a=save]', 1, 10); await h.page.waitForTimeout(600); await tapAt(h, sel + ' [data-a=save]', 1, 10); await h.page.waitForTimeout(600);
    check('Train: Save, wait, then Clear still clears the set on purpose', JSON.parse(await h.ev('JSON.stringify(rows[' + i + '].s[0])')).reps === '');
    // Remove from this session and Reset this exercise: a fast double tap is not the confirm tap
    for (const [a, test] of [['remove', 'rows.includes(R)'], ['reset', 'R.s.some(z => z.reps !== "")']]) {
      await logSet(h, i, 0, 8, 2, 100); await h.page.waitForTimeout(500);
      await h.ev('window.R = rows[' + i + ']; ' + (a === 'remove' ? 'window.R.added = true; render();' : '') + ' 1'); await h.page.waitForTimeout(300);
      await h.page.evaluate(([i, a]) => { const c = document.querySelector('.card[data-i="' + i + '"]'); c.querySelector('details')?.setAttribute('open', ''); c.querySelectorAll('details').forEach(d => d.open = true); }, [i, a]);
      const b = '.card[data-i="' + i + '"] [data-a=' + a + ']';
      if (!(await h.page.$(b))) { check('Train: ' + a + ' button found', false); continue; }
      await tapAt(h, b, 2, 90); await h.page.waitForTimeout(600);
      check('T21/U15 Train: a fast double tap on "' + a + '" does not confirm it', await h.ev(test.replace(/R/g, 'window.R')));
    }
    check('no page errors (Train)', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
  }
  { // Finish session: 12 elevator taps; the session is finished once and the taps do not fire other buttons that write
    const h = await open({ token: true, hash: '#train', now: '2026-12-14T09:00:00' }); await h.page.waitForTimeout(300);
    const i = await h.ev('rows.indexOf(dayRows(week, day)[0])'); await logSet(h, i, 0, 8, 2, 100); await h.page.waitForTimeout(500);
    const w0 = h.writes.length, hit = await tapAt(h, '.addcard [data-act=finish]', 12, 70); await h.page.waitForTimeout(1500);
    check('T21/U6 finish session: finished', await h.ev('sessFinished(week, day)'));
    check('T21/U6 finish session: 12 taps write nothing extra to the sheet', h.writes.length === w0, { extra: h.writes.length - w0, hit: [...new Set(hit)] });
    check('no page errors (finish)', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
  }
  { // Setup: 15 elevator taps on Continue move at most one page per 420 ms, and never past a page that needs an answer
    const h = await open({ token: true, hash: '#today', ls: { 'gl.onboarded': false }, settings: { sheetMode: 'own', sheetId: 'friend-sheet', sheetReady: true, ageOk: null } }); await h.page.waitForTimeout(600);
    const s0 = await h.ev("typeof ob !== 'undefined' && ob ? ob.step : -1");
    if (s0 < 0) check('U6 setup: setup opens', false);
    else { await h.ev('ob.name = "Sam"; 1'); const hit = await tapAt(h, '#obGo', 15, 60); await h.page.waitForTimeout(600);
      const s1 = await h.ev('ob.step'), steps = await h.ev('JSON.stringify(OB.slice(' + s0 + ', ob.step + 1))');
      check('U6 setup: 15 taps in under a second move at most 3 pages', s1 - s0 <= 3, { from: s0, to: s1, steps });
      check('no page errors (setup)', !h.errs.length, h.errs.slice(0, 3)); }
    await h.browser.close();
  }
})();
