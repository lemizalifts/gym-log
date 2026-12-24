/* Kyle 24 Dec 16:51: "Holiday gym banner is weird." The line began at the screen edge, away from the text of the lifts.
   This test holds the line and each gym question to the left edge of the lift title, with no cut text and 44 px taps. */
const { open, check } = require("../lib.js");
const SHORT = "MM, Penrhyndeudraeth", LONG = "Penrhyndeudraeth Leisure and Community Gy";
(async () => {
  await Promise.all([[390, "", SHORT], [320, "", SHORT], [390, "l", LONG], [320, "xl", LONG]].map(async ([w, ts, name]) => {
    const h = await open({ hash: "#train", now: "2026-12-24T16:09:00", token: true, vp: [w, 844], settings: { ts, gyms: [{ id: "g1", name: "Home gym", swaps: {}, has: {} }, { id: "g2", name, swaps: {}, has: {} }], gymMain: "g1", gymAt: { id: "g2", until: "2027-01-03", day: "2026-12-24" } }, ls: { "gl.holdDone": 1, "gl.trHoldHint": 1, "gl.holdHint": 1, "gl.gymAsk": "2026-12-24", "gl.cgpass": name === LONG ? { g2: "x" } : {} } }), P = h.page;
    await P.waitForTimeout(900); await P.evaluate(() => document.querySelectorAll(".sheet.on").forEach(e => { e.style.display = "none"; }));
    const look = () => P.evaluate(() => {
      const e = document.querySelector("#gymslot>:is(.gymat,.gymq)"); if (!e) return null;
      const left = n => { const r = document.createRange(); r.selectNodeContents(n); return Math.min(...[...r.getClientRects()].filter(x => x.width).map(x => x.left)); };
      const title = document.querySelector(".tli.on .card h2, .tli.on .card h3"), r = e.getBoundingClientRect();
      return { dx: Math.round(left(e) - left(title)), edge: [Math.round(r.left), Math.round(innerWidth - r.right)], over: document.documentElement.scrollWidth - innerWidth, h: Math.round(r.height), text: e.innerText.replace(/\s+/g, " "),
        cut: [...e.querySelectorAll("button,input,span")].filter(b => { const q = b.getBoundingClientRect(); return q.right > innerWidth || b.scrollWidth > b.clientWidth + 1 && b.matches("button") || b.matches(".btn") && (b.scrollHeight > b.clientHeight + 1 || q.height < 43); }).map(b => b.outerHTML.slice(0, 60)) };
    });
    const ok = r => r && Math.abs(r.dx) <= 2 && !r.edge[0] && !r.edge[1] && r.over <= 0 && !r.cut.length, tag = `${w} px${ts ? " text " + ts : ""}`;
    const line = await look();
    check(`${tag}: the gym line starts under the lift title's left edge, full width, nothing cut`, ok(line) && line.text.includes(name + " until 3 Jan") && !line.text.includes("·"), line);
    if (w === 390 && !ts) check(`${tag}: a normal gym name is one slim line`, line && line.h <= 48, line);
    for (const k of ["first", "back", "same", "new", "pick", "name", "trip"]) {
      await h.ev(`(gymQ = { k: "${k}", g: gyms()[1], pos: null }, trainHeader(), 1)`); await P.waitForTimeout(150);
      const q = await look(); check(`${tag}: the gym question "${k}" lines up and nothing is cut`, ok(q), q);
    }
    check(`${tag}: no page errors`, !h.errs.length, h.errs); await h.browser.close();
  }));
})();
