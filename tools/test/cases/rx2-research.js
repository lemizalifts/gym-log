/* RX2 (Kyle 19 Dec, 13:15 note; look picked 16:42): the research tag on an exercise card opens "This exercise" first:
   its muscles, where the rep is hardest, the exercise book grade and reason, every topic that applies (all open,
   nothing folded), then the coach's rule. An exercise the book does not have still shows the general research. */
const { open, check } = require('../lib.js');
(async () => {
  const h = await open({ hash: '#train' }); await h.page.waitForTimeout(800);
  await h.ev('(week = 1, day = "D6", curEx = 0, render())'); await h.page.waitForTimeout(500);
  const pick = await h.ev(`(() => { const x = dayRows(1, "D6").find(y => /dip/i.test(y.plain)) || dayRows(1, "D6")[0]; curEx = slideIx(dayRows(1, "D6"), x); render(); return x.plain; })()`);
  await h.page.waitForTimeout(500);
  await h.ev(`(() => { const x = dayRows(1, "D6").find(y => y.plain === ${JSON.stringify(pick)}); document.querySelector('.card[data-i="' + rows.indexOf(x) + '"] .evchip').click(); })()`);
  await h.page.waitForTimeout(800);
  const s = await h.ev(`(() => { const el = document.getElementById("evsheet"), x = el.querySelector(".evx"); return { open: el.classList.contains("on"), first: el.querySelector(".sheetbody > section") === x, name: x && x.querySelector("h2").textContent, tags: x ? [...x.querySelectorAll(".evt")].map(t => t.textContent) : [], grade: x && x.querySelector(".evxh .evgr")?.textContent, topics: x ? x.querySelectorAll(".evxr").length : 0, folded: !!el.querySelector("details"), why: /Why the coach said this/.test(el.textContent), keys: el.querySelectorAll(".evkey").length }; })()`);
  check('the tag opens the sheet with "This exercise" first', s.open && s.first, [pick, s.name]);
  check('it names the exercise and its muscles as tags', s.name && s.tags.length >= 1, s.tags);
  check('the exercise book grade and number of studies show', /^Grade [A-DM] · (\d+ stud(y|ies)|no direct study)$/.test(s.grade || ''), s.grade);
  check('every topic that applies is listed, nothing folded', s.topics >= 4 && !s.folded, [s.topics, s.folded]);
  check('the coach rule follows, with the grade key once', s.why && s.keys === 1, s);
  check('a dip is hardest when stretched (book row profile L)', !/dip/i.test(pick) || s.tags.includes('Hardest when stretched'), s.tags);
  // an exercise that is not in the book
  const t = await h.ev(`(async () => { const x = Object.assign({}, dayRows(1, "D6")[0], { plain: "Zzz unknown press" }); await evSheet("1.3", x); return document.getElementById("evsheet").innerText; })()`);
  check('an exercise not in the book says so and still shows the topics', /not in the exercise book yet/.test(t) && /Proximity to failure/.test(t), t.slice(0, 160));
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})();
