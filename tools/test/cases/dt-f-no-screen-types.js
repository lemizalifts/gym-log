/* #295 (Kyle 21 Dec 15:23, "Not ready card"): Calisthenics, Hybrid and Conditioning have no session screen yet, so Train shows
   a plain card for them even when they are in the plan, never the Muscle machine session. Muscle and Strength open as before. */
const { open, check } = require('../lib.js');
(async () => {
  for (const [mode, sty, name] of [["body", "body", "Calisthenics"], ["iron", "iron", "Hybrid"], ["grind", "grind", "Conditioning"]]) {
    const h = await open({ hash: '#train', now: '2026-12-16T09:00:00', settings: { styles: ["pump", sty], trMode: mode } }); await h.page.waitForTimeout(400);
    const r = await h.page.evaluate(() => ({ empty: (document.querySelector('.trempty h2') || {}).textContent || "", cards: document.querySelectorAll('.card[data-i]').length }));
    check(`#295 ${name} in the plan: Train shows the not-ready card, no lifting cards`, /no session screen yet/.test(r.empty) && r.cards === 0, r);
    await h.browser.close();
  }
  const h = await open({ hash: '#train', now: '2026-12-16T09:00:00', settings: { styles: ["pump"], trMode: "lift" } }); await h.page.waitForTimeout(400);
  check('#295 Muscle still opens the lifting session', await h.page.evaluate(() => !document.querySelector('.trempty') && document.querySelectorAll('.card[data-i]').length > 0));
  await h.browser.close();
})();
