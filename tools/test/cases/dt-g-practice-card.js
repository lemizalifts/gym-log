/* #331 (Kyle 21 Dec 15:49, Steps card at top of Train): the practice steps are a card at the top of Train that scrolls
   with the page; nothing floats over the set rows, and other pages show no steps. */
const { open, check } = require('../lib.js');
(async () => {
  for (const vp of [[390, 844], [320, 568], [1440, 900]]) {
    const h = await open({ hash: '#train', now: '2026-12-16T09:00:00', vp }); await h.page.waitForTimeout(400);
    await h.ev('startPractice(); 1'); await h.page.waitForTimeout(400);
    const r = await h.page.evaluate(() => { const b = document.getElementById('pracbar'); return b && { inView: b.parentNode.id === 'view' && b === b.parentNode.firstElementChild, pos: getComputedStyle(b).position, steps: b.querySelectorAll('li').length }; });
    check(`#331 ${vp[0]} px: the steps are the first card in Train, not fixed`, r && r.inView && r.pos !== 'fixed' && r.steps === 4, r);
    const above = await h.page.evaluate(() => { const b = document.getElementById('pracbar').getBoundingClientRect(), d = document.getElementById('deck').getBoundingClientRect(); return { b: Math.round(b.top), d: Math.round(d.top), ok: b.top < d.top && b.top < innerHeight }; });
    check(`#331 ${vp[0]} px: the steps card shows above the exercise card, on the first screen`, above.ok, above);
    await h.ev('(() => { const x = dayRows(week, day)[0]; x.load = "20"; x.s[0] = { reps: "10", rir: "3", load: "20", part: "", split: "" }; stampSession(); writeLog(x, "sets"); render(); })()'); await h.page.waitForTimeout(800);
    check(`#331 ${vp[0]} px: the card stays after a set and ticks step 1`, await h.page.evaluate(() => !!document.querySelector('#view > #pracbar li.ok')));
    await h.page.evaluate(() => location.hash = '#today'); await h.page.waitForTimeout(400);
    check(`#331 ${vp[0]} px: Today shows no practice steps`, await h.page.evaluate(() => !document.getElementById('pracbar')));
    await h.page.evaluate(() => location.hash = '#train'); await h.page.waitForTimeout(400);
    check(`#331 ${vp[0]} px: back on Train the card is there again`, await h.page.evaluate(() => !!document.querySelector('#view > #pracbar')));
    check(`#331 ${vp[0]} px: no page errors`, !h.errs.length, h.errs.slice(0, 2));
    await h.browser.close();
  }
})();
