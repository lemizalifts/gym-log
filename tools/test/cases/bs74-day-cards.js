/* BS74R1 = A (Kyle 18 Dec): Plan > Program on the phone has one block per day; hold an exercise to
   move it to another day (only before the block starts, as in the plan editor). */
const { open, check } = require('../lib.js');
(async () => {
  const h = await open({ now: '2027-01-06T09:00:00', hash: '#plan/program' }); await h.page.waitForTimeout(700);
  const n = await h.ev('weekCodes().length');
  check('one card per training day', await h.ev('document.querySelectorAll(".dkc").length') === n, n);
  check('each card has the weekday, the session and a numbered list', await h.ev('[...document.querySelectorAll(".dkc")].every(c => c.querySelector(".dkd").textContent && c.querySelector(".dks").textContent && c.querySelectorAll("ol li").length)'));
  check('each day ends with lifts, sets and minutes', /\d+ lifts.*\d+ sets.*~\d+ min/s.test(await h.ev('document.querySelector(".dkc .dkf").innerText')));
  // US31 (Kyle 24 Dec): the whole week on one page, two days side by side
  const at = () => h.page.evaluate(() => ({ cols: new Set([...document.querySelectorAll('.dkc')].map(e => Math.round(e.getBoundingClientRect().left))).size, side: document.scrollingElement.scrollWidth <= innerWidth, cut: [...document.querySelectorAll('.dkd,.dks,.dkx,.dkc li span,.dkf')].filter(e => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline').map(e => e.textContent), low: Math.min(...[...document.querySelectorAll('.dkx')].map(e => e.offsetHeight)) }));
  for (const [w, ts, cols] of [[260, '', 1], [320, '', 2], [320, 'xl', 1], [390, '', 2], [390, 'xl', 2], [430, 'l', 2], [768, '', 2]]) { await h.page.setViewportSize({ width: w, height: 800 }); await h.ev(`(settings.ts = "${ts}", applyTheme(), render(), 1)`); await h.page.waitForTimeout(250);
    const r = await at(); check(`${w} px ${ts || 'normal'}: ${cols} days side by side, nothing cut, every lift at least 44 px high`, r.cols === cols && r.side && !r.cut.length && r.low >= 44, r); }
  await h.page.setViewportSize({ width: 390, height: 844 }); await h.ev('(settings.ts = "", applyTheme(), render(), 1)'); await h.page.waitForTimeout(250);
  check('every exercise of the week is on the page', await h.ev('document.querySelectorAll(".dkc li").length === weekCodes().reduce((a, c) => a + dayRows(planWeek, c).length, 0)'));
  check('today is the one tinted day', await h.ev('(t => t.length === 1 && getComputedStyle(t[0]).backgroundColor !== getComputedStyle(document.querySelector(".dkc:not(.today)")).backgroundColor)(document.querySelectorAll(".dkc.today"))'));
  // hold an exercise (block not started in this test? check both cases)
  const box = await h.page.evaluate(() => { document.querySelector('.dkc.today').scrollIntoView({ block: 'center' }); const b = document.querySelector('.dkc.today .dkx').getBoundingClientRect(); return { x: b.x + 10, y: b.y + 5 }; });
  await h.page.mouse.move(box.x, box.y); await h.page.mouse.down(); await h.page.waitForTimeout(700); await h.page.mouse.up(); await h.page.waitForTimeout(300);
  check('a hold opens the move sheet from the bottom, not the history', await h.ev('getComputedStyle(document.querySelector("#dkmove .dkmsh")).bottom') === '0px' && await h.ev('document.getElementById("dkmove")?.classList.contains("on")') && !(await h.ev('document.getElementById("history")?.classList.contains("on") || false')));
  const locked = await h.ev('pedLocked()'), t = await h.ev('document.getElementById("dkmove").innerText');
  check(locked ? 'block started: the sheet says moves wait for the next block' : 'block not started: the sheet lists every day with its exercises and sets', locked ? /next block/i.test(t) : /move here/i.test(t) && /\d+ exercises · \d+ sets/.test(t), t.slice(0, 120));
  await h.ev('document.querySelector("#dkmove [data-act=dkmclose]").click()');
  // unlocked: a move goes through the plan editor
  await h.ev('rows.forEach(x => x.s.forEach(s => s.reps = "")); 1'); await h.plan('window.__saved = null; savePlanEditor = async () => { window.__saved = G_.ped.sessions.map(S => [S.code, S.ex.map(e => stripTags(e.name))]); }');
  const r = await h.ev('dayRows(1, weekCodes()[0])[0].r'), nm = await h.ev(`rows.find(y => y.r === ${r}).plain`), to = await h.ev('weekCodes()[1]');
  await h.ev(`dkMoveOpen(${r})`); await h.page.waitForTimeout(200);
  await h.ev(`document.querySelector('#dkmove [data-dkto="${to}"]').click()`); await h.page.waitForTimeout(300);
  const sv = await h.ev('JSON.stringify(window.__saved)');
  check('moving sends the exercise to the other day through the plan editor', sv && JSON.parse(sv).find(s => s[0] === to)[1].includes(nm) && !JSON.parse(sv).find(s => s[0] === 'D1' || s[0] === JSON.parse(sv)[0][0])[1].includes(nm) , sv && sv.slice(0, 200));
  await h.ev('document.querySelectorAll(".sheet.on").forEach(e => e.classList.remove("on"))');
  const b2 = await h.page.evaluate(() => { const b = document.querySelector('.dkc.today .dkx').getBoundingClientRect(); return { x: b.x + 10, y: b.y + 5 }; });
  await h.page.mouse.click(b2.x, b2.y); await h.page.waitForTimeout(500);
  check('a short tap still opens the history', await h.ev('document.getElementById("history")?.classList.contains("on") || false'));
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})().catch(e => { console.error(e); process.exit(1); });
