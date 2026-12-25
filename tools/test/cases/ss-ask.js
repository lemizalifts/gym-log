// A planned superset on two kinds of kit: the app asks if the two are close together, because it cannot know (Kyle 24 Dec)
const { open, check } = require('../lib.js');
const GO = '(week = 1, day = "D4", curEx = dayRows(1, "D4").findIndex(x => /SS-B/.test(x.name)), render())';
const G = { id: 'g1', name: 'Iron Works', pts: [], has: {}, swaps: {} }, H = { id: 'g2', name: 'Holiday gym', pts: [], has: {}, swaps: {} };
const lines = h => h.page.evaluate(() => [...document.querySelectorAll('#view .sssplit')].map(e => e.textContent.replace(/\s+/g, ' ').trim()));
const tap = async (h, how) => { await h.page.evaluate(how => document.querySelector(`#view .sssplit [data-ssx=${how}]`).click(), how); await h.page.waitForTimeout(300); };
const joined = h => h.ev('slides(dayRows(1, "D4")).some(g => g.length > 1)');
(async () => {
  for (const vp of [[390, 844], [320, 568], [1366, 768]]) {
    const h = await open({ hash: '#train', vp, settings: { gyms: [G, H], gymMain: 'g1', gymSkip: '2099-01-01' } }), at = vp[0] + ' px: ';
    await h.ev(GO); await h.page.waitForTimeout(500); let t = await lines(h);
    check(at + 'both cards ask, and nothing says how the kit stands', t.length === 2 && t.every(s => /^Superset with .+\. Are the two close together at Iron Works\? Yes, pair them No$/.test(s)), t);
    check(at + 'nothing goes over the side', await h.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    await tap(h, 'split'); t = await lines(h);
    check(at + 'No: the question is gone, the pair stays apart', t.length === 2 && t.every(s => /^You keep the superset with .+ apart at Iron Works\. Pair them$/.test(s)) && !await joined(h), t);
    await tap(h, 'keep'); check(at + 'Pair them joins the two', await joined(h) && !(await lines(h)).length);
    await h.ev('settings.gymAt = { id: "g2", day: isoDay(today0()), until: null }; render()'); await h.page.waitForTimeout(300); t = await lines(h);
    check(at + 'another gym gets its own question', t.length === 2 && /at Holiday gym\?/.test(t[0]), t);
    await tap(h, 'keep'); check(at + 'Yes joins the two', await joined(h));
    check(at + 'no errors', !h.errs.length, h.errs); await h.browser.close();
  }
  const h = await open({ hash: '#train', settings: { gymSkip: '2099-01-01' } }); await h.ev(GO); await h.page.waitForTimeout(400);
  check('with no gym saved the question names none', /close together\?/.test((await lines(h))[0]), await lines(h)); await h.browser.close();
})();
