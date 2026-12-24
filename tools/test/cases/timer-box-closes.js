/* 22 Dec: the round timer box (#tttimer) stayed over the whole app after "Save session", "Do not save" or the end of a hold timer.
   Its own display:flex beat the hidden mark, so no tap reached the app until a restart. */
const { open, check } = require('../lib.js');
const wait = ms => new Promise(r => setTimeout(r, ms));
const box = h => h.page.evaluate(() => { const e = document.querySelector('#tttimer'), at = (x, y) => { const t = document.elementFromPoint(x, y); return t && t.closest('#tttimer') ? 'timer box' : t && t.closest('.tabs') ? 'tab bar' : 'page'; };
  return e ? { hidden: e.hidden, display: getComputedStyle(e).display, middle: at(innerWidth / 2, innerHeight / 2), bottom: at(60, innerHeight - 24) } : { display: 'none', middle: at(innerWidth / 2, innerHeight / 2), bottom: at(60, innerHeight - 24) }; });
const start = async () => { const h = await open({ now: '2027-01-27T10:00:00', hash: '#train', settings: { styles: ['grind'], goals: ['fitness'], age: '30', trMode: 'body', grind: { days: 3 } }, ls: { 'gl.practiceAsked': 1 }, token: true, touch: true });
  await wait(1500); await h.ev('ttLoad()'); await wait(800); return h; };
const tap = async (h, sel) => { const l = h.page.locator(sel); await l.scrollIntoViewIfNeeded(); const b = await l.boundingBox(); await h.page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2); };
const rows = h => h.ev('(D.cardio || []).filter(r => r && r[1] === "Conditioning").length');
(async () => {
  for (const [btn, name] of [['gdrop', 'Do not save'], ['gsave', 'Save session']]) {
    const h = await start(), n0 = await rows(h);
    await h.ev('(ttApi.timerOpen({fmt:"emom",every:20,rounds:2,st:[{id:"x",n:"Row",a:""}]},{warm:false,cool:false}),1)'); await h.page.clock.runFor(80000); await wait(300);
    check(`${name}: the result screen shows when the rounds end`, (await box(h)).middle === 'timer box');
    await tap(h, `#tttimer [data-tt=${btn}]`); await wait(1500); await h.page.clock.runFor(6000); await wait(1000);
    const b = await box(h); check(`${name}: the timer box is gone from the screen`, b.display === 'none', b);
    check(`${name}: a tap in the middle of the screen reaches the page`, b.middle === 'page', b); check(`${name}: a tap at the bottom reaches the tab bar`, b.bottom === 'tab bar', b);
    const n1 = await rows(h); check(btn === 'gsave' ? 'Save session: one Conditioning session is on the phone' : 'Do not save: no session is added', n1 === n0 + (btn === 'gsave' ? 1 : 0), { n0, n1 });
    if (btn === 'gsave') check('Save session: the session went to the sheet', h.writes.some(w => /Conditioning/.test(w || '')));
    if (btn === 'gdrop') { await h.ev('(ls.set("gl.guideNew", 1), ls.set("gl.guides", {}), delete settings.guides, location.hash = "#today", 1)'); await wait(500); await h.ev('(guideAuto(), 1)'); await h.page.clock.runFor(1500); await wait(1500);
      check('Do not save: the first-visit guide of the next page opens by itself', await h.page.evaluate(() => !!document.querySelector('#guide'))); }
    await h.page.reload(); await wait(1500); const a = await box(h);
    check(`${name}: after the app is closed and opened, no timer box covers the app`, a.display === 'none' && a.middle === 'page', a);
    if (btn === 'gsave') check('Save session: the session is still there after the app is closed and opened', await rows(h) === n1);
    check(`${name}: no page errors`, !h.errs.length, h.errs); await h.browser.close();
  }
  const h = await start(); await h.page.evaluate(() => { const b = document.createElement('button'); b.dataset.tt = 'hold'; b.id = 'xhold'; b.textContent = 'Hold'; document.getElementById('view').appendChild(b); });
  await h.page.locator('#xhold').click(); await wait(300); await h.page.clock.runFor(15000); await wait(300);
  const open1 = await box(h); check('Hold timer: it opens', open1.middle === 'timer box', open1);
  if (open1.middle === 'timer box') { await tap(h, '#tttimer [data-tt=tend]'); await wait(500); await h.page.clock.runFor(2000); await wait(300); const b = await box(h); check('Hold timer: the box is gone after End', b.display === 'none' && b.middle === 'page', b); }
  await h.browser.close(); process.exit(process.exitCode || 0);
})();
