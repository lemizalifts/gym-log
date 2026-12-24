/* Kyle 24 Dec 16:32: the reps box covered the word "partial" under the number of the open set. The words
   stand on their own line in the row: nothing covers them, and the row gets at most 18 px taller. */
const { open, check } = require("../lib.js");
(async () => {
  const jobs = [[390, "", 0], [320, "", 0], [320, "", 1], [390, "l", 0], [390, "xl", 1], [1366, "", 0], [1366, "", 1]];
  await Promise.all(jobs.map(async ([w, ts, guest]) => {
    const h = await open({ hash: "#train", now: "2026-12-23T09:00:00", token: true, vp: [w, 844], settings: { ts }, ls: { "gl.holdDone": 1, "gl.trHoldHint": 1, "gl.holdHint": 1, "gl.gymAsk": "2026-12-23" } }), P = h.page; await P.waitForTimeout(700);
    const C = w > 700 ? ".card[data-i]" : ".tli.on", out = {};
    // set 1 is saved and open with a long variant name, set 2 is empty and gets 4 partials
    for (const uni of [0, 1]) {
      await h.ev(`(() => { const x = slides(dayRows(week, day))[0][0]; if (${guest}) ls.set("gl.guest", { name: "Sam", day: isoDay(today0()), r: {} }); if (${uni}) setTag(mk(x), "uni"); Object.assign(x.s[0], { reps: "8", rir: "1", load: "100", part: "4", v: "snatchgrip" }); x.load = "100"; trSetOpen = x.r + "|0"; render(); goEx(0, false); return 1; })()`); await P.waitForTimeout(300);
      for (let j = 0; j < (uni ? 5 : 4); j++) await P.evaluate(c => document.querySelector(c + ' [data-k="1"] [data-a=part]').click(), C);   // the fifth tap goes back to where it was
      out[uni ? "one side" : "both"] = await P.evaluate(c => { const row = k => document.querySelector(`${c} .set[data-k="${k}"]`), box = e => { const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect(); };
        const hit = k => [...row(k).querySelectorAll("small")].filter(e => e.offsetWidth).flatMap(t => { const a = box(t); return [...row(k).querySelectorAll("input,.rir button,.save")].filter(e => e.offsetWidth).filter(e => { const b = e.getBoundingClientRect(); return a.left < b.right && a.right > b.left && a.top < b.bottom - 1 && a.bottom > b.top + 1; }).map(e => t.textContent + " under " + (e.dataset.a || e.className)); });
        return { hit: [...hit(0), ...hit(1)], tall: row(1).offsetHeight - row(2).offsetHeight, num: row(1).querySelector(".vtag").textContent, both: row(0).querySelector(".vtag").textContent, label: row(1).querySelector(".n").getAttribute("aria-label")}; }, C);
    }
    const n = `${w} px${ts ? " text " + ts : ""}${guest ? " guest" : ""}`, o = Object.values(out);
    check(`${n}: no tag goes under a box or a button, and the row is at most 18 px taller`, o.every(z => !z.hit.length && z.tall <= 18 * (w > 700 || !ts ? 1 : 1.3)), out);
    check(`${n}: the row and its label say 4 partials, with the set type`, o.every(z => z.num === "+4 partials" && /4 partials/.test(z.label) && z.both === "+4 partials · Snatch grip"), out);
    check(`${n}: no page errors`, !h.errs.length, h.errs); await h.browser.close();
  }));
})();
