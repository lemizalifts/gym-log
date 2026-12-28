/* Kyle 27 Dec: a new best plays no pixel animation, and its "New best" tag stands beside the Save button of that set: left of it. On a finished set on a phone it stands on the tick (Kyle 28 Dec, FS43). It covers no number, no reps box, no other button and no part of the next set. */
const { open, check } = require("../lib.js");
(async () => {
  for (const [w, hh, ts, k] of [[390, 844, "", 0], [390, 844, "", 1], [320, 568, "", 0], [390, 844, "xl", 0], [1440, 900, "", 0]]) {
    const h = await open({ hash: "#train", now: "2026-12-23T09:00:00", vp: [w, hh], settings: { ts } }), P = h.page, at = `${w} px${ts ? " text " + ts : ""}, set ${k + 1}`; await P.waitForTimeout(700);
    const i = await h.ev("curEx = 0, rows.indexOf(slides(dayRows(week, day))[0][0])"), S = `.card[data-i="${i}"] .set[data-k="${k}"]`;
    if (k) await h.ev(`(x => { x.s[0] = { reps: "8", rir: "2", load: "40", split: "", part: "", side: "", v: "" }; x.load = "40"; render(); return 1; })(rows[${i}])`);
    await h.ev("isPR = (n => () => n++ > 0)(0), 1");   // no best before the save, a best after it
    await P.locator(`.card[data-i="${i}"] [data-a=load]`).first().fill("60"); await P.locator(S + " [data-a=reps]").fill("10"); await P.locator(S + ' .rir [data-v="2"]').click();
    await P.locator(S + " .save").evaluate(e => e.scrollIntoView({ block: "center" }));
    await P.locator(S + " .save").click(); await P.waitForTimeout(w < 1000 ? 1500 : 700);
    const o = await P.evaluate(([S, k]) => { const e = document.querySelector(".pbstick"), r = e.getBoundingClientRect(), b = document.querySelector(S + " .save"), s = b.getBoundingClientRect(), n = b.closest(".card").querySelector(`.set[data-k="${k + 1}"]`);
      const hit = q => { const a = q.getBoundingClientRect(); return a.width && a.left < r.right && a.right > r.left && a.top < r.bottom - 1 && a.bottom > r.top; };
      return { left: r.left, on: !!b.closest(".set").querySelector(".fsl>u")?.offsetWidth, gap: s.left - r.right, mid: Math.abs((r.left + r.right - s.left - s.right) / 2), right: innerWidth - r.right, off: Math.abs((r.top + r.bottom - s.top - s.bottom) / 2), over: [n, ...document.querySelectorAll(".set .save, .set .fsl>*, .set [data-a=reps]")].filter(q => hit(q) && !(q === b && b.closest(".set").querySelector(".fsl>u")?.offsetWidth)).map(q => q.className || q.dataset.a || q.tagName), taps: getComputedStyle(e).pointerEvents, pixel: document.querySelectorAll("canvas.pfxfly").length }; }, [S, k]);
    check(`${at}: the tag stands directly beside Save, or on the tick of a finished set`, o.on === (w < 1000) && o.left >= 0 && o.right >= -1 && (o.on ? o.mid <= 3 : o.gap >= 0 && o.gap <= 20) && o.off <= 6, o);
    check(`${at}: it covers no number, no reps box, no other Save and no next set, and takes no tap`, !o.over.length && o.taps === "none", o);
    check(`${at}: no pixel animation`, o.pixel === 0, o);
    await P.waitForTimeout(2600); check(`${at}: the tag goes away`, await P.locator(".pbstick").count() === 0);
    check(`${at}: no page errors`, !h.errs.length, h.errs); await h.browser.close();
  }
})();
