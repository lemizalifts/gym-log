/* Kyle 24 Dec: "None" for caffeine must not move the boxes (CF3), and a day with no weigh-in has a button (NW1). */
const { open, check, until, settle } = require("../lib.js");
const NOW = "2026-12-24T08:00:00", LS = { "gl.privacySeen": "2026-12-24", "gl.practiceAsked": 1 };
const show = h => h.ev(`document.querySelectorAll("details.sec").forEach(d => d.open = true); 1`);
const tap = async (h, a) => { await h.ev(`document.querySelector("#view [data-act=${a}]").click(); 1`); await show(h); await settle(h.page, "#view .f"); };
const gap = (h, a, b) => h.page.evaluate(([a, b]) => { const y = s => document.querySelector("#view " + s).getBoundingClientRect().top; return Math.round(y(b) - y(a)); }, [a, b]);
const has = (h, s) => h.page.evaluate(s => !!document.querySelector("#view " + s), s);
(async () => {
  // Kyle 24 Dec 19:04: "None · pre-workout: 228" broke over two lines. The words and the number stay on one line, level with the tag
  for (const [w, ts, hideF] of [[320, ""], [390, ""], [320, "xl"], [390, "xl"], [320, "", ["P"]], [1440, ""]]) {
    const h = await open({ hash: "#today", now: NOW, vp: [w, 844], ls: LS, settings: { ts, ...(hideF ? { hideF } : {}) }, mut: D => { D.targets.find(r => r[0] === "Caffeine dose")[1] = "228"; } }); await show(h); await settle(h.page, "#view .f");
    const m = await h.page.evaluate(() => { const q = s => document.querySelector("#view " + s), fx = q(".f[data-col=Q] .fx"), b = fx.querySelector("button").getBoundingClientRect(), s = [...fx.querySelectorAll("span")].pop(), t = s && s.getBoundingClientRect(), r = q(".f[data-col=R] input").getBoundingClientRect(), i = q(".f[data-col=Q] input").getBoundingClientRect(), c = fx.closest(".secbody").getBoundingClientRect();
      return { text: fx.textContent, one: !!s && s.getClientRects().length === 1, level: !!s && Math.abs((b.top + b.bottom) / 2 - (t.top + t.bottom) / 2) <= 3, inside: !!s && t.right <= c.right, free: !!s && (t.top >= r.bottom || t.right <= r.left || t.left >= r.right || t.bottom <= r.top), boxes: Math.abs(r.top - i.top) <= 1 }; });
    check(`${w} ${ts || "standard"} text${hideF ? ", Water hidden" : ""}: the pre-workout number is on one line beside None`, m.one && m.inside && m.free && !/·/.test(m.text) && (hideF || m.level && (w > 700 || m.boxes)), m); await h.browser.close(); }
  for (const w of [320, 390, 1280, 1440]) {
    const h = await open({ hash: "#today", now: NOW, vp: [w, 844], token: true, sheet: true, ls: LS }), P = ".f[data-col=P]", S = ".f[data-col=S]", I = ".f[data-col=I]", T = ".f[data-col=Z]";
    await show(h); await settle(h.page, "#view .f");
    const c0 = await gap(h, P, S), n0 = await h.ev(`secCount(tDay, "day")[0]`);
    await tap(h, "nocaf");
    check(w + ": None keeps the rows below in place", Math.abs(await gap(h, P, S) - c0) <= 4, [c0, await gap(h, P, S)]);
    check(w + ": one box says no caffeine, both answers count", !(await has(h, ".f[data-col=R]")) && await h.ev(`secCount(tDay, "day")[0]`) === n0 + 2);
    if (!(await has(h, "[data-act=cafback]"))) { check(w + ": Undo shows after None", false); await h.browser.close(); continue; }
    check(w + ": 0 mg reaches the sheet", await until(h, `(D.daily[tDay] || [])[16] === "0"`));
    await tap(h, "cafback");
    check(w + ": Undo gives both boxes back, empty", await has(h, ".f[data-col=R] input") && await h.ev(`dval(tDay, "Q")`) === "" && await gap(h, P, S) === c0);
    const wiped = () => /Daily!Q\d+","values":\[\[""\]\]/.test(h.writes.join()); for (let k = 0; k < 100 && !wiped(); k++) await h.page.waitForTimeout(100);
    check(w + ": Undo clears the sheet cell", wiped());

    const i0 = await gap(h, I, T), m0 = await h.ev(`secCount(tDay, "morning")[0]`), wr = h.writes.length;
    if (w < 700) check(w + ": the button lines up with the weight box", Math.abs(await gap(h, I + " input", ".nwt .btn")) <= 1);
    await tap(h, "noweigh");
    check(w + ": Can't weigh counts weight as done, nothing moves", await h.ev(`secCount(tDay, "morning")[0]`) === m0 + 1 && Math.abs(await gap(h, I, T) - i0) <= 4 && !(await has(h, I + " input")));
    await h.page.waitForTimeout(900); check(w + ": Can't weigh writes nothing to the sheet", h.writes.length === wr, h.writes.slice(wr));
    await tap(h, "noweigh");
    check(w + ": Undo gives the weight box back", await has(h, I + " input") && await h.ev(`secCount(tDay, "morning")[0]`) === m0);
    const put = v => h.ev(`(() => { const e = document.querySelector("#view input[data-col=I]"); e.value = "${v}"; e.dispatchEvent(new Event("change", { bubbles: true })); return 1; })()`), seen = () => h.page.evaluate(() => getComputedStyle(document.querySelector("#view .nwt .btn")).visibility);
    await put("82"); await h.page.waitForTimeout(900); const s1 = await seen(), g1 = await gap(h, I, T); await h.ev("render(); 1"); await show(h); await settle(h.page, "#view .f");
    check(w + ": the button hides once a weight is in, and nothing moves", s1 === "hidden" && await seen() === "hidden" && Math.abs(await gap(h, I, T) - g1) <= 4, [s1, g1, await gap(h, I, T)]);
    await put(""); await h.page.waitForTimeout(900); check(w + ": the button is back when the weight is cleared", await seen() === "visible");
    check(w + ": no sideways scroll", await h.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    check(w + ": no errors", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
  }
  // a weight that is there wins over the button, and the other units have it too
  for (const u of ["lb", "st"]) { const h = await open({ hash: "#today", now: NOW, vp: [320, 844], ls: LS, settings: { units: { w: u } } }); await show(h);
    await tap(h, "noweigh"); check(u + ": the box says not today", await h.page.evaluate(u => document.querySelector("#view .f[data-col=I] .u").textContent.startsWith(u), u) && await has(h, ".f[data-col=I] .fghost") && !(await has(h, ".f[data-col=I] input")));
    await h.ev(`pendDay = tDay; pending.I = "82"; render(); 1`); await show(h);
    check(u + ": a weigh-in shows as a number with no button", await has(h, ".f[data-col=I] input") && await has(h, ".nwt.has")); await h.browser.close(); }
  { const h = await open({ hash: "#today", now: NOW, vp: [390, 844], ls: LS, settings: { hideF: ["P"] } }); await show(h); await settle(h.page, "#view .f");
    const g = await gap(h, ".f[data-col=O]", ".f[data-col=Q]"), s = await gap(h, ".f[data-col=O]", ".f[data-col=S]"); await tap(h, "nocaf");
    check("Water hidden: the caffeine box stays in the right column", await gap(h, ".f[data-col=O]", ".f[data-col=Q]") === g && Math.abs(await gap(h, ".f[data-col=O]", ".f[data-col=S]") - s) <= 4 && await has(h, ".f[data-col=R].skipped"));
    await tap(h, "noweigh"); await h.ev(`D.daily[tDay][8] = "82"; render(); D.daily[tDay][8] = ""; render(); 1`); await show(h);
    check("a weight that came later ends Can't weigh", await has(h, ".f[data-col=I] input") && /Can't weigh/.test(await h.page.textContent("#view .nwt"))); await h.browser.close(); }
  // the boxes of each two-column row stay level when a hidden box puts caffeine out of its pair
  for (const [w, ts, hideF] of [[320, "", ["P"]], [390, "xl", ["P"]], [390, "", ["R"]], [390, "", ["Q"]], [390, "", ["P", "R"]]]) {
    const h = await open({ hash: "#today", now: NOW, vp: [w, 844], ls: LS, settings: { ts, hideF } }); await show(h); await settle(h.page, "#view .f");
    const off = await h.page.evaluate(() => { const f = [...document.querySelectorAll("#view .g2:has(>[data-col=Q],>[data-col=R]) > .f.tile")].map(e => ({ c: e.dataset.col, t: e.getBoundingClientRect(), i: e.querySelector("input,.seg") })).filter(x => x.i);
      return f.flatMap((a, k) => f.slice(k + 1).filter(b => Math.abs(a.t.top - b.t.top) <= 1 && Math.abs(a.i.getBoundingClientRect().top - b.i.getBoundingClientRect().top) > 24).map(b => a.c + b.c)); });
    check(`${w} ${ts || "standard"} text, ${hideF} hidden: the boxes in each row stay level`, !off.length, off); await h.browser.close(); }
  // "Not today" for a whole step: no label gets a third line
  const h = await open({ hash: "#today", now: NOW, vp: [320, 844], ls: LS }); await show(h); await settle(h.page, "#view .f");
  const hs = () => h.page.evaluate(() => [...document.querySelectorAll("#view details[data-sec=day] .f.tile label")].map(e => Math.round(e.getBoundingClientRect().height)).join());
  const a = await hs(); await h.ev(`document.querySelector("[data-act=skiprest][data-sec=day]").click(); 1`); await h.page.waitForTimeout(900); await show(h); await settle(h.page, "#view .f");
  check("skipped boxes keep their label height", (await hs()) === a, [a, await hs()]);
  await h.browser.close();
})();
