/* BS74R1 = A (Kyle 18 Dec): Plan > Program on the phone is a deck of day cards; swipe between days; hold an exercise to
   move it to another day (only before the block starts, as in the plan editor). */
const { open, check } = require('../lib.js');
(async () => {
  const h = await open({ now: '2027-01-06T09:00:00', hash: '#plan/program' }); await h.page.waitForTimeout(700);
  const n = await h.ev('weekCodes().length');
  check('one card per training day', await h.ev('document.querySelectorAll(".dkc").length') === n, n);
  check('each card has the weekday, the session and a numbered list', await h.ev('[...document.querySelectorAll(".dkc")].every(c => c.querySelector(".dkd").textContent && c.querySelector(".dks").textContent && c.querySelectorAll("ol li").length)'));
  check('each card ends with exercises, sets and minutes', /\d+ exercises.*\d+ sets.*about \d+ min/s.test(await h.ev('document.querySelector(".dkc .dkf").innerText')));
  check('the deck scrolls sideways with snap', await h.ev('getComputedStyle(document.getElementById("dkdeck")).scrollSnapType').then(v => /x/.test(v)));
  check('today\'s card is in view', await h.ev('(c => { const d = document.getElementById("dkdeck"), b = c.getBoundingClientRect(); return b.left >= -2 && b.left < d.clientWidth / 2; })(document.querySelector(".dkc.today"))'));
  check('day buttons sit above the cards, one per day, today marked', await h.ev('document.querySelectorAll("#dkpick [data-dkgo]").length') === n && await h.ev('document.querySelector("#dkpick .on").textContent.slice(0,3) === document.querySelector(".dkc.today .dkd").textContent.slice(0,3)'));
  check('the old dots are gone', !(await h.ev('!!document.querySelector(".dkdots")')));
  await h.ev('document.querySelector("#dkpick [data-dkgo=\'0\']").click()'); await h.page.waitForTimeout(700);
  check('tapping a day button shows that day\'s card', await h.ev('(c => { const d = document.getElementById("dkdeck"), b = c.getBoundingClientRect(); return b.left >= -2 && b.left < d.clientWidth / 2; })(document.querySelectorAll(".dkc")[0])') && await h.ev('document.querySelector("#dkpick [data-dkgo=\'0\']").classList.contains("on")'));
  await h.ev('(c => document.getElementById("dkdeck").scrollLeft = c.offsetLeft - document.getElementById("dkdeck").offsetLeft - 16)(document.querySelector(".dkc.today"))'); await h.page.waitForTimeout(400);
  check('swiping moves the orange button', await h.ev('document.querySelector("#dkpick .on").textContent.slice(0,3) === document.querySelector(".dkc.today .dkd").textContent.slice(0,3)'));
  // hold an exercise (block not started in this test? check both cases)
  const box = await h.page.evaluate(() => { const b = document.querySelector('.dkc.today .dkx').getBoundingClientRect(); return { x: b.x + 10, y: b.y + 5 }; });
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
