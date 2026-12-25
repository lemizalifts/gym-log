/* Kyle 24 Dec 18:55: "There is a gap for small title exercises." The set box is taller than a one-line name.
   The space between the name and the line under it must be the same for a short and a long name, before and after the last set. */
const { open, check } = require("../lib.js");
(async () => {
  await Promise.all([[390, ""], [390, "l"], [320, ""], [320, "xl"]].map(async ([w, ts]) => {
    const h = await open({ hash: "#train", now: "2026-12-24T18:09:00", token: true, vp: [w, 844], settings: { ts, gyms: [{ id: "g1", name: "Home gym", swaps: {}, has: {} }, { id: "g2", name: "MM, Penrhyndeudraeth", swaps: {}, has: {} }], gymMain: "g1", gymAt: { id: "g2", until: "2027-01-03", day: "2026-12-24" } }, ls: { "gl.holdDone": 1, "gl.trHoldHint": 1, "gl.holdHint": 1, "gl.gymAsk": "2026-12-24" } }), P = h.page, tag = `${w} px${ts ? " text " + ts : ""}`;
    await P.waitForTimeout(700);
    const gap = name => P.evaluate(name => {
      const C = document.querySelector(".tli.on .tc"), b = C.querySelector(".h2btn"), T = C.querySelector(".tick"); b.textContent = name;
      const box = e => { const g = document.createRange(); g.selectNodeContents(e); return g.getBoundingClientRect(); }, n = C.querySelector(".ch").nextElementSibling, t = T.getBoundingClientRect(), l = box(n);
      return { gap: Math.round(l.top - box(b).bottom), hit: l.right > t.left && l.top < t.bottom - 1, strip: Math.round(C.getBoundingClientRect().top - document.querySelector("#gymslot .hg").getBoundingClientRect().bottom - document.querySelector("#gymslot .gln").getBoundingClientRect().height), above: Math.round(t.top - C.getBoundingClientRect().top) };
    }, name);
    for (const done of [false, true]) {
      if (done) { await h.ev(`(() => { slides(dayRows(week, day))[0][0].s.forEach(z => Object.assign(z, { reps: "8", rir: "1", load: "60" })); render(); goEx(0, false); return 1; })()`); await P.waitForTimeout(400); }
      const one = await gap("Squat"), two = await gap("Converging chest press machine");
      check(`${tag}${done ? ", all sets saved" : ""}: a short and a long name have the same space under them`, Math.abs(one.gap - two.gap) <= 1 && !one.hit && !two.hit && one.above >= 8, [one, two]);
      check(`${tag}${done ? ", all sets saved" : ""}: no empty strip between the line under the gym band and the lift`, one.strip === 0, one.strip);
    }
    check(`${tag}: no page errors`, !h.errs.length, h.errs); await h.browser.close();
  }));
})();
