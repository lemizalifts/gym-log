// Push on: "0-1, last set F" became "0-0, last set F" on the Train card. Equal ends read as one number, with or without text after.
const { open, check } = require('../lib.js');
(async () => {
  const h = await open({ now: '2026-12-21T09:00:00', hash: '#train' });
  for (const [t, d, lo, want] of [['0-1, last set F', -1, 0, '0, last set F'], ['0–1, last set F', -1, 0, '0, last set F'], ['0-1', -1, 0, '0'], ['1-2, last set F', -1, 1, '1, last set F'], ['1-2, last set F', -1, 0, '0-1, last set F'], ['0-1, last set F', 1, 0, '1-2, last set F'], ['3-4', 1, 0, '4-5'], ['0-10', 1, 0, '1-11'], ['2', -1, 0, '1'], ['2-1-0', -1, 0, '1-0-0'], ['2-1-1', 1, 0, '3-2-2'], ['0, last set F', -1, 0, '0, last set F']]) {
    const got = await h.ev(`shiftRir(${JSON.stringify(t)}, ${d}, ${lo})`); check(`"${t}" ${d > 0 ? '+' : ''}${d} = "${want}"`, got === want, got); }
  await h.ev(`(() => { settings.strict = Object.keys(STRICT).find(k => STRICT[k][1] === -1); dayRows(week, day).forEach(x => { x.rir = "0-1, last set F"; x.rirBase = null; }); render(); })()`); await h.page.waitForTimeout(300);
  const t = await h.page.evaluate(() => document.getElementById('view').textContent);
  check('Train card with Push on has no "0-0"', !/0\s*[-–]\s*0/.test(t) && /last set (F|to failure)/.test(t), (t.match(/.{20}last set (F|to failure)/) || [])[0]);
  check('no errors', !h.errs.length, h.errs); await h.browser.close();
})();
