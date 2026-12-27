// Kyle 27 Dec: two modifier boxes took two of three columns and left the third empty. Each line of boxes fills the full width.
const { open, check } = require("../lib.js");
(async () => {
  const sets = ["[RP]", "[LP]", "[SH]", "[RP] [SH]", "[RP] [LP]", "[LP] [SH]", "[RP] [LP] [SH]", "[RP] [LP] [SH] [DS]", "[RP] [LP] [SH] [DS] [BFR]", "(SS-A) [RP] [LP] [SH] [DS] [BFR]"];
  await Promise.all([[320, ""], [320, "xl"], [390, ""], [390, "xl"], [1280, ""], [1920, "xl"]].map(async ([w, ts]) => {
    const h = await open({ hash: "#train", now: "2026-12-23T09:00:00", vp: [w, 844], settings: { ts } });
    await h.page.waitForTimeout(700);
    const bad = [], i = await h.ev("curEx = 0, rows.indexOf(slides(dayRows(week, day))[0][0])"), name = await h.ev(`rows[${i}].name`);
    for (const m of sets) {
      await h.ev(`(rows[${i}].name = ${JSON.stringify(name + " " + m)}, render(), 1)`);
      const r = await h.page.evaluate(i => {
        const f = [...document.querySelectorAll('.card[data-i="' + i + '"] .finall')].find(e => e.offsetWidth); if (!f) return null;
        const s = getComputedStyle(f), R = f.getBoundingClientRect(), L = R.left + parseFloat(s.paddingLeft), Rr = R.right - parseFloat(s.paddingRight);
        const rows = []; for (const b of f.querySelectorAll(".fdbox")) { const q = b.getBoundingClientRect(), u = b.querySelector("input").getBoundingClientRect(); let line = rows.find(x => Math.abs(x.top - q.top) < 2); if (!line) rows.push(line = { top: q.top, b: [] }); line.b.push({ l: q.left, r: q.right, w: q.width, y: u.top, h: u.height, cut: b.querySelector(".fl").scrollWidth > b.clientWidth + 1 }); }
        return { n: f.querySelectorAll(".fdbox").length, lines: rows.map(x => x.b.length), ok: rows.every(({ b }) => Math.abs(b[0].l - L) < 1.5 && Math.abs(b[b.length - 1].r - Rr) < 1.5 && b.every(x => Math.abs(x.w - b[0].w) < 1.5 && Math.abs(x.y - b[0].y) < 1 && x.h >= 44 && !x.cut)) };
      }, i);
      if (!r || !r.ok || r.n !== (m.match(/RP|LP|SH/g) || []).length) bad.push([m, r]);
    }
    check(`${w} px${ts ? " text " + ts : ""}: every line of modifier boxes is full width, equal and level`, !bad.length, bad);
    check(`${w} px${ts ? " text " + ts : ""}: no page errors`, !h.errs.length, h.errs); await h.browser.close();
  }));
})();
