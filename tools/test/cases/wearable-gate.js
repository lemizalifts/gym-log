// Kyle 19 Dec 18:16 + 18:23: wearable features (Paste stats, HRV, resting heart rate, recovery score, strain, sleep stages) show only to a
// person who picked a wearable in Me › Wearable. Any new wearable feature must use hasWearable(); this test fails when one leaks.
const { open, check } = require("../lib.js");
const { PROFILES } = require("../friends.js");
const pr = n => PROFILES.find(p => p.name === n).opt;
const ON = { "gl.onboarded": true }, ADULT = { ageOk: { band: "adult" } };
const leaks = () => `(() => { document.querySelectorAll("details.sec").forEach(d => d.open = true);
  const t = document.querySelector("#view").innerText;
  return { tile: !!document.querySelector(".pastetile"), boxes: WEAR_ONLY.filter(c => document.querySelector('#view [data-col="' + c + '"]')),
    words: (t.match(/\\bHRV\\b|Resting HR|Recovery %|wearable|Whoop|strain/gi) || []).filter((w, i, a) => a.indexOf(w) === i), has: hasWearable() }; })()`;
(async () => {
  // a friend who said None, and a friend who never answered: nothing wearable on Today, Progress or the review
  for (const [name, src] of [["friend said None", "None"], ["friend with no answer", ""]]) {
    const o = pr("friend-3wk"), h = await open(Object.assign({}, o, { ls: ON, settings: Object.assign({}, o.settings, ADULT, { source: src || undefined }) }));
    if (src) await h.ev(`(sourceSet("None"), render(), 1)`);
    await h.page.waitForTimeout(600);
    const t = await h.ev(leaks());
    check(`${name}: no Paste stats tile and no wearable boxes on Today`, !t.has && !t.tile && !t.boxes.length, t);
    check(`${name}: Today names no wearable, HRV or strain`, !t.words.length, t.words);
    for (const r of ["progress", "progress/body", "progress/review"]) {
      await h.page.evaluate(r => location.hash = "#" + r, r); await h.page.waitForTimeout(500);
      const w = await h.ev(`(document.querySelector("#view").innerText.match(/\\bHRV\\b|Resting HR|Recovery %/g) || []).join()`);
      check(`${name}: ${r} shows no HRV or recovery score`, !w, w);
    }
    check(`${name}: no errors`, !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
  }
  // a friend who picked Whoop, and the owner's linked sheet: the tile is there
  for (const [name, o] of [["friend with Whoop", Object.assign({}, pr("friend-3wk"), { ls: ON, settings: Object.assign({}, pr("friend-3wk").settings, ADULT, { source: "Whoop" }) })], ["owner", pr("owner")]]) {
    const h = await open(o); await h.page.waitForTimeout(600);
    const t = await h.ev(leaks());
    check(`${name}: Paste stats tile shows`, t.has && t.tile, t);
    await h.browser.close();
  }
})();
