/* Kyle's Feedback rows 2-4 (21 Dec): (2) step 2 of the Train guide was off the page: the lit exercise card was taller than
   the screen, so its top went under the header and the light covered everything. (3) each guide says what the page and
   its main parts do. (4) the Today guide points to the places in Me where a person changes what they see.
   Every step at 320, 390, 430 px and PC: the lit part and the tip card are on screen and do not overlap.
   Kyle 21 Dec 23:54: a guide for each Plan and Progress sub-tab and for Me, in his reviewed wording (guides.json).
   Two case files run this, two screen sizes each (GR_PART 0: 320 px and 430 px; 1: 390 px and PC): as one file it took
   237 s of the runner's 300 s limit on a loaded CI machine. */
const { open, check, settle } = require('./lib.js');
const PART = +process.env.GR_PART || 0, PARTS = '#guide .gspot, #guide .gtip';
(async () => {
  for (const vp of [[320, 568], [390, 844], [430, 932], [1440, 900]].filter((_, i) => i % 2 === PART)) for (const r of ['today', 'train', 'plan/week', 'plan/program', 'plan/machines', 'plan/cardio', 'plan/build', 'progress/overview', 'progress/strength', 'progress/body', 'progress/review', 'me']) {
    const h = await open({ hash: '#' + r, now: '2026-12-16T09:00:00', ls: { 'gl.guides': {}, 'gl.guideNew': 1 }, vp });
    // the guide opens about 1 s after the page; under CI load a fixed 1600 ms was sometimes short
    await h.page.waitForSelector('#guide', { timeout: 8000 }).catch(() => {}); await settle(h.page, PARTS, 5000);
    const bad = [], texts = []; let n = 0, tall = null;
    while (n++ < 14) {
      const a = await h.page.evaluate(() => { const d = document.getElementById('guide'); if (!d) return null; const s = d.querySelector('.gspot').getBoundingClientRect(), t = d.querySelector('.gtip').getBoundingClientRect(), ns = d.classList.contains('nospot');
        return { num: d.querySelector('.gnum').textContent, ns, h: s.height, text: d.querySelector('p').textContent,
          ok: (ns || (s.top >= 0 && s.bottom <= innerHeight + 1 && s.left >= 0 && s.right <= innerWidth + 1 && s.width >= 20 && s.height >= 20)) && t.top >= 0 && t.bottom <= innerHeight + 1 && (ns || !(s.bottom > t.top + 1 && s.top < t.bottom - 1)) }; });
      if (!a) break;
      texts.push(a.text); if (!a.ok) bad.push(a); if (/^Log a set/.test(a.text)) tall = a.h;
      await h.page.evaluate(() => document.querySelector('#guide [data-g=next]').click());
      // wait for the next step (or the end of the guide), then for the light and the card to stop moving: a fixed 350 ms
      // read them part-way on a loaded machine (390 px Today, step 7 of 9, 22 Dec)
      await h.page.waitForFunction(n => { const d = document.getElementById('guide'); return !d || d.querySelector('.gnum').textContent !== n; }, a.num, { timeout: 4000 }).catch(() => {});
      await settle(h.page, PARTS, 5000);
    }
    check(`${vp[0]} px ${r}: every step's light and card are on screen and apart`, texts.length >= 2 && !bad.length, bad[0] || texts.length);
    if (vp[0] === 1440) check(`PC ${r}: no step says tap (a PC has a mouse)`, !texts.some(x => /\btap\b/i.test(x)), texts.find(x => /\btap\b/i.test(x)));
    check(`${vp[0]} px ${r}: the last step says how to see the guide again`, /(Tap|Click) \? to see this guide again\.$/.test(texts[texts.length - 1] || ''), texts[texts.length - 1]);
    if (vp[0] === 390) {
      if (r === 'today') check('today: the guide points to Check-in fields in Me', texts.some(t => /Check-in fields/.test(t)), texts);
      if (r === 'today') { const w = await h.ev('hasWearable()'); check('today: the Food and day step names steps only with a wearable', texts.some(t => /^Food, steps and check-out/.test(t)) === !!w && texts.some(t => /^Food(, steps)? and check-out/.test(t)), [w, texts.find(t => /^Food/.test(t))]); }
      if (r === 'me') check('me: the guide points to Targets', texts.some(t => /calories and macros/.test(t)), texts);
      if (r === 'train') check('train: the set step lights one set row, not the whole card', tall === null || tall < 200, tall);
    }
    check(`${vp[0]} px ${r}: no errors`, !h.errs.length, h.errs.slice(0, 2));
    await h.browser.close();
  }
})();
