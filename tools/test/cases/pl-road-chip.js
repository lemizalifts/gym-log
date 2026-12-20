// Kyle 20 Dec (Feedback row 10): the Road to chip's text spilled out of its box (the chip was squeezed by the text beside it).
// He keeps the chip words as they are ("Realistic", "A stretch", "Too much").
const { open, check } = require("../lib.js");
const owner = require("../friends.js").PROFILES.find(p => p.name === "owner").opt;
(async () => {
  const at = async (start, w) => { const h = await open(Object.assign({}, owner, { hash: "#progress/pl", vp: [w, 800], settings: Object.assign({}, owner.settings, { pl: { date: "", name: "", goal: { bench: 150 }, start: { bench: start } } }) }));
    await h.page.waitForTimeout(1200);
    const r = await h.ev(`(() => { const s = [...document.querySelectorAll("section.plx")].find(e => /Road to/.test((e.querySelector("h2") || {}).textContent)); const c = s.querySelector(".plrow>.plchip"), b = c.getBoundingClientRect(), p = s.getBoundingClientRect();
      const r = document.createRange(); r.selectNodeContents(c); const t = r.getBoundingClientRect();
      return { chip: c.textContent, inBox: t.left >= b.left && t.right <= b.right + 0.5, inCard: b.right <= p.right - 8 }; })()`);
    r.errs = h.errs; await h.browser.close(); return r; };
  for (const w of [320, 390]) for (const [start, want] of [[156, "Realistic"], [130, "Too much"], [143, "A stretch"]]) {
    const r = await at(start, w);
    check(`${w} px, max ${start} kg: chip says ${want}, text inside the chip, chip inside the card`, r.chip === want && r.inBox && r.inCard && !r.errs.length, r);
  }
})();
