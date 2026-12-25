// SQ2 (Kyle 25 Dec): a planned superset on two kinds of kit: the app asks if the two are close together, because it cannot know
const { open, check } = require('../lib.js');
const GO = '(week = 1, day = "D4", curEx = dayRows(1, "D4").findIndex(x => /SS-B/.test(x.name)), render())';
const G = { id: 'g1', name: 'Iron Works', pts: [], has: {}, swaps: {} }, H = { id: 'g2', name: 'Holiday gym', pts: [], has: {}, swaps: {} };
const head = h => h.page.evaluate(() => [...document.querySelectorAll('#deck .ssj')].filter(e => e.offsetHeight).map(e => (e.classList.contains('on') ? 'ON ' : 'ASK ') + e.innerText.replace(/\s+/g, ' ').trim()));
const pairTags = h => h.page.evaluate(() => [...document.querySelectorAll('#deck .sspair')].filter(e => e.offsetHeight).map(e => e.textContent));
const tap = async (h, q) => { await h.page.evaluate(q => [...document.querySelectorAll(q)].find(e => e.offsetHeight).click(), q); await h.page.waitForTimeout(400); };
const joined = h => h.ev('slides(dayRows(1, "D4")).some(g => g.length > 1)');
const ASK = /^ASK 6 Preacher curl Close together here\? Then do them as a superset\. Yes No 7 Single-arm cross-body cable extension$/i, ON = /^ON 6a Preacher curl Superset( B)?: one set of each, then rest Unpair 6b Single-arm cross-body cable extension$/i;
(async () => {
  for (const vp of [[390, 844], [320, 568], [1366, 900]]) {
    const h = await open({ hash: '#train', vp, settings: { gyms: [G, H], gymMain: 'g1', gymSkip: '2099-01-01' } }), at = vp[0] + ' px: ', pc = vp[0] > 1000;
    await h.ev(GO); await h.page.waitForTimeout(500); let t = await head(h);
    check(at + 'the app asks above the open lift, and both lifts are named', t.length === 1 && ASK.test(t[0]), t);
    const m = await h.page.evaluate(() => { const b = [...document.querySelectorAll('#deck .ssj .linkbtn')].filter(e => e.offsetHeight).map(e => { const r = e.getBoundingClientRect(), a = getComputedStyle(e, '::after'); return r.height - 4 - parseFloat(a.top) - parseFloat(a.bottom); }), j = [...document.querySelectorAll('#deck .ssj')].find(e => e.offsetHeight), h2 = j.closest('.tli,.card').querySelector('h2'); return { tap: b, wide: document.documentElement.scrollWidth - innerWidth, above: j.getBoundingClientRect().bottom <= h2.getBoundingClientRect().top + 1 }; });
    check(at + 'it is above the title, fits, and the buttons are 44 px to tap', m.above && m.wide <= 1 && m.tap.length === 2 && m.tap.every(x => x >= 44), m);
    if (!pc) { check(at + 'the closed second lift has no button while the question shows', !(await pairTags(h)).length); await tap(h, '#deck .tll[data-ex="6"]'); t = await pairTags(h);
      check(at + 'the open second lift has "Pair with 6" and not the question above it', t.join() === 'Pair with 6' && !(await head(h)).length, t); await tap(h, '#deck .tll[data-ex="5"]'); }
    await tap(h, '#deck .ssj [data-ssx=split]');
    check(at + 'No: the question goes, the lifts stay apart', !(await head(h)).length && !await joined(h));
    if (pc) { await h.ev('(goEx(6), 0)'); await h.page.waitForTimeout(500); }
    t = await pairTags(h); check(at + 'the second lift offers the pair again', t.length === 1 && t[0] === 'Pair with 6', t);
    if (!pc) { await tap(h, '#deck .tll[data-ex="6"]'); t = await pairTags(h); check(at + 'also when that lift is open, one time', t.length === 1, t); }
    await tap(h, '#deck .sspair'); t = await head(h); check(at + 'Pair with 6 joins the two, and the pair is the open slide', await joined(h) && t.length === 1 && ON.test(t[0]) && await h.ev('curEx') === 5, t);
    if (pc) check(at + 'no card of the pair is cut', await h.page.evaluate(() => [...document.querySelectorAll('.ssgroup>.card')].every(c => c.offsetHeight >= c.scrollHeight - 2)));
    await tap(h, '#deck .ssj [data-ssx=split]'); check(at + 'Unpair takes them apart, the first lift stays open', !await joined(h) && await h.ev('curEx') === 5);
    await h.ev('settings.gymAt = { id: "g2", day: isoDay(today0()), until: null }; render()'); await h.page.waitForTimeout(300); t = await head(h);
    check(at + 'another gym gets its own question', t.length === 1 && ASK.test(t[0]), t);
    await h.ev('(window.s0 = JSON.stringify(rows.find(x => x.week === 1 && x.day === "D4" && /SS-B/.test(x.name)).s), rows.find(x => x.week === 1 && x.day === "D4" && /SS-B/.test(x.name)).s.forEach(s => { s.reps = 10; }), render())'); await h.page.waitForTimeout(300);
    check(at + 'no question when one of the lifts is finished', !(await head(h)).length && !(await pairTags(h)).length); await h.ev('(rows.find(x => x.week === 1 && x.day === "D4" && /SS-B/.test(x.name)).s = JSON.parse(window.s0), render())'); await h.page.waitForTimeout(300);
    await tap(h, '#deck .ssj [data-ssx=keep]'); check(at + 'Yes joins the two, only at that gym', await joined(h) && await h.ev('gymBy("g1").ss[Object.keys(gymBy("g1").ss)[0]]') === 'split');
    check(at + 'no errors', !h.errs.length, h.errs); await h.browser.close();
  }
  // three lifts with one letter on three kinds of kit: the third one can join the pair
  const h = await open({ hash: '#train', settings: { gyms: [G], gymMain: 'g1', gymSkip: '2099-01-01' } });
  await h.ev(`(dayRows(1, "D4")[4].name = dayRows(1, "D4")[4].name + " (SS-B)", ${GO})`); await h.page.waitForTimeout(400);
  const three = () => h.ev('slides(dayRows(1, "D4")).map(g => g.length).join()'), was = await three();
  await tap(h, '#deck .ssj [data-ssx=keep]'); const two = await three(); await tap(h, '#deck .sspair'); const all = await three();
  check('a third lift joins the pair with one tap', /^1(,1)*$/.test(was) && /2/.test(two) && /3/.test(all), [was, two, all]); await h.browser.close();
})();
