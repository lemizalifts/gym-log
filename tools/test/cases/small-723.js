// #723: a clear name for one number on the screen
const { open, check } = require("../lib.js");
(async () => {
  const at = async (o, f) => { const h = await open({ fast: true, token: true, ...o }); await f(h); check("no page errors", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close(); };
  for (const [s, now, want] of [["Saturday", "2026-12-25T18:00:00", "Weekly review"], ["Monday", "2026-12-27T18:00:00", "Sunday review"]]) await at({ now, hash: "#today" }, async h => {
    const t = await h.ev(`(() => { start = new Date(2026, 11, ${s === "Monday" ? 21 : 19}); const d = document.createElement("div"); d.innerHTML = reviewDayCard(1); return d.querySelector(".nutlabel").textContent; })()`); check(`#723 a block that starts on ${s}: ${want}`, t.startsWith(want + " · week 1"), t); });
})();
