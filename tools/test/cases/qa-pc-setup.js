// QA of the PC setup (1.197.0): one weekday click picks that day; a typed age under 13 or over 90 blocks Continue and Enter
// and says why; selected options and side-card headings reach 4.5:1 contrast in light and dark.
const { open } = require("../lib.js");
const { PROFILES } = require("../friends.js");
const nf = PROFILES.find(p => p.name === "new-friend");
let fail = 0; const ok = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) fail++; };
const pcOpen = async (theme, scheme) => {
  const h = await open(Object.assign({}, nf.opt, { vp: [1440, 900], settings: Object.assign({}, nf.opt.settings, theme ? { theme } : {}) }));
  if (scheme) await h.page.emulateMedia({ colorScheme: scheme });
  await h.page.waitForSelector("#onboard.obpc .op-rail", { timeout: 8000 }).catch(() => {});
  const p = h.page; h.W = ms => p.waitForTimeout(ms || 450);
  h.go = async () => { await p.click("#onboard .op-page:not(.leaving) #obpGo"); await h.W(); };
  h.kick = () => p.evaluate(() => document.querySelector("#onboard .op-page:not(.leaving) .op-kick")?.textContent || "");
  h.dis = () => p.evaluate(() => document.querySelector("#onboard .op-page:not(.leaving) #obpGo").disabled);
  return h;
};
const lum = c => { const m = c.match(/[\d.]+/g).map(Number); const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(m[0]) + 0.7152 * f(m[1]) + 0.0722 * f(m[2]); };
const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
(async () => {
  // 1. page 5: one weekday click
  let h = await pcOpen(), p = h.page;
  await h.go(); await p.fill("#obpName", "Sam"); await p.click('[data-pk=gender][data-v=male]'); await h.go();
  await p.click("[data-pk=act][data-v=desk]"); await h.go();
  await p.keyboard.press("1"); await h.W(100); await h.go(); await h.go();
  ok(/Step 5/.test(await h.kick()), "page 5: your week");
  await p.click('[data-pk=exp][data-v="1to3"]'); await p.click('[data-pk=mins][data-v="60"]');
  await p.click('[data-day="0"]'); await h.W(150);
  ok((await h.ev("ob.wdays.join()")) === "0", "clicking Mon picks Mon (" + await h.ev("ob.wdays.join()") + ")");
  await p.click('[data-day="2"]'); await h.W(150);
  ok((await h.ev("ob.wdays.join()")) === "0,2" && await p.evaluate(() => document.querySelector('[data-nd="2"]').classList.contains("on")), "clicking Wed adds it, and the day count shows 2");
  ok(!(await h.dis()), "Continue works after picking days");
  ok(!h.errs.length, "no page errors " + h.errs.join(" | "));
  await h.browser.close();
  // 2. page 1: a typed age outside 13 to 90
  h = await pcOpen(); p = h.page;
  await h.go(); await p.fill("#obpName", "Sam"); await p.click('[data-pk=gender][data-v=male]'); await h.W(100);
  const msg = () => p.evaluate(() => { const m = document.getElementById("obpAgeMsg"); return m && !m.hidden ? m.textContent : ""; });
  const put = async (id, v) => { await p.focus(`[data-tn=${id}]`); await p.keyboard.press("Control+A"); await p.keyboard.type(v); await h.W(150); };
  // SG8 (20 Dec): a birth date, not an age. Born 2014 = 12; year 0; 31 February
  for (const [id, v, a, young] of [["by", "2014", "born 2014", true], ["by", "0", "year 0", false], ["bd", "31", "31 February", false]]) {
    if (id === "bd") { await put("by", "2001"); await put("bm", "2"); }
    await put(id, v);
    ok(await h.dis(), `${a}: Continue is off`);
    const m = await msg(); ok(young ? /You must be 13 or older to use the app\./.test(m) : /Enter a real date/.test(m), `${a}: the reason shows ("${m}")`);
    await p.keyboard.press("Enter"); await h.W();
    const k = await h.kick(); ok(/Step 1/.test(k), `age ${a}: Enter stays on page 1 (${k})`);
    if (!/Step 1/.test(k)) { await p.click("#onboard .op-page:not(.leaving) [data-pa=back]"); await h.W(); }
  }
  await put("bd", "1"); await put("bm", "1"); await put("by", "2001");
  ok(!(await h.dis()) && !(await msg()) && (await h.ev("ob.age")) === 25 && (await h.ev("ob.dob")) === "2001-01-01", "born 1 Jan 2001: Continue on, no reason shown, age 25 and the date kept");
  await p.keyboard.press("Enter"); await h.W(); ok(/Step 2/.test(await h.kick()), "age 25: Enter moves on");
  ok(!h.errs.length, "no page errors " + h.errs.join(" | "));
  await h.browser.close();
  // 3. contrast of the selected option and the side-card headings, in every theme
  for (const [theme, scheme] of [[null, "light"], [null, "dark"], ["light", "light"], ["dark", "light"], ["light", "dark"]]) {
    h = await pcOpen(theme, scheme); p = h.page;
    await h.go(); await p.click('[data-pk=gender][data-v=male]'); await h.W(300); await p.mouse.move(5, 5); await h.W(300);
    const els = await p.evaluate(() => { const bg = e => { while (e) { const c = getComputedStyle(e).backgroundColor; if (c && !/rgba\(0, 0, 0, 0\)|transparent/.test(c)) return c; e = e.parentElement; } return "rgb(255,255,255)"; };
      return [["selected Male", document.querySelector("[data-pk=gender][data-v=male] b")], ["At the end of these 10 pages", document.querySelector(".op-why.get b")], ["Why we ask", [...document.querySelectorAll(".op-why b")].pop()]]
        .map(([n, e]) => ({ n, fg: getComputedStyle(e).color, bg: bg(e) })); });
    for (const e of els) { const r = ratio(e.fg, e.bg); ok(r >= 4.5, `theme ${theme || "auto"}, system ${scheme}: ${e.n} ${e.fg} on ${e.bg} = ${r.toFixed(2)}:1`); }
    await h.browser.close();
  }
  process.exit(fail ? 1 : 0);
})();
