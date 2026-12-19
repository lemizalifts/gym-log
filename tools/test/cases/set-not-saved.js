/* RW83: when Google refuses a set, the set's own Save button says Retry and one line says "Not saved. Tap Retry." */
const { open, check } = require("../lib.js");
const save = (h, k) => h.page.evaluate(([i, k]) => { const c = document.querySelector('.card[data-i="' + i + '"]'), set = c.querySelector('[data-k="' + k + '"]');
  const ld = c.querySelector("[data-a=load]"); if (ld && !ld.value) { ld.value = "100"; ld.dispatchEvent(new Event("input", { bubbles: true })); ld.dispatchEvent(new Event("change", { bubbles: true })); }
  const r = set.querySelector("[data-a=reps]"); r.value = "8"; r.dispatchEvent(new Event("input", { bubbles: true })); set.querySelector('.rir button[data-v="2"]').click(); set.querySelector("[data-a=save]").click(); }, [h.ci, k]);
const look = h => h.page.evaluate(i => { const c = document.querySelector('.card[data-i="' + i + '"]'), s = [...c.querySelectorAll(".set.nosave")], m = [...c.querySelectorAll(".nosavemsg")], p = c.querySelector(".pendline");
  return { n: s.length, k: s[0] ? +s[0].dataset.k : -1, btn: s[0] ? s[0].querySelector(".save").textContent : "", bg: s[0] ? getComputedStyle(s[0].querySelector(".save")).backgroundColor : "", msgs: m.length, msg: m[0] ? m[0].textContent : "", after: !!(m[0] && m[0].previousElementSibling === s[0]), pendHidden: p.hidden, btns: [...c.querySelectorAll(".set .save")].map(b => b.textContent).join("|"), sx: document.documentElement.scrollWidth <= innerWidth }; }, h.ci);
const start = async mode => { const h = await open({ hash: "#train", token: true, mode, ls: { "gl.signedIn": true } }); await h.ev('week = 1; day = "D1"; curEx = 1; sdOpen.add("1|D1"); render()'); await h.page.waitForTimeout(300); h.ci = await h.ev("rows.indexOf(dayRows(week, day)[1])"); return h; };
(async () => {
  let h = await start("refuse"); await save(h, 0); await h.page.waitForTimeout(900);
  let a = await look(h);
  check("refused: set 1 is marked, its button says Retry and is red", a.n === 1 && a.k === 0 && a.btn === "Retry" && a.bg === "rgb(198, 40, 40)", a);
  check("refused: one line, Not saved. Tap Retry., under that set", a.msgs === 1 && a.msg === "Not saved. Tap Retry." && a.after, a);
  check("refused: the On this phone line is hidden, the set stays in the queue", a.pendHidden && (await h.ev("queue.length")) >= 1, a.pendHidden);
  await h.page.evaluate(i => document.querySelector('.card[data-i="' + i + '"] .set.nosave .save').click(), h.ci); await h.page.waitForTimeout(700);
  a = await look(h); check("Retry while Google still refuses: the mark stays, one line", a.n === 1 && a.btn === "Retry" && a.msgs === 1 && (await h.ev("loggedSets(dayRows(week, day)[1])")) === 1, a);
  await save(h, 1); await h.page.waitForTimeout(900);
  a = await look(h); check("a second refused set: only the newest set is marked", a.n === 1 && a.k === 1 && a.msgs === 1, a);
  h.state.mode = "ok"; await h.page.evaluate(i => document.querySelector('.card[data-i="' + i + '"] .set.nosave .save').click(), h.ci); await h.page.waitForTimeout(900);
  a = await look(h); check("Retry when Google accepts: no mark, no line, the buttons show the tick", a.n === 0 && a.msgs === 0 && /^✓\|✓/.test(a.btns) && (await h.ev("queue.length")) === 0, a);
  check("refused run: no sideways scroll, no page errors", a.sx && !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
  h = await start("offline"); await save(h, 0); await h.page.waitForTimeout(700);
  a = await look(h); check("no signal is not a refusal: no Retry mark, On this phone shows", a.n === 0 && a.msgs === 0 && !a.pendHidden, a); await h.browser.close();
  h = await start("ok"); await save(h, 0); await h.page.waitForTimeout(600);
  a = await look(h); check("a normal save shows no mark", a.n === 0 && a.msgs === 0, a); await h.browser.close();
})();
