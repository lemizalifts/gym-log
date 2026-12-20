/* Nightly accessibility and small-screen sweep (job 4). Not a pass/fail test: it lists what a person (or the nightly
   Claude triage) should look at. Two profiles (owner, friend 3 weeks in) x 4 screens (320, 360 and 390 px phones,
   1366 px PC) x every main route. Per screen: axe-core problems rated serious or critical, tap targets under 24 px
   (fails WCAG 2.2 AA 2.5.8) and under 44 px (the app's own aim), sideways scroll, text under 12 px.
   Run: node tools/test/a11y-sweep.js   Output: /tmp/fr/a11y.json, pictures /tmp/fr/a11y/*.jpg   Needs axe-core. */
const { open } = require("./lib.js"), { PROFILES, ROUTES } = require("./friends.js"), fs = require("fs");
let axe = null; try { axe = fs.readFileSync(require.resolve("axe-core/axe.min.js", { paths: [process.cwd(), __dirname] }), "utf8"); } catch (_) { console.log("note: axe-core is not installed, axe checks skipped"); }
const SIZES = { "phone-320": [320, 568], "phone-360": [360, 800], "phone-390": [390, 844], "pc-1366": [1366, 768] };
const WHO = PROFILES.filter(p => ["owner", "friend-3wk"].includes(p.name));
(async () => {
  const out = [], dir = "/tmp/fr/a11y"; fs.mkdirSync(dir, { recursive: true });
  for (const P of WHO) for (const [size, vp] of Object.entries(SIZES)) {
    const h = await open(Object.assign({}, P.opt, { vp, hash: "#today", touch: size.startsWith("phone") }));
    if (axe) await h.page.evaluate(s => (0, eval)(s), axe);
    for (const r of ROUTES) {
      await h.page.evaluate(r => location.hash = "#" + r, r); await h.page.waitForTimeout(450);
      const a = await h.page.evaluate(() => {
        const vis = e => { const b = e.getBoundingClientRect(), s = getComputedStyle(e); return b.width > 0 && b.height > 0 && s.visibility !== "hidden" && b.bottom > 0 && b.top < innerHeight * 3; };
        const name = e => ((e.getAttribute("aria-label") || e.textContent || e.value || e.className || e.tagName) + "").trim().replace(/\s+/g, " ").slice(0, 40);
        const taps = [...document.querySelectorAll("button,a[href],[role=button],input,select,summary,[data-act]")].filter(e => vis(e) && !e.closest(".sheet:not(.on),[hidden]"))
          .map(e => { const b = e.getBoundingClientRect(); return { n: name(e), w: Math.round(b.width), h: Math.round(b.height) }; });
        const tiny = [...document.querySelectorAll("body *")].filter(e => e.children.length === 0 && (e.textContent || "").trim().length > 1 && vis(e) && parseFloat(getComputedStyle(e).fontSize) < 12).map(name);
        return { sideways: document.scrollingElement.scrollWidth > innerWidth + 1, under24: taps.filter(t => t.w < 24 || t.h < 24), under44: taps.filter(t => t.w < 44 || t.h < 44).length, taps: taps.length, tinyText: [...new Set(tiny)].slice(0, 10) };
      });
      if (axe) a.axe = await h.page.evaluate(() => axe.run(document, { resultTypes: ["violations"] }).then(x => x.violations.filter(v => /serious|critical/.test(v.impact)).map(v => ({ id: v.id, impact: v.impact, n: v.nodes.length, el: v.nodes[0] && v.nodes[0].target.join(" ") }))));
      a.under24 = a.under24.slice(0, 12);
      const shot = `${dir}/${P.name}-${size}-${r.replace(/\//g, "-")}.jpg`;
      if (a.sideways || a.under24.length || (a.axe || []).length) await h.page.screenshot({ path: shot, type: "jpeg", quality: 70 }).catch(() => {}); else a.shot = null;
      out.push(Object.assign({ who: P.name, size, route: r, shot: a.shot === null ? null : shot }, a));
    }
    out.push(...h.errs.slice(0, 5).map(e => ({ who: P.name, size, pageError: e })));
    await h.browser.close();
  }
  fs.writeFileSync("/tmp/fr/a11y.json", JSON.stringify(out, null, 1));
  const flagged = out.filter(o => o.sideways || (o.under24 || []).length || (o.axe || []).length || o.pageError);
  console.log(`${out.length} screens, ${flagged.length} flagged. saved /tmp/fr/a11y.json`);
})();
