const { open, rested, until, check } = require("../lib.js"), O = { now: "2026-12-21T09:00:00", hash: "#train", token: true, sheet: true };
const drain = h => until(h, "!saving.size && !queue.length", 9000);
// A lift with plate boxes (T-bar row): "Did you mean 45 kg?", then "Use 45 kg", changed the total but left 450 in the plate box and in the sheet.
const set = (h, r, k, hs) => h.page.evaluate(([r, k, hs]) => { const f = (e, t) => e.dispatchEvent(new Event(t, { bubbles: true })), c = document.querySelector(`.card[data-r="${r}"]`);
  [...c.querySelectorAll("[data-a=horn]")].forEach((e, i) => { e.value = hs[i]; f(e, "input"); f(e, "change"); }); const s = c.querySelector(`.set[data-k="${k}"]`), e = s.querySelector("[data-a=reps]"); e.value = "8"; f(e, "input"); s.querySelector('.rir button[data-v="2"]').click(); s.querySelector("[data-a=save]").click(); }, [r, k, hs]);
const run = async (lb, first, wrong, want) => {
  const h = await open(O); await rested(h); const r = await h.ev(`(() => { const x = dayRows(week, day)[0], L = D.lib.find(v => v && v[0] === x.plain); while (L.length < 21) L.push(""); L[20] = "TA"; ${lb ? 'saveMach(mk(x), { 9: "lb" });' : ""} curEx = 0; render(); return x.r; })()`), n = lb ? "pounds: " : "kg: ";
  await set(h, r, 0, first); await until(h, `rows.find(x => x.r === ${r}).s[0].reps`, 6000); await drain(h); await set(h, r, 1, wrong); await h.page.waitForSelector("[data-a=oddfix]", { timeout: 6000 });
  await h.page.evaluate(() => document.querySelector("[data-a=oddfix]").click()); await until(h, `rows.find(x => x.r === ${r}).s[1].reps`, 6000); await drain(h);
  const v = h.sheet.read(`Log!A${r}:AI${r}`)[0]; check(n + "load and plates of the set are both the corrected ones", v[30] === want[0] && h.sheet.read(`Log!AJ${r}`).join() === want[1], [v[29], v[30], v[34], h.sheet.read(`Log!AJ${r}`)]);
  const b = await h.page.evaluate(r => [...document.querySelectorAll(`.card[data-r="${r}"] [data-a=horn]`)].map(e => +e.value).join("/"), r); check(n + "the plate boxes show them", b === want[1], b);
  if (!lb) { const q = b => h.ev(`(x => { x.s.forEach(z => { z.reps = ""; z.load = ""; }); x.last = ""; const o = exApi.odd; exApi.odd = () => ({ msg: "Are you sure? Did you mean 45 kg?", fix: "45", fixL: "45 kg" }); const a = oddAsk(x, 0, "100", "8", ${JSON.stringify(b)}); exApi.odd = o; return a; })(rows.find(x => x.r === ${r}))`), big = await h.ev(`oddAsk({ ...rows.find(x => x.r === ${r}), s: [{ reps: "8", load: "45" }, { reps: "" }] }, 1, "75", "8", [40, 35, 0])`), one = await q([100, 0, 0]), two = await q([50, 50, 0]);
    check("far from the usual load: a correction is offered with one plate box in use, not with two", one.fix === "45" && !two.fix && two.msg === "Are you sure?", [one, two]); check("a real heavier load on two boxes gets no wrong correction", !big?.fix && !/Did you mean/.test(big?.msg), big); }
  check(n + "no page errors", !h.errs.length, h.errs); await h.browser.close();
};
(async () => { await run(0, ["45", "", ""], ["450", "", ""], ["45", "45/0/0"]); await run(1, ["25", "", ""], ["250", "", ""], ["25", "25/0/0"]); process.exit(); })();
