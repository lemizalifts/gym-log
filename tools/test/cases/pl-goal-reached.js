// Kyle 20 Dec (Feedback row 10): Road to 150 kg said "Realistic" when the estimated max (155.5 kg) was already past the goal.
const { open, check } = require("../lib.js");
const owner = require("../friends.js").PROFILES.find(p => p.name === "owner").opt;
(async () => {
  const at = async (start, w = 390) => { const h = await open(Object.assign({}, owner, { hash: "#progress/pl", vp: [w, 800], settings: Object.assign({}, owner.settings, { pl: { date: "", name: "", goal: { bench: 150 }, start: { bench: start } } }) }));
    await h.page.waitForTimeout(1200);
    const r = await h.ev(`(() => { const s = [...document.querySelectorAll("section.plx")].find(e => /Road to/.test((e.querySelector("h2") || {}).textContent)); const c = s.querySelector(".plrow>.plchip"), b = c.getBoundingClientRect(), p = s.getBoundingClientRect();
      return { chip: c.textContent, txt: s.textContent, fits: c.scrollWidth <= c.clientWidth + 1 && b.right <= p.right - 8 }; })()`);
    r.errs = h.errs; await h.browser.close(); return r; };
  const a = await at(156);
  check("goal already passed: the chip says Goal reached, not Realistic", a.chip === "Goal reached" && /already past this goal/.test(a.txt), a.chip);
  const b = await at(130);
  check("goal ahead: the chip rates it", ["Realistic", "A stretch", "Too much"].includes(b.chip) && !/already past/.test(b.txt), b.chip);
  for (const w of [320, 390]) { const c = await at(156, w); check(`${w} px: the chip text fits inside the card`, c.fits, c.chip); }
  check("no errors", !a.errs.length && !b.errs.length, a.errs.concat(b.errs).slice(0, 3));
})();
