/* Text on a coloured fill (avatar, history pill, day picker, done banner) uses the fill's own ink token: --onred on
   --red/--orange, --oncyan on --cyan, --ongrn on --grn, --onpink on --pink. Each must reach 4.5:1 in every skin, light and dark, and on
   each Train type colour. Before 1.276 these rules hard-coded near-black ink, which fell to 2.1:1 on dark skin reds. */
const { open, check } = require("../lib.js"), fs = require("fs"), path = require("path");
// 1. every rule that fills with --red, --orange, --cyan, --grn or --pink and sets a text colour uses the fill's ink token
const ON = { red: "onred", orange: "onred", cyan: "oncyan", grn: "ongrn", pink: "onpink" }, bad = [];
for (const f of ["app.css", "desktop.css"]) {
  const css = fs.readFileSync(path.join(__dirname, "../../..", f), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
  for (const [, sel, d] of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const bg = d.match(/background(?:-color)?:\s*var\(--(red|orange|cyan|grn|pink)\b/), c = d.match(/(?:^|;)\s*color:\s*([^;]+)/);
    if (bg && c && !/data-skin|data-cv/.test(sel) && !c[1].includes(`var(--${ON[bg[1]]})`)) bad.push(`${f}: ${sel.trim().slice(0, 60)} -> ${c[1]}`);
  }
}
check("text on a token fill uses the fill's ink token (--onred, --oncyan, --ongrn, --onpink)", !bad.length, bad);
const SKINS = ["nut", "sugar", "raven", "amp", "rodeo", "daisy", "flannel", "varsity", "arcade"];
const PAIRS = [["--red", "--onred"], ["--orange", "--onred"], ["--cyan", "--oncyan"], ["--grn", "--ongrn"], ["--pink", "--onpink"]];
const probe = pairs => pairs.map(([bg, fg]) => {
  const e = document.createElement("i"); e.style.cssText = `background:var(${bg});color:var(${fg})`; document.body.append(e);
  const s = getComputedStyle(e), p = c => c.match(/[\d.]+/g).slice(0, 3).map(Number), L = c => { const f = v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4, [r, g, b] = p(c).map(f); return .2126 * r + .7152 * g + .0722 * b; };
  const a = L(s.color), b = L(s.backgroundColor), r = (Math.max(a, b) + .05) / (Math.min(a, b) + .05); e.remove();
  return [bg, fg, s.backgroundColor, s.color, +r.toFixed(2)];
});
(async () => {
  for (const theme of ["light", "dark"]) {
    for (const skin of SKINS) {
      const h = await open({ hash: "#today", settings: { theme, skin } });
      const low = (await h.page.evaluate(probe, PAIRS)).filter(x => x[4] < 4.5);
      check(`${skin} ${theme}: ink on red, orange, cyan and green fills reaches 4.5:1`, !low.length, low);
      await h.browser.close();
    }
    for (const cv of ["protan", "deutan", "safe"]) {
      const h = await open({ hash: "#today", settings: { theme, cvMode: cv } });
      await h.page.evaluate(cv => document.documentElement.dataset.cv = cv, cv);
      const low = (await h.page.evaluate(probe, PAIRS)).filter(x => x[4] < 4.5);
      check(`colour-vision ${cv} ${theme}: ink on the swapped green reaches 4.5:1`, !low.length, low); await h.browser.close();
    }
    const h = await open({ hash: "#train", settings: { theme } });
    for (const mode of ["lift", "str", "cardio", "body", "iron", "grind"]) {
      await h.ev(`settings.trMode = "${mode}"; render(); 1`); await h.page.waitForTimeout(200);
      const low = (await h.page.evaluate(probe, [["--orange", "--onred"]])).filter(x => x[4] < 4.5);
      check(`Train type ${mode} ${theme}: ink on the type colour reaches 4.5:1`, !low.length, low);
    }
    await h.page.evaluate(() => location.hash = "#today"); await h.page.waitForTimeout(300);
    const back = await h.page.evaluate(() => document.documentElement.style.getPropertyValue("--onred"));
    check(`${theme}: leaving Train puts the default ink back`, back === "", back);
    check(`${theme}: no page errors`, !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
  }
})().catch(e => { console.error(e); process.exit(1); });
