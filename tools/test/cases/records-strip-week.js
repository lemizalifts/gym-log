// Kyle 20 Dec (Feedback row 6): the Records strip on Progress listed the newest records whatever week was picked.
const { open, check } = require("../lib.js");
const { PROFILES } = require("../friends.js");
const owner = PROFILES.find(p => p.name === "owner").opt;
(async () => {
  const h = await open(Object.assign({}, owner, { hash: "#progress" })); await h.page.waitForTimeout(1200);
  const at = async w => { await h.ev(`pWeek = ${w}; render()`); await h.page.waitForTimeout(300);
    return h.ev(`(() => { const s = document.querySelector(".recstrip"); const want = new Set(records().filter(r => r.top && !r.y.arch && r.y.week === ${w}).map(r => shortName(r.y, 2)));
      return s ? { names: [...s.querySelectorAll(".c em")].map(e => e.textContent), want: [...want], label: s.getAttribute("aria-label") || s.textContent.trim() } : null; })()`); };
  for (const w of [2, 3]) { const r = await at(w);
    check(`week ${w}: every record in the strip is from week ${w}`, r && r.names.length > 0 && r.names.every(n => r.want.includes(n)) && r.label.includes(`Week ${w} records`), r); }
  const a = await at(2), b = await at(3);
  check("the strip changes with the week", JSON.stringify(a.names) !== JSON.stringify(b.names) || a.label !== b.label, { a, b });
  const n = await at(4);
  check("a week with no records says so", n && n.names[0] === "Week 4" && /No new records/.test(await h.ev(`document.querySelector(".recstrip").textContent`)), n);
  check("no errors", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})();
