/* B13 rework (Kyle 16 Dec 14:29): each colour-vision type keeps the app's own colours. Only a colour that type cannot see is
   swapped, and only to grey (never to a shade of a hue already in use). Red-weak and green-weak eyes see 3 hues (blue, yellow,
   grey) and blue-yellow eyes see 3 (red, cyan, grey), so the second item of a hue gets stripes and a dashed edge.
   The swaps were picked with the Machado 2009 simulation ("App fixes/B13 colour vision rework/"). */
const { open, check } = require("../lib.js");
const fs = require("fs"), path = require("path");
const css = fs.readFileSync(path.join(__dirname, "../../../app.css"), "utf8");
const isGrey = h => { const [r, g, b] = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)); return r === g && g === b; };
const rule = (t, k) => (css.match(new RegExp(`html\\[data-cv=${t}\\] \\.mb-${k}\\{--c:(#[0-9a-fA-F]{6});--cl:(#[0-9a-fA-F]{6})\\}`)) || []).slice(1);
(async () => {
  check("green-weak: only Blood flow (red) is swapped, to grey", rule("deutan", "bfr").length === 2 && rule("deutan", "bfr").every(isGrey) && ["ss", "lp", "sh", "ds", "rp"].every(k => !rule("deutan", k).length), rule("deutan", "bfr"));
  check("blue-yellow: only Drop sets (gold) is swapped, to grey", rule("tritan", "ds").length === 2 && rule("tritan", "ds").every(isGrey) && ["ss", "lp", "sh", "rp", "bfr"].every(k => !rule("tritan", k).length), rule("tritan", "ds"));
  check("red-weak: no badge colour is swapped (stripes only)", ["ss", "lp", "sh", "ds", "rp", "bfr"].every(k => !rule("protan", k).length));
  check("each type marks the second of a hue with a dashed edge", ["protan", "deutan", "tritan"].every(t => new RegExp(`html\\[data-cv=${t}\\] [^{]*\\{border-style:dashed\\}`).test(css)));
  const h = await open({ now: "2026-12-21T09:00:00", hash: "#me/access", token: true });
  const std = await h.ev("RARITY.slice()");
  const t0 = await h.page.evaluate(() => document.querySelector("#ms-access").innerText.replace(/\s+/g, " "));
  check("Accessibility lists every type", ["Red-weak", "Green-weak", "Blue-yellow", "All-round safe", "Greyscale"].every(l => new RegExp(l, "i").test(t0)), t0.slice(0, 200));
  for (const t of ["protan", "deutan", "tritan"]) {
    await h.page.evaluate(t => document.querySelector(`[data-set=cv] [data-v=${t}]`).click(), t); await h.page.waitForTimeout(300);
    const r = await h.ev("({ cv: document.documentElement.dataset.cv, set: settings.cv, col: RARITY.map((_, i) => rarityCol(i)), pat: RARITY.map((_, i) => rarityPat(i)), tier: TIERS.map(x => x[2]), stripes: document.querySelectorAll('.cvprev .cvrk i.rp').length })");
    const rg = t !== "tritan";
    check(`${t}: one tap applies it`, r.cv === t && r.set === t, r.cv);
    check(`${t}: rank colours stay the app's own${rg ? ", Mythic red becomes charcoal" : ""}`, r.col.every((c, i) => rg && i === 5 ? isGrey(c) : c === std[i]), r.col);
    check(`${t}: 3 ranks carry stripes, shown in the preview row`, r.pat.filter(Boolean).length === 3 && r.stripes === 3, [r.pat, r.stripes]);
  }
  await h.page.evaluate(() => document.querySelector(`[data-set=cv] [data-v=""]`).click()); await h.page.waitForTimeout(300);
  check("Standard: no stripes, brand colours back", await h.ev("!document.documentElement.dataset.cv && RARITY.every((c, i) => rarityCol(i) === c && !rarityPat(i))"));
  check("no page errors", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})();
