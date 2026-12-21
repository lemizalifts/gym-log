/* #295 (Kyle 21 Dec 15:23, "Not ready card") is replaced by TT14 (21 Dec): Calisthenics, Hybrid and Conditioning now have
   screens. In the plan, Calisthenics keeps the lifting session with its setup card above it; Hybrid and Conditioning open
   on their own setup, never the Muscle machine session. Muscle and Strength open as before. */
const { open, check } = require('../lib.js');
const tt = h => h.page.waitForFunction(() => !!window.GN_TT && !/Loading…/.test(document.querySelector('#view')?.innerText || ''), null, { timeout: 8000 }).catch(() => {});
(async () => {
  for (const [mode, sty, name, lift] of [["body", "body", "Calisthenics", true], ["iron", "iron", "Hybrid", false], ["grind", "grind", "Conditioning", false]]) {
    const h = await open({ hash: '#train', now: '2026-12-16T09:00:00', settings: { styles: ["pump", sty], trMode: mode } }); await tt(h); await h.page.waitForTimeout(300);
    const r = await h.page.evaluate(() => ({ setup: (document.querySelector('.tt-setup h2') || {}).textContent || "", cards: document.querySelectorAll('.card[data-i]').length, empty: !!document.querySelector('.trempty') }));
    check(`TT14 ${name} in the plan: its setup card${lift ? " above the lifting session" : ", no lifting cards"}`, /Set up/.test(r.setup) && !r.empty && (lift ? r.cards > 0 : r.cards === 0), r);
    await h.browser.close();
  }
  for (const [mode, sty, name] of [["str", "power", "Strength"], ["body", "body", "Calisthenics"]]) {   // #294 (Kyle 21 Dec 16:01): Add button on the Train type card
    const h = await open({ hash: '#train', now: '2026-12-16T09:00:00', settings: { styles: ["pump"], trMode: mode } }); await tt(h); await h.page.waitForTimeout(300);
    const had = await h.page.evaluate(n => [...document.querySelectorAll('.trempty [data-act=tradd]')].some(b => b.textContent === `Add ${n} to my plan`), name);
    await h.page.evaluate(() => document.querySelector('.trempty [data-act=tradd]')?.click()); await h.page.waitForTimeout(400);
    const r = await h.ev(`({ st: settings.styles, empty: !!document.querySelector('.trempty'), add: !!document.querySelector('[data-act=tradd]') })`);
    check(`#294 ${name}: the not-in-plan card has Add ${name} to my plan, and it adds the type`, had && r.st.includes(sty) && !r.add && !r.empty, r);
    await h.browser.close();
  }
  const h = await open({ hash: '#train', now: '2026-12-16T09:00:00', settings: { styles: ["pump"], trMode: "lift" } }); await h.page.waitForTimeout(400);
  check('#295 Muscle still opens the lifting session', await h.page.evaluate(() => !document.querySelector('.trempty') && document.querySelectorAll('.card[data-i]').length > 0));
  await h.browser.close();
})();
