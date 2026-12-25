/* Design audit 22 Dec: a looping animation must not repaint every frame. The Plan "today" glow animated box-shadow, which cost
   about 1.1 s of main thread per 5 s idle at 6x CPU (an old phone). Loops on always-visible screens animate opacity or transform only. */
const { open, check } = require("../lib.js");
(async () => {
  const h = await open({ now: "2026-12-14T09:00:00", token: true, touch: true, hash: "#plan" });
  await h.page.waitForTimeout(800);
  // Compact pages (Kyle 25 Dec, US56): the open training day is one card with one shadow and no glow; when the session is done, the day closes and keeps the glow
  check("the open training day has no glow", await h.page.evaluate(() => !!document.querySelector(".dayrow.wkd.today.open") && !document.getAnimations().some(a => a.animationName === "dayLit")));
  await h.page.evaluate(() => { const t = document.querySelector(".dayrow.today"); t.classList.remove("open"); t.classList.add("done"); }); await h.page.waitForTimeout(200);
  const loops = await h.page.evaluate(() => document.getAnimations().filter(a => a.effect && a.effect.getTiming().iterations === Infinity)
    .map(a => ({ name: a.animationName, props: [...new Set(a.effect.getKeyframes().flatMap(k => Object.keys(k)).filter(p => !["offset", "easing", "composite", "computedOffset"].includes(p)))] })));
  check("Plan shows the today glow when today is done", loops.some(l => l.name === "dayLit"), loops);
  const heavy = loops.filter(l => l.props.some(p => !["opacity", "transform"].includes(p)));
  check("no looping animation on Plan repaints (opacity or transform only)", !heavy.length, heavy);
  const cdp = await h.page.context().newCDPSession(h.page);
  await cdp.send("Performance.enable"); await cdp.send("Emulation.setCPUThrottlingRate", { rate: 6 });
  const m = async () => Object.fromEntries((await cdp.send("Performance.getMetrics")).metrics.map(x => [x.name, x.value]));
  await h.page.waitForTimeout(1000); const a = await m(); await h.page.waitForTimeout(4000); const b = await m();
  const ms = Math.round((b.TaskDuration - a.TaskDuration) * 1000);
  check("Plan idle at 6x CPU uses under 250 ms of main thread in 4 s", ms < 250, ms);
  await h.page.emulateMedia({ reducedMotion: "reduce" }); await h.page.waitForTimeout(200);
  check("reduced motion stops the glow", !(await h.page.evaluate(() => document.getAnimations().some(a => a.animationName === "dayLit" && a.playState === "running"))));
  check("no page errors", !h.errs.length, h.errs.slice(0, 3));
  await h.browser.close();
})();
