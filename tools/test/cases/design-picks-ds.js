/* Kyle's design picks 22 Dec (design audit page, option A on all four):
   DS1 card shadows 4 px (Program day cards were 5 px); DS2 PC Today cards match the phone timeline cards (8 px corners,
   shadow in the step colour); DS3 main buttons use 20 px or 15 px text (Today practice pair and Body Measure were 13-17 px);
   DS4 the superset pulse is an inside ring that fades (opacity only), not a box-shadow loop. */
const { open, check, until } = require("../lib.js");
(async () => {
  for (const vp of [[320, 568], [390, 844]]) {
    const h = await open({ now: "2026-12-14T09:00:00", token: true, touch: true, vp });
    const fs = await h.page.evaluate(() => [...document.querySelectorAll("#view .ssbtns .btn")].map(b => ({ f: getComputedStyle(b).fontSize, over: b.scrollWidth > b.clientWidth + 1 || b.getBoundingClientRect().right > innerWidth })));
    check(vp[0] + " px: Today practice buttons use 15 px text and fit", fs.length > 0 && fs.every(x => x.f === "15px" && !x.over), fs);
    await h.page.evaluate(() => { location.hash = "#progress/body"; }); await until(h, 'document.querySelector("#view .tapec [data-act=tape]")'); await h.page.waitForTimeout(500);
    const ms = await h.page.evaluate(() => [...document.querySelectorAll("#view .tapec [data-act=tape]")].map(b => { b.scrollIntoView({ block: "center" }); const r = b.getBoundingClientRect(); let n = 0;
      for (let y = Math.ceil(r.top) - 22; y < r.bottom + 22; y++) n += b.contains(document.elementFromPoint(r.left + r.width / 2, y)); return Math.round(n * b.offsetHeight / r.height); }));   // the tag is 27 px high and its tap area is larger; the ratio is for a page that still scales in on a slow machine
    check(vp[0] + " px: Body Measure button has a 44 px high tap area", ms.length === 1 && ms[0] >= 43, ms);
    await h.browser.close();
  }
  { const h = await open({ now: "2026-12-14T09:00:00", token: true, vp: [1440, 900] }); await h.page.waitForTimeout(600);
    const pc = await h.page.evaluate(() => [...document.querySelectorAll("#view>details.sec, #view>.plancard")].map(e => [e.dataset.sec || "plan", getComputedStyle(e).borderRadius, getComputedStyle(e).boxShadow]));
    const want = { morning: "rgb(25, 211, 218)", plan: "rgb(255, 90, 31)", training: "rgb(255, 46, 126)", day: "rgb(245, 184, 0)" };
    check("PC Today: 4 cards with 8 px corners and the step colour shadow", pc.length === 4 && pc.every(([k, r, s]) => r === "8px" && s.startsWith(want[k] + " 4px 4px")), pc);
    await h.page.evaluate(() => { location.hash = "#plan"; }); await h.page.waitForTimeout(400);
    const pl = await h.page.evaluate(() => getComputedStyle(document.querySelector("#view>.card")).borderRadius);
    check("PC cards on other pages keep 6 px corners", pl === "6px", pl);
    await h.browser.close(); }
  { const h = await open({ hash: "#train", touch: true });
    await h.ev('(week = 1, day = "D6", curEx = slides(dayRows(1, "D6")).findIndex(g => g.length > 1), render())'); await h.page.waitForTimeout(700);
    const ss = await h.page.evaluate(() => { const c = document.querySelector(".ssgroup>.card"); const an = document.getAnimations().filter(a => a.animationName === "ssBreathe"); return c && { n: an.length, props: [...new Set(an.flatMap(a => a.effect.getKeyframes().flatMap(k => Object.keys(k))))].filter(p => !["offset", "easing", "composite", "computedOffset"].includes(p)), ring: getComputedStyle(c, "::before").boxShadow, card: getComputedStyle(c).boxShadow }; });
    check("superset cards pulse", ss && ss.n > 0, ss);
    check("the pulse animates opacity only (no repaint loop)", ss && ss.props.length === 1 && ss.props[0] === "opacity", ss && ss.props);
    check("the ring is inside the card edge", ss && /inset/.test(ss.ring) && ss.card === "none", ss);
    await h.page.emulateMedia({ reducedMotion: "reduce" }); await h.page.waitForTimeout(200);
    check("reduced motion: no pulse", !(await h.page.evaluate(() => document.getAnimations().some(a => a.animationName === "ssBreathe" && a.playState === "running"))));
    check("no page errors", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close(); }
})();
