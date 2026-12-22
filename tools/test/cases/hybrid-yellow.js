/* HY1 B (Kyle 22 Dec): Hybrid on the light theme and the yellow on Today are both #F5B800. That yellow is under 3:1 on
   the page, so each small yellow mark needs an ink outline of 3:1 or more, and no word may be drawn in it. */
const { open, check } = require("../lib.js"), { PROFILES } = require("../friends.js");
const owner = PROFILES.find(p => p.name === "owner"), Y = "rgb(245, 184, 0)", INK = "rgb(18, 18, 18)";
const IR = { set: 1, prio: "lift", days: 5, longDay: 5, run30: "yes", race: { dist: "10k", d: "2027-02-01", goal: 0 }, prev: { km: 5, s: 1500, d: "2026-12-15" }, start: "2026-12-14" };
const st = (h, sel, ...p) => h.page.evaluate(([s, p]) => { const e = document.querySelector(s); if (!e) return null; const c = getComputedStyle(e); return p.map(k => c[k]); }, [sel, p]);
/* every visible word whose own colour is the yellow */
const words = h => h.page.evaluate(y => [...document.querySelectorAll("#view *, #top *")].filter(e => [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()) && e.getBoundingClientRect().width && getComputedStyle(e).color === y).map(e => e.className + ":" + e.textContent.trim().slice(0, 20)), Y);
const train = async (styles, extra, theme = "light") => { const h = await open({ ...owner.opt, now: "2026-12-22T12:34:00", hash: "#train", ls: { "gl.trHoldHint": 1 }, settings: { ...owner.opt.settings, theme, trMode: "iron", styles, ...extra } });
  await h.page.emulateMedia({ reducedMotion: "reduce" }); await h.page.waitForFunction(() => document.querySelector(".trempty, .tt-day"), null, { timeout: 8000 }).catch(() => {}); return h; };
(async () => {
  let h = await train(["power"], {});
  check("Hybrid not in the plan: the button is the new yellow with ink text", JSON.stringify(await st(h, ".trempty .btn.full", "backgroundColor", "color")) === JSON.stringify([Y, INK]), await st(h, ".trempty .btn.full", "backgroundColor", "color"));
  check("the Hybrid label has an ink edge", (await st(h, ".trchip .pill", "borderTopColor"))?.[0] === INK, await st(h, ".trchip .pill", "borderTopColor"));
  check("the label's dot is yellow with an ink ring", JSON.stringify(await st(h, ".trchip i", "backgroundColor", "boxShadow")).includes(INK) && (await st(h, ".trchip i", "backgroundColor"))[0] === Y);
  check("the anvil has an ink line", (await st(h, ".trempty .stic svg", "stroke"))?.[0] === INK);
  check("no word is yellow on the light theme (not in plan)", !(await words(h)).length, await words(h));
  await h.ev('(holdOpen(document.querySelector("#tabs a[data-r=train]")), 1)'); await h.page.waitForTimeout(400);
  check("hold menu: Hybrid is yellow with an ink edge", JSON.stringify(await st(h, ".holdm [data-trsw=iron].on b", "backgroundColor", "borderTopColor")) === JSON.stringify([Y, INK]));
  await h.page.click(".holdm [data-trsw=lift]"); await h.page.waitForTimeout(400);
  check("Muscle keeps its own colours after a switch", !(await h.page.evaluate(() => document.documentElement.classList.contains("triron"))) && (await st(h, ".trchip .pill", "borderTopColor"))?.[0] !== INK);
  check("no page errors", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
  h = await train(["pump", "iron"], { ttIron: IR });
  check("today's box in the week has an ink edge", (await st(h, ".tt-d.now", "borderTopColor"))?.[0] === INK, await st(h, ".tt-d.now", "borderTopColor"));
  check("no word is yellow on the light theme (in plan)", !(await words(h)).length, await words(h)); await h.browser.close();
  h = await train(["pump", "iron"], { ttIron: IR }, "dark");
  check("the dark theme keeps its gold", (await st(h, ".tt-d.now", "borderTopColor"))?.[0] === "rgb(255, 194, 61)", await st(h, ".tt-d.now", "borderTopColor")); await h.browser.close();
  h = await open({ ...owner.opt, now: "2026-12-22T12:34:00", hash: "#today", settings: { ...owner.opt.settings, theme: "light", rvFocus: { 2: "Protein every day" } } }); await h.page.waitForTimeout(400);
  const day = await st(h, ".c-day .tslot > *", "boxShadow"), dot = await st(h, ".c-day .tdot", "borderTopColor", "boxShadow");
  check("Today: the evening step uses the same yellow", !!day && day[0].includes(Y) && dot[0] === Y, [day, dot]);
  check("Today: its dot has an ink ring", dot[1].includes(INK), dot);
  check("Today: no word is yellow on the light theme", !(await words(h)).length, await words(h));
  check("Today: the old amber #E8A100 is gone", !(await h.page.evaluate(() => [...document.querySelectorAll("body *")].filter(e => { const c = getComputedStyle(e); return [c.color, c.backgroundColor, c.borderTopColor, c.borderLeftColor, c.boxShadow, c.stroke, c.fill].some(v => v.includes("232, 161, 0")); }).length)));
  check("Today: no page errors", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
  /* marks that need rare states: drawn into the page, so the app's own CSS is what is measured */
  const rare = async theme => { const x = await open({ hash: "#today", settings: { theme } }); const r = await x.page.evaluate(() => { const d = document.createElement("div"); d.innerHTML = '<button class="op-sty sty-iron on">x</button><button class="obsty sty-iron on"><i class="stic"><svg></svg></i></button><span class="pill warn">x</span><div class="stars"><button class="on">x</button></div><svg class="mo-crown"></svg><div class="ttw" style="--tc:light-dark(#F5B800,#FFC23D)"><div class="cdwk tt-bars"><span><i></i></span></div></div><div class="rvfocus" style="--mc:#F5B800"><i></i></div>'; document.querySelector("#view").append(d);
    const g = (q, k) => getComputedStyle(d.querySelector(q))[k]; return { left: g(".op-sty", "borderLeftColor"), top: g(".op-sty", "borderTopColor"), card: g(".obsty", "borderTopColor"), anvil: g(".obsty svg", "stroke"), pill: g(".pill", "color"), star: g(".stars button", "webkitTextStrokeColor"), fill: g(".mo-crown", "fill"), line: g(".mo-crown", "stroke"), bar: g(".tt-bars i", "boxShadow"), icon: g(".rvfocus i", "color") }; }); await x.browser.close(); return r; };
  const L = await rare("light"), K = await rare("dark");
  check("setup: a picked Hybrid card keeps its yellow band and has ink edges", L.left === Y && L.top === INK && L.card === INK && L.anvil === INK, L);
  check("light: warning words, stars, crown and bars use ink", L.pill === INK && L.star === INK && L.fill === Y && L.line === INK && L.bar.includes(INK), L);
  check("the mission icon on yellow is ink", L.icon === INK && K.icon === INK, [L.icon, K.icon]);
  check("dark: the crown and warning words keep their look", K.line === Y && K.pill === Y && K.fill === "rgb(24, 24, 24)" && K.left === "rgb(255, 194, 61)" && K.top === K.left, K);
})().catch(e => { console.error(e); process.exit(1); });
