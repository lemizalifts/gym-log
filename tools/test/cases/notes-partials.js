/* Kyle 18 Dec: (1) the free-text Notes field never counts toward a check-in section being done;
   (2) the partials of a set say what they are in words (24 Dec: under the boxes of that set): "+1 partial", "+2 partials". */
const { open, check } = require('../lib.js');
(async () => {
  const h = await open({ now: '2026-12-18T17:50:00', hash: '#today' });
  const r = await h.ev(`(() => { const all = fieldsOf("day", tDay).map(f => f[0]); const [n, t] = secCount(tDay, "day"); return { has: all.includes("BK"), t, nonNotes: fieldsOf("day", tDay).filter(f => f.length > 1 && f[3] !== "ro" && f[3] !== "text" && !hiddenF(f[0])).length }; })()`);
  check('Check-out still shows Notes', r.has, r);
  check('Notes are not counted in the Check-out total', r.t === r.nonNotes, r);
  await h.ev(`location.hash = "#train"`); await h.page.waitForTimeout(500);
  const t1 = await h.page.evaluate(() => { const b = document.querySelector('.set [data-a=part]'); b.click(); return b.innerText.trim() + ' ' + b.closest('.set').querySelector('.vtag').innerText; });
  const t2 = await h.page.evaluate(() => { const b = document.querySelector('.set [data-a=part]'); b.click(); return b.innerText.trim() + ' ' + b.closest('.set').querySelector('.vtag').innerText; });
  check('one partial rep reads "+1 partial"', t1 === '1 +1 partial', t1);
  check('two read "+2 partials"', t2 === '1 +2 partials', t2);
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})();
