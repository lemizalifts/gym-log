// Kyle 20 Dec (Feedback rows 11, 12): on a rest day the Train tab shows "zzz" in its own colour, not a blue icon,
// and Today has no "Not up to it today?" row (there is no training to change).
const { open, check } = require("../lib.js");
(async () => {
  const h = await open({ now: "2026-12-20T18:00:00", hash: "#today" }); await h.page.waitForTimeout(800);
  await h.ev(`rows.find(x => x.sets).s[0].reps = "8"; tabFrost(); render()`).catch(() => {}); await h.page.waitForTimeout(400);
  const t = await h.ev(`(() => { const a = document.querySelector('#tabs a[data-r=train]'), z = a.querySelector('.zzz'), s = a.querySelector('svg');
    return { iced: a.classList.contains('iced'), z: z && getComputedStyle(z).display !== 'none' ? z.textContent : null, svg: s && getComputedStyle(s).display, col: z && getComputedStyle(z).color, tab: getComputedStyle(a).color }; })()`);
  check("rest day: the Train tab shows zzz instead of the icon", t.iced && t.z === "zzz" && t.svg === "none", t);
  check("rest day: zzz is in the tab's own colour, not blue", t.col === t.tab, t);
  check("rest day: Today has no 'Not up to it today?' row", await h.ev(`document.documentElement.classList.contains("restday") && !document.querySelector(".illrow")`));
  check("no errors", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
  const g = await open({ now: "2026-12-21T09:00:00", hash: "#today" }); await g.page.waitForTimeout(800);
  await g.ev(`rows.find(x => x.sets).s[0].reps = "8"; tabFrost(); 1`).catch(() => {});
  check("a training day keeps the normal icon", await g.ev(`(() => { const a = document.querySelector('#tabs a[data-r=train]'); return !a.classList.contains('iced') && getComputedStyle(a.querySelector('svg')).display !== 'none'; })()`));
  check("training day: the 'Not up to it today?' row is still there", await g.ev(`!!document.querySelector(".illrow")`)); await g.browser.close();
})();
