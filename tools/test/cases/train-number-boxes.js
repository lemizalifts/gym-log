/* Kyle 24 Dec 16:08: "Input box too small, needs to be able to fit 3 minimum." An iPhone gives a field with no padding of its own
   half an em on each side. This test adds the same space, types into each number box on Train and measures the text. */
const { open, check } = require("../lib.js");
(async () => {
  await Promise.all([[390, ""], [390, "l"], [390, "xl"], [360, ""], [320, ""], [320, "l"]].map(async ([w, ts]) => {
    const h = await open({ hash: "#train", now: "2026-12-23T09:00:00", token: true, vp: [w, 844], settings: { ts }, ls: { "gl.holdDone": 1, "gl.trHoldHint": 1, "gl.holdHint": 1, "gl.gymAsk": "2026-12-23" } }), P = h.page;
    await P.waitForTimeout(700); await P.evaluate(() => { const s = document.createElement("style"); s.textContent = ":where(input){padding:0 .5em}"; document.head.prepend(s); });
    const room = (sel, text) => P.evaluate(([sel, text]) => { const e = [...document.querySelectorAll(".tli.on " + sel)].find(x => x.offsetWidth); if (!e) return null; e.focus(); e.value = text; const s = getComputedStyle(e), c = document.createElement("canvas").getContext("2d"); c.font = `${s.fontWeight} ${s.fontSize} ${s.fontFamily}`; return Math.round((e.offsetWidth - parseFloat(s.borderLeftWidth) * 2 - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight) - c.measureText(text).width) * 10) / 10; }, [sel, text]);
    const out = {}, show = async () => { await h.ev("(render(), 1)"); await P.waitForTimeout(250); };
    out.reps = await room("[data-a=reps]", "888"); out.load = await room("[data-a=load]", "102.5"); out.load4 = await room("[data-a=load]", "1000");
    const i = await h.ev("rows.indexOf(slides(dayRows(week, day))[0][0])");
    await h.ev(`(setTag(mk(rows[${i}]), "uni"), 1)`); await show();
    out.left = await room("[data-a=repsL]", "888"); out.right = await room("[data-a=repsR]", "888");
    const rir = await P.evaluate(() => [...document.querySelectorAll('.tli.on [data-k="0"] .rir button')].map(b => [b.offsetWidth, b.offsetHeight, b.scrollWidth > b.clientWidth + 1]));
    await h.ev(`(setTag(mk(rows[${i}]), "uni"), ls.set("gl.guest", { name: "Sam", day: isoDay(today0()), r: {} }), 1)`); await show();
    out.repsBesideGuest = await room("[data-a=reps]", "888"); out.guest = await room(".mo-gstc input", "888");
    check(`${w} px${ts ? " text " + ts : ""}: 3 digits, 102.5 and 1000 fit in the boxes with room for the cursor`, [out.reps, out.load, out.load4, out.left, out.right, out.repsBesideGuest, out.guest].every(v => v != null && v >= 2), out);
    check(`${w} px${ts ? " text " + ts : ""}: the RIR buttons stay 44 px high and their text is not cut`, rir.length >= 5 && rir.every(b => b[0] >= 20 && b[1] >= 44 && !b[2]), rir);
    check(`${w} px${ts ? " text " + ts : ""}: no page errors`, !h.errs.length, h.errs); await h.browser.close();
  }));
})();
