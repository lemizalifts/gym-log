/* Kyle's app note and screenshot 22 Dec: after typing in Feedback on a short page the tab bar floats 61 px above the bottom
   of the screen, and a longer page puts it back. It is an iOS fault in Home Screen apps: the window stays shorter after the
   keyboard closes, until the page is scrolled. Chromium has no iOS keyboard, so this test MODELS the fault: 932 px becomes 873
   when a text box gets focus, and 932 comes back only when the page itself scrolls with no box in focus (the first fix, which
   grew the page without a scroll, passed an easier model and did nothing on the real phone). It proves what the app does,
   not that iOS answers; Me > App shows the numbers the phone measured. */
const { open, check } = require("../lib.js");
const FULL = 932, STUCK = 873;
async function run({ standalone = true, ua = "iPhone", hash = "#train", tr = "lift", heals = true, startShort, screen = FULL, ipad, idle, noDeck, act }) {
  const h = await open({ hash, vp: [430, startShort ? STUCK : FULL], touch: true, settings: { trMode: tr, styles: ["pump"] } }), p = h.page;
  const size = height => p.setViewportSize({ width: 430, height });
  await p.exposeFunction("iosShort", () => size(STUCK)); await p.exposeFunction("iosFull", () => size(FULL));
  await p.addInitScript(([s, screenH, heals, short0, ua]) => {
    Object.defineProperty(navigator, "userAgent", { value: "Mozilla/5.0 (" + ua + "; CPU OS 26_2 like Mac OS X) AppleWebKit/605.1.15" });
    Object.defineProperty(navigator, "standalone", { value: s, configurable: true }); Object.defineProperty(screen, "height", { value: screenH }); Object.defineProperty(screen, "width", { value: 430 });
    window.pans = 0; let short = short0; const box = () => document.activeElement?.matches("input, textarea");
    addEventListener("focusin", () => { if (box()) { short = true; iosShort(); } });
    addEventListener("scroll", () => { if (!scrollY) return; if (document.body.style.minHeight) pans++; if (heals && short && !box()) { short = false; iosFull(); } });
  }, [standalone, screen, heals, !!startShort, ua]);
  await p.reload(); await p.waitForTimeout(500);
  const S = () => p.evaluate(() => ({ win: innerHeight, bar: Math.round(document.getElementById("tabs").getBoundingClientRect().bottom), page: document.documentElement.scrollHeight, y: Math.round(scrollY), deck: Math.round(document.getElementById("deck")?.scrollLeft || 0), pans, min: document.body.style.minHeight, focus: document.activeElement.dataset?.act || document.activeElement.tagName }));
  const before = await S(), type = async () => {
    await p.evaluate(() => { const b = document.querySelector("#app [data-act=feedback]"); b.focus({ preventScroll: true }); b.click(); }); await p.waitForTimeout(400);
    await p.locator("#fbtext").focus(); await p.keyboard.type("bench"); await p.waitForTimeout(300); const typing = await S();
    await p.evaluate(() => document.querySelector("#fbsheet [data-act=fbclose]").click());   // on iOS a tap on a button does not move the focus
    return typing; };
  let typing = null;
  if (act) { await p.evaluate(act); await p.waitForTimeout(300); await p.evaluate(() => document.activeElement.blur()); await p.waitForTimeout(650); if (!noDeck) await h.ev("goEx(1)"); }   // the deck starts to move as the page is nudged
  else if (!startShort && !ipad && !idle) typing = await type();
  await p.waitForTimeout(3200); const after = await S(); let again = null;
  if (ipad) { await p.evaluate(() => document.dispatchEvent(new Event("visibilitychange"))); await p.waitForTimeout(3200); again = await S(); }
  await h.ev(`(location.hash = "#me", 1)`); await p.waitForTimeout(400);
  const row = await p.evaluate(() => [...document.querySelectorAll("#view .f label")].find(l => /^Window height check/.test(l.textContent))?.textContent || "");
  await h.browser.close(); return { before, typing, after, again, row, errs: h.errs };
}
(async () => {
  const all = await Promise.all([
    run({ tr: "grind" }), run({ hash: "#plan" }), run({ heals: false, act: () => document.querySelector("#deck input[data-a=reps]").focus() }),
    run({ standalone: false, tr: "grind" }), run({ tr: "grind", heals: false }), run({ tr: "grind", startShort: true }), run({ tr: "grind", screen: 1100, heals: false, ipad: true, ua: "iPad" }), run({ hash: "#plan", idle: true }),
    run({ hash: "#me", heals: false, act: () => { scrollTo(0, 600); document.querySelector("#meQ").focus(); new MutationObserver(() => { if (document.body.style.minHeight && !window.mv) { window.mv = 1; scrollTo(0, 300); } }).observe(document.body, { attributes: true }); }, noDeck: true })]);
  const [a, plan, deck, tab, never, start, ipad, plan0, moved] = all;
  check("the pages are short: they fit the full window, so they cannot scroll", a.before.page <= FULL && plan.before.page <= FULL, [a.before, plan.before]);
  check("modelled fault: typing leaves a shorter window, and the page is left alone meanwhile", a.typing.win === STUCK && a.typing.pans === 0, a.typing);
  for (const [n, x] of [["Train, a type with no plan", a], ["Plan", plan]]) {
    check(n + ": after Feedback closes the tab bar is at the bottom of the full window", x.after.bar === FULL, x.after);
    check(n + ": one nudge is enough, and the page has its old height and place again", x.after.pans === 1 && x.after.min === "" && x.after.page === x.before.page && x.after.y === 0, x.after);
  }
  check("the focus is back on the Feedback button", a.after.focus === "feedback", a.after);
  check("a window that is short when the app starts is cured too", start.after.bar === FULL && start.after.pans === 1 && /At the start the window was 873 px high, not 932 \(view 873, top 0\)\. After 1 nudge it was 932 px, which is full height\./.test(start.row), [start.after, start.row]);
  check("a deck that moves to the next exercise during the nudges gets there", deck.after.deck === 430 && deck.after.pans === 3, deck.after);
  check("a browser tab is never touched", tab.after.pans === 0 && tab.after.min === "" && tab.row === "", tab);
  check("if iOS does not answer, it stops after 3 nudges and the page is as before", never.after.pans === 3 && never.after.min === "" && never.after.y === 0, never.after);
  check("a window that is never as tall as the screen (iPad window) is never nudged for that", ipad.after.pans === 0 && ipad.again.pans === 0, [ipad.after, ipad.again]);
  check("Me > App shows what the phone measured", /After the keyboard closed the window was 873 px high, not 932 \(view 873, top 0\)\. After 1 nudge it was 932 px, which is full height\.$/.test(a.row) && /After 3 nudges it was still 873 px \(view 873, top 0\)\.$/.test(never.row), [a.row, never.row]);
  check("Me > App: one short line when nothing was wrong", /^Window height checkAt the start the window was full height, 932 px\.$/.test(plan0.row), plan0.row);
  check("a page the person moved during the nudge is left where they put it", moved.after.y === 300 && moved.after.min === "", moved.after);
  check("no page errors", !all.some(x => x.errs.length), all.flatMap(x => x.errs).slice(0, 3));
})().catch(e => { console.error(e); process.exit(1); });
