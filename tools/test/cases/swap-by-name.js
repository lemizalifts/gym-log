/* Kyle 27 Dec: Swap stands beside the exercise name on the phone card, with no fold to open first. The PC card keeps it with the notes. */
const { open, check } = require("../lib.js");
(async () => {
  const h = await open({ hash: "#train", now: "2026-12-14T09:00:00", token: true, touch: true }), P = h.page; await P.waitForTimeout(700);
  const i = await h.ev("rows.indexOf(dayRows(week, day)[0])"), C = `.card[data-i="${i}"]`, S = C + " .ch select[data-a=swap]";
  await h.ev(`(goEx(0, false), 1)`); await P.waitForTimeout(400);
  check("one swap list, beside the name", await P.locator(`${C} [data-a=swap]`).count() === 1 && await P.locator(S).count() === 1);
  for (const w of [320, 390]) for (const long of [0, 1]) { await P.setViewportSize({ width: w, height: 844 });
    const o = await P.evaluate(([c, long]) => { const C = document.querySelector(c), n = C.querySelector(".h2btn"), was = n.textContent; if (long) n.textContent = "Single-arm cable lateral raise behind the back with a cuff"; C.scrollIntoView({ block: "center" });
      const r = e => e.getBoundingClientRect(), s = r(C.querySelector(".swp select")), g = r(C.querySelector(".swp")), k = r(C.querySelector(".tick")), h = r(n), x = g.left + g.width / 2, y = g.top + g.height / 2, hit = (x, y) => document.elementFromPoint(x, y);
      const out = { size: [s.width, s.height], row: h.right <= g.left + 1 && g.right <= k.left + 1 && k.right <= r(C).right, tap: [s.top + 1, y, s.bottom - 1].map(y => hit(x, y)?.dataset.a), name: hit(h.left + 20, h.top + h.height / 2)?.dataset.a, hist: (e => { const b = r(e); return hit(b.left + b.width / 2, b.top + b.height / 2) === e; })(C.querySelector(".cp-hist")), wide: document.documentElement.scrollWidth > innerWidth }; n.textContent = was; return out; }, [C, long]);
    check(`${w} px${long ? ", long name" : ""}: Swap has a 44 px tap area and takes no tap from the name or History`, o.size.every(v => v >= 44) && o.row && o.tap.every(a => a === "swap") && o.name === "hist" && o.hist && !o.wide, o); }
  await P.emulateMedia({ colorScheme: "dark" }); await P.waitForTimeout(200);
  const lum = await P.evaluate(s => { const c = document.createElement("canvas").getContext("2d"), l = v => { c.fillStyle = v; c.fillRect(0, 0, 1, 1); const [r, g, b] = c.getImageData(0, 0, 1, 1).data; return r + g + b; }, e = getComputedStyle(document.querySelector(s).parentNode); return [l(e.color), l(getComputedStyle(document.body).backgroundColor)]; }, S);
  check("dark mode: the word Swap is light on dark", lum[0] - lum[1] > 400, lum); await P.emulateMedia({ colorScheme: "light" });
  const tp = await P.evaluate(() => [...document.querySelectorAll(".tc .tpo b")].filter(b => b.offsetWidth).map(b => { b.scrollIntoView({ block: "center" }); const r = b.getBoundingClientRect(); return !!document.elementFromPoint(r.left + r.width / 2, r.top + 2)?.closest(".tpo"); })); check("Tempo keeps its taps", tp.every(Boolean), tp);
  const to = await P.evaluate(s => document.querySelector(s).options[1].value, S); await P.selectOption(S, { index: 1 }); await P.waitForTimeout(1200);
  check("a pick swaps the lift", await h.ev(`rows[${i}].plain`) === to, to);
  check("Back to the old lift is in the list", await P.evaluate(s => [...document.querySelector(s).options].some(o => o.value === "__undo"), S));
  await h.ev(`(rows[${i}].added = true, render(), 1)`); check("a lift added today has no swap", await P.locator(`${C} [data-a=swap]`).count() === 0);
  check("no page errors", !h.errs.length, h.errs); await h.browser.close();
  const d = await open({ hash: "#train", now: "2026-12-14T09:00:00", token: true, vp: [1440, 900] }); await d.page.waitForTimeout(700);
  check("PC: Swap stays with the notes", await d.page.evaluate(() => !document.querySelector(".swp") && !!document.querySelector(".card .notes [data-a=swap]").offsetWidth)); await d.browser.close();
})();
