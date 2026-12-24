/* Kyle 24 Dec 19:06, the Leave by card: "Bad UI". A long gym name pushed one box out of line, and an iPhone draws an empty time box
   with nothing in it. Both boxes have the same size with any gym name, and an empty box says "Set time". */
const { open, check } = require("../lib.js");
(async () => {
  await Promise.all([[390, "", "MM, Penrhyndeudraeth"], [320, "", "Gym"], [390, "l", "Penrhyndeudraeth Leisure and Community Gy"], [320, "xl", "Penrhyndeudraeth Leisure and Community Gy"], [1366, "", "MM, Penrhyndeudraeth"]].map(async ([w, ts, name]) => {
    const h = await open({ hash: "#train", now: "2026-12-24T18:09:00", token: true, vp: [w, 844], settings: { ts, gyms: [{ id: "g2", name, swaps: {}, has: {} }], gymMain: "g2" }, ls: { "gl.holdDone": 1, "gl.trHoldHint": 1, "gl.holdHint": 1, "gl.gymAsk": "2026-12-24" } }), P = h.page, tag = `${w} px${ts ? " text " + ts : ""}`;
    await P.waitForTimeout(600); await h.ev("(openTools(), 1)"); await P.waitForTimeout(400);
    const look = () => P.evaluate(() => {
      const c = document.getElementById("leaveBy").closest(".card"), R = c.getBoundingClientRect(), b = ["leaveBy", "gymClose"].map(i => document.getElementById(i)), r = b.map(e => e.getBoundingClientRect());
      return { same: Math.abs(r[0].width - r[1].width) < 1 && r[0].height === r[1].height && (Math.abs(r[0].top - r[1].top) < 1 || Math.abs(r[0].left - r[1].left) < 1), tall: r.every(x => x.height >= 44), inside: r.every(x => x.left > R.left && x.right < R.right), w: Math.round(r[0].width),
        words: b.map(e => getComputedStyle(e.parentElement, "::after").content), clear: b.map(e => getComputedStyle(e).color === "rgba(0, 0, 0, 0)"), one: [...c.querySelectorAll(".lbrow label>span:first-child")].every(e => e.getClientRects().length && e.offsetHeight < 30), text: c.innerText };
    });
    const a = await look();
    check(`${tag}: both boxes have the same size and line up, each label is one line`, a.same && a.tall && a.inside && a.one && a.w >= 140, a);
    check(`${tag}: an empty box says Set time, and the gym is named`, a.words.join() === '"Set time","Set time"' && a.clear.every(Boolean) && a.text.includes(name), a);
    await P.fill("#gymClose", "21:00"); await P.evaluate(() => document.activeElement.blur()); let b = await look();
    check(`${tag}: a time takes the place of the words and is saved for this gym`, b.words[1] === "none" && !b.clear[1] && b.words[0] === '"Set time"' && await h.ev('settings.gymClose.g2 === "21:00"'), b);
    await P.fill("#gymClose", ""); await P.evaluate(() => document.activeElement.blur()); b = await look();
    check(`${tag}: a cleared box says Set time again and saves no time`, b.words[1] === '"Set time"' && await h.ev("!settings.gymClose.g2"), b);
    check(`${tag}: no page errors`, !h.errs.length, h.errs); await h.browser.close();
  }));
})();
