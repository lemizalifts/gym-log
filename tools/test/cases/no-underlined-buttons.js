/* Kyle 24 Dec 15:52: "I don't want buttons to look like underlined text anywhere." A button, a fold title, a picker and a link to
   another part of the app never have underlined text. A link to a web page inside a sentence can. */
const fs = require("fs"), path = require("path"), { open, check } = require("../lib.js"), { PROFILES, ROUTES } = require("../friends.js");
const ROOT = path.join(__dirname, "../../..");
(async () => {
  // the stylesheets and the styles inside the scripts, so that sheets and boxes that this test does not open are covered too
  const OK = [".msec .f .u a", ".nutlabel", ".dks,html[data-skin=arcade] .dks", ".rc-ax p b.on"];   // web links, two headings, the chosen side of a scale
  const bad = fs.readdirSync(ROOT).filter(f => /\.(css|js)$/.test(f)).flatMap(f => [...fs.readFileSync(path.join(ROOT, f), "utf8").matchAll(/([^{}\n]*)\{[^{}]*text-decoration(?:-line)?:\s*underline/g)].map(m => m[1].trim()).filter(s => !OK.includes(s)).map(s => f + ": " + s));
  check("no style underlines a button (a new underline for a real web link goes in the list OK)", !bad.length, bad);
  const P = PROFILES.find(p => p.name === "owner");
  await Promise.all([["phone", [390, 844]], ["PC", [1366, 768]]].map(async ([name, vp]) => {
    const h = await open({ ...P.opt, vp, hash: "#today", touch: name === "phone" }), out = []; let tags = 0;
    for (const r of ROUTES) {
      await h.page.evaluate(r => location.hash = "#" + r, r); await h.page.waitForTimeout(450);
      const o = await h.page.evaluate(() => { document.querySelectorAll("#view details").forEach(d => d.open = true);
        const vis = e => e.checkVisibility({ visibilityProperty: true }) && e.getBoundingClientRect().width > 0;
        const b = [...document.querySelectorAll('button,summary,select,[role=button],a[href^="#"],.btn,.linkbtn')].filter(vis);
        return { bad: b.filter(e => [e, ...e.querySelectorAll("*")].some(z => vis(z) && getComputedStyle(z).textDecorationLine.includes("underline"))).map(e => e.textContent.trim().slice(0, 40)), out: b.filter(e => e.matches(".linkbtn") && e.scrollWidth > e.clientWidth + 1).map(e => e.textContent.trim().slice(0, 40)), tags: b.filter(e => e.matches(".linkbtn")).length, wide: document.scrollingElement.scrollWidth > innerWidth + 1 }; });
      tags += o.tags; if (o.bad.length || o.out.length || o.wide) out.push({ r, ...o });
    }
    check(`${name}: no button on ${ROUTES.length} pages is underlined, cut or too wide`, !out.length && tags > 4, { out, tags });
    check(`${name}: no page errors`, !h.errs.length, h.errs); await h.browser.close();
  }));
})();
