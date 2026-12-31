const { open, check } = require("../lib.js");
// Practice session: a swap or a note ticked step 1 "Log a set".
(async () => {
  const h = await open({ now: "2026-12-21T09:00:00", hash: "#train", token: true }); await h.ev("(startPractice(), 1)"); await h.page.waitForTimeout(400);
  const on = () => h.page.evaluate(() => [...document.querySelectorAll("#pracbar li")].map(e => +e.classList.contains("ok")).join("")), n0 = h.writes.length;
  await h.ev('(x => { x.notes = "seat 4"; return writeLog(x, "flags").then(() => 1); })(dayRows(week, day)[0])'); await h.page.waitForTimeout(200); check("a note ticks no step", await on() === "0000", await on());
  await h.ev('(x => swapTo(x, libList().find(e => !dayRows(week, day).some(y => y.plain === e.name)).name).then(() => 1))(dayRows(week, day).find(x => !loggedSets(x)))'); await h.page.waitForTimeout(400); check("a swap ticks step 3 only", await on() === "0010", await on());
  await h.page.evaluate(() => { const c = document.querySelector(".card[data-i]"), f = (e, t) => e.dispatchEvent(new Event(t, { bubbles: true })), l = c.querySelector("[data-a=load]"), s = c.querySelector(".set"), r = s.querySelector("[data-a=reps]"); if (l) { l.value = "20"; f(l, "input"); f(l, "change"); } r.value = "8"; f(r, "input"); s.querySelector('.rir button[data-v="2"]').click(); s.querySelector("[data-a=save]").click(); });
  await h.page.waitForTimeout(600); const s = await on(); check("a saved set ticks step 1", s[0] === "1", s); check("nothing goes to the sheet", h.writes.length === n0); check("no page errors", !h.errs.length, h.errs); process.exit();
})();
