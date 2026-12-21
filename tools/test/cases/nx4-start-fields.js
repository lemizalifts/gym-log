// NX4 C (Kyle 21 Dec 13:02): a new person starts with only the Food and day boxes a coach rule or target reads. The rest start
// off and Me › Check-in fields turns them on. A mission that reads a box turns that box on.
const { open, check } = require("../lib.js");
const { PROFILES, onboard } = require("../friends.js");
const pr = n => PROFILES.find(p => p.name === n).opt;
(async () => {
  const h = await open(Object.assign({ hash: "#today" }, pr("new-friend"))); await onboard(h); await h.page.waitForTimeout(600);
  const r = await h.ev(`({ off: START_OFF.filter(c => hiddenF(c)), day: fieldsOf("day", tDay).filter(f => f.length > 1 && f[3] !== "text" && !hiddenF(f[0])).map(f => f[0]) })`);
  check("new friend: carbs, fat, fibre, water, caffeine, last caffeine and creatine start off", r.off.length === 7, r.off);
  check("new friend: Food and day asks calories, protein, stress and joint pain", r.day.join() === "K,L,BE,BF", r.day);
  await h.page.evaluate(() => location.hash = "#me/fields"); await h.page.waitForTimeout(600);
  const b = await h.ev(`(() => { const x = document.querySelector('[data-act=fieldtog][data-col="P"]'); if (!x) return null; x.click(); return !hiddenF("P"); })()`);
  check("Check-in fields turns Water back on", b === true, b);
  await h.ev(`(settings.goals = ["health"], 1)`);
  const m = await h.ev(`(() => { const d = document.createElement("button"); d.dataset.rifoc = "1"; d.dataset.v = "mf:caffeine"; document.body.append(d); d.click(); return [hiddenF("Q"), hiddenF("R")]; })()`);
  check("picking Caffeine Curfew turns on Caffeine and Last caffeine", m[0] === false && m[1] === false, m);
  check("no errors", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
  const o = await open({ hash: "#today" }); await o.page.waitForTimeout(500);
  check("owner (set up before NX4) keeps every food box", !(await o.ev(`START_OFF.some(c => hiddenF(c))`)));
  await o.browser.close();
})();
