// Kyle 20 Dec (Feedback rows 7, 8): the tile said "New badge to collect" without naming it, a tap did not show which badge,
// and the line stayed after the badge was collected.
const { open, check } = require("../lib.js");
const owner = require("../friends.js").PROFILES.find(p => p.name === "owner").opt;
(async () => {
  const h = await open(Object.assign({}, owner, { hash: "#progress" })); await h.page.waitForTimeout(1000);
  const nm = await h.ev(`(() => { const b = badges().find(x => x[2]); if (!b) return null; ls.set("gl.badgesNew", [b[1]]); render(); return b[1]; })()`);
  await h.page.waitForTimeout(500);
  check("an earned badge exists in the seed", !!nm, nm);
  const tile = () => h.ev(`(() => { const t = document.querySelector(".bdtile.new"); return t ? t.querySelector(".bdtn").textContent : null; })()`);
  const t0 = await tile(); check("the tile names the new badge", t0 && t0.includes(nm) && /Tap to collect/.test(t0), t0);
  await h.page.evaluate(() => document.querySelector(".bdtile.new").click()); await h.page.waitForTimeout(400);
  const p = await h.ev(`(() => { const b = document.querySelector(".bdall .badge.bnew"); return { open: document.querySelector(".bdall").open, pulse: !!b && b.classList.contains("bpulse"), name: b && b.dataset.bnew }; })()`);
  check("a tap on the tile opens the fold and the new badge pulses", p.open && p.pulse && p.name === nm, p);
  await h.page.evaluate(() => document.querySelector(".bdall .badge.bnew").click()); await h.page.waitForTimeout(300);
  const after = await h.ev(`(() => { const t = [...document.querySelectorAll(".bdtile")].find(x => x.dataset.bdfam && !x.classList.contains("new") && !/New:/.test(x.textContent)); return { anyNew: !!document.querySelector(".bdtile.new"), stored: ls.get("gl.badgesNew", []), txt: [...document.querySelectorAll(".bdtile .bdtn")].map(e => e.textContent).filter(x => /New/.test(x)) }; })()`);
  check("after collecting, no tile says New", !after.anyNew && !after.txt.length && !after.stored.includes(nm), after);
  check("no errors", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})();
