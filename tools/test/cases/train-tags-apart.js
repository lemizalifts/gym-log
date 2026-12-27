/* Kyle 27 Dec: on the Train card the Execution tag touched the buttons above it, and the ring round a picked machine covered "Pin-loaded". */
const { open, check } = require("../lib.js");
(async () => {
  for (const [w, ts] of [[320, ""], [390, ""], [402, ""], [390, "xl"], [1440, ""]]) {
    const h = await open({ hash: "#train", now: "2026-12-23T09:00:00", vp: [w, 844], settings: { ts } }), P = h.page, at = `${w} px${ts ? " text " + ts : ""}`; await P.waitForTimeout(700);
    const i = await h.ev("curEx = 0, rows.indexOf(slides(dayRows(week, day))[0][0])"), C = `.card[data-i="${i}"]`;
    await h.ev(`(x => { x.name = x.plain = x.orig = "Seated Leg Curl"; x.added = true; x.ex = "Tempo, one arm"; x.vr = "MM Seated Leg Curl"; render(); return 1; })(rows[${i}])`); await P.waitForTimeout(300);
    await P.locator(C + " [data-a=variant]").focus();
    const o = await P.evaluate(C => { const c = document.querySelector(C), r = e => e.getBoundingClientRect(), z = r(c).width / c.offsetWidth, all = [...c.querySelectorAll(".pr :is(.cpill,.tag)")].filter(e => e.offsetWidth).map(r);
      const gaps = all.flatMap(a => all.filter(b => b.top >= a.bottom - 1).map(b => (b.top - a.bottom) / z)), hist = r(c.querySelector(".cp-hist")), add = r(c.querySelector(".tag.g"));
      const sel = c.querySelector("[data-a=variant]"), L = sel.parentNode, s = getComputedStyle(sel), b = getComputedStyle(L, "::before"), on = v => v.outlineStyle !== "none" ? parseFloat(v.outlineWidth) + parseFloat(v.outlineOffset) : null;
      const ring = on(s) != null ? r(sel).top - on(s) * z : on(b) != null ? r(L).top + (parseFloat(b.top) - on(b)) * z : null;
      return { gap: Math.min(...gaps), same: Math.abs(hist.height - add.height) / z, ring, line: r(c.querySelector(".eqbox>summary span")).bottom }; }, C);
    check(`${at}: 6 px or more between the lines of buttons and tags`, o.gap >= 6, o);
    if (w < 1000) check(`${at}: Added is as high as the buttons`, o.same < .6, o);
    if (w < 1000) check(`${at}: a picked machine has a ring, and it does not cover the equipment line`, o.ring != null && o.ring >= o.line - .5, o);
    if (w < 1000) { await P.locator(C + " .eqbox>summary").click(); await P.waitForTimeout(250);
      const gap = await P.evaluate(C => { const c = document.querySelector(C), r = e => e.getBoundingClientRect(), L = c.querySelector(".eqbox[open]+.vsel"); return (r(c.querySelector(".load .step")).top - r(L).bottom) / (r(c).width / c.offsetWidth) + parseFloat(getComputedStyle(L, "::before").bottom); }, C);
      check(`${at}: with the equipment box open, the machine tag and its ring stay off the weight row`, gap >= 5, gap); }
    check(`${at}: no page errors`, !h.errs.length, h.errs); await h.browser.close();
  }
})();
