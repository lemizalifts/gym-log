// Kyle 19 Dec 18:16 "fix all picks" (friend test run): record names were cut to "Overh..." on small phones, and the builder told
// someone with no logged sets that "Use as my plan replaces your current plan".
const { open, check } = require("../lib.js");
const { PROFILES } = require("../friends.js");
const owner = PROFILES.find(p => p.name === "owner").opt;
(async () => {
  for (const w of [320, 390]) {
    const h = await open(Object.assign({}, owner, { vp: [w, 760], hash: "#progress" })); await h.page.waitForTimeout(1200);
    await h.ev(`pWeek = 3; render()`); await h.page.waitForTimeout(300);   // the strip follows the picked week (Kyle 20 Dec); week 3 holds the records
    const r = await h.ev(`(() => { const s = document.querySelector(".recstrip"); if (!s) return null; const c = [...s.querySelectorAll(".c")].filter(e => e.offsetParent);
      return { n: c.length, cut: c.flatMap(e => [...e.querySelectorAll("em, b")]).filter(e => e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1).map(e => e.textContent), over: s.scrollWidth > s.clientWidth }; })()`);
    check(`${w} px: the records strip shows 2 records`, r && r.n === 2, r);
    check(`${w} px: no record name or load is cut`, r && !r.cut.length && !r.over, r);
    check(`${w} px: no errors`, !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
  }
  const h = await open(Object.assign({}, owner, { vp: [1280, 800], hash: "#progress" })); await h.page.waitForTimeout(1200);
  await h.ev(`pWeek = 3; render()`); await h.page.waitForTimeout(300);
  check("PC: the records strip keeps 3 records", await h.ev(`[...document.querySelectorAll(".recstrip .c")].filter(e => e.offsetParent).length`) === 3); await h.browser.close();
  // the builder's Use it text for a friend (own sheet): with and without logged sets
  const nf = PROFILES.find(p => p.name === "new-friend").opt;
  const txt = async logged => { const b = await open(logged ? Object.assign({}, owner, { hash: "#plan/build", settings: Object.assign({}, owner.settings, { sheetMode: "own" }) }) : Object.assign({}, nf, { hash: "#plan/build" })); await b.page.waitForTimeout(900);
    const has = await b.ev(`rows.some(x => x.week > 0 && loggedSets(x))`);
    await b.page.evaluate(() => document.querySelector("[data-act=pbbuild]").click()); await b.page.waitForTimeout(300);
    const t = await b.page.locator("[data-act=pbsave]").locator("xpath=..").innerText().catch(() => ""), use = await b.ev(`!!document.querySelector("[data-act=pbuse]")`); await b.browser.close(); return { has, t, use }; };
  const a = await txt(true), n = await txt(false);
  check("logged sets: the text says this block cannot replace the current one, and Use as my plan is hidden", a.has && /cannot replace it/.test(a.t) && !a.use, a);
  check("nothing logged: the text says nothing is lost, and Use as my plan is there", !n.has && /Nothing is logged in that plan yet, so nothing is lost/.test(n.t) && n.use, n);
  check("the old 'replaces your current plan' text is gone", !/replaces your current plan/.test(a.t + n.t));
})();
