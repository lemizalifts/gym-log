/* Kyle's gym note 19 Dec 12:57: "Need a way to remove sets from the exercise if they are not needed".
   Remove a set lowers this row's planned sets (Log col D), never below the sets already saved; Add a set puts one back. */
const { open, check } = require('../lib.js');
(async () => {
  const h = await open({ hash: '#train', now: '2026-12-19T10:00:00' })   // a Saturday = D6 of week 1: on a rest day Train shows no exercise card;
  await h.ev('(week = 1, day = "D6", curEx = 0, render())'); await h.page.waitForTimeout(600);
  const st = () => h.ev(`(() => { const c = document.querySelector('.card[data-i]'), x = rows[+c.dataset.i];
    return { sets: x.sets, base: x.setsBase, rowsShown: c.querySelectorAll('.set').length, tick: c.querySelector('.tick').textContent, less: !!c.querySelector('[data-a=setless]:not([disabled])'), more: !!c.querySelector('[data-a=setmore]:not([disabled])'), lessShown: !!c.querySelector('[data-a=setless]'), r: x.r, col: D.log[x.r - 5][3] }; })()`);
  const a = await st();
  check('the card has Remove a set', a.less, a);
  await h.page.click('.card[data-i] [data-a=setless]');
  await h.page.waitForFunction(() => !document.querySelector('.card[data-i] .set[inert]'), null, { timeout: 5000 }).catch(() => {});   // setFx keeps an inert copy of the removed row while it slides out (360 ms); under CI load 400 ms was too short
  const b = await st();
  check('Remove a set shows one set row fewer', b.sets === a.sets - 1 && b.rowsShown === a.rowsShown - 1, [a, b]);
  const sent = JSON.stringify(await h.ev('ls.get("gl.queue", [])')) + h.writes.join(' ');
  check('the new count is saved for this row only (Log col D)', b.col === String(b.base) && sent.includes('Log!D' + b.r), sent.slice(-200));
  await h.page.click('.card[data-i] [data-a=setmore]'); await h.page.waitForTimeout(400);
  const c = await st();
  check('Add a set puts it back', c.sets === a.sets && c.rowsShown === a.rowsShown, c);
  // save one set, then remove down to it: the card is done and Remove a set stays on the card but cannot be tapped (RW105)
  await h.ev('(() => { const x = rows[+document.querySelector(".card[data-i]").dataset.i]; x.s[0] = { reps: "8", rir: "2", load: "60", split: "", part: "", side: "", v: "" }; render(); })()'); await h.page.waitForTimeout(400);
  // tapped by script: the tab bar can cover the button
  for (let k = 0; k < 6; k++) { const btn = await h.page.$('.card[data-i] [data-a=setless]:not([disabled])'); if (!btn) break; await btn.evaluate(b => b.click()); await h.page.waitForTimeout(300); }
  const d = await st();
  check('sets never go below the sets already saved', d.sets === 1 && !d.less && d.lessShown, d);
  check('the exercise counts as done', d.tick === '✓', d.tick);
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})();
