// Compact pages (Kyle 25 Dec): compact.css works on the five main pages only, and the open day on Plan is one card with one shadow.
const { open } = require("../lib.js");
(async () => {
  let bad = 0; const ok = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) bad++; };
  for (const vp of [[390, 844], [1440, 900]]) {
    const h = await open({ hash: "#today", token: true, sheet: true, vp }), pc = vp[0] > 1000, n = pc ? "PC " : "phone ";
    const go = async r => { await h.page.evaluate(x => { location.hash = "#" + x; }, r); await h.page.waitForTimeout(500); return h.page.evaluate(() => document.documentElement.classList.contains("cp")); };
    for (const r of ["today", "train", "progress", "progress/overview", "plan", "plan/week", "me"]) ok(await go(r), n + r + " is compact");
    for (const r of ["progress/strength", "progress/body", "plan/program", "plan/build"]) ok(!await go(r), n + r + " keeps its sizes");
    if (!pc) {
      ok(!await go("me/gyms"), n + "a page inside Me keeps its sizes");
      await go("plan/week"); await h.page.waitForTimeout(1200);   // the cards slide in first
      const d = await h.page.evaluate(() => { const l = document.querySelector(".wko"), t = l && l.previousElementSibling, b = t && t.querySelector(".wkb"); if (!b) return null;
        const a = b.getBoundingClientRect(), c = l.getBoundingClientRect(), s = e => getComputedStyle(e).boxShadow; return { same: s(b) === s(l) && s(l) !== "none", gap: c.top - a.bottom, left: a.left - c.left, right: a.right - c.right, glow: getComputedStyle(t, "::before").content }; });
      ok(d && d.same && d.glow === "none", "the head and the list of the open day have the same shadow, and no glow round the head only");
      ok(d && d.gap <= 0 && Math.abs(d.left) < 1 && Math.abs(d.right) < 1, "the head and the list of the open day join: " + JSON.stringify(d));
    }
    await h.ev("startPractice(); 1");   // practice has the same look on every page
    for (const r of ["today", "progress", "plan", "me"]) { await go(r); await h.page.waitForTimeout(700);
      const m = await h.page.evaluate(() => { const n = document.getElementById("pracnote"), v = document.getElementById("view"), a = n.getBoundingClientRect(), p = parseFloat(getComputedStyle(v).paddingLeft), w = v.getBoundingClientRect(); return { l: Math.round(a.left - w.left), r: Math.round(w.right - a.right), p, cut: [...n.querySelectorAll("button")].filter(b => b.scrollWidth > b.clientWidth).length, line: getComputedStyle(document.getElementById("top")).outlineStyle }; });
      ok(!m.cut && m.line === "none" && Math.abs(m.l - m.r) <= 2 && (pc || Math.abs(m.l - 16) <= 2), n + r + ": the practice notice has even sides and no dashed line " + JSON.stringify(m)); }
    await h.browser.close();
  }
  process.exit(bad ? 1 : 0);
})();
