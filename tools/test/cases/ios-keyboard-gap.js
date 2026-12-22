/* Kyle's app note 22 Dec 12:36: after typing in Feedback on a short page the tab bar floats above white space, and a longer
   page puts it back. It is an iOS fault in Home Screen apps: the window stays about 59 px shorter after the keyboard closes.
   Chromium has no iOS keyboard, so this test MODELS the fault with the numbers reported from a large iPhone: 932 px becomes
   873 when a text box gets focus, and 932 comes back only when the page is laid out taller than 932 with no box in focus.
   It proves what the app does, not that iOS answers; check on a phone. */
const { open, check } = require("../lib.js");
const FULL = 932, STUCK = 873;
async function run({ standalone, hash = "#train", tr = "lift", heals = true, act }) {
  const h = await open({ hash, vp: [430, FULL], touch: true, settings: { trMode: tr, styles: ["pump"] } }), p = h.page;
  await p.addInitScript(s => Object.defineProperty(navigator, "standalone", { value: s, configurable: true }), standalone);
  await p.reload(); await p.waitForTimeout(500);
  const size = height => p.setViewportSize({ width: 430, height });
  await p.exposeFunction("iosShort", () => size(STUCK)); await p.exposeFunction("iosFull", () => size(FULL));
  const S = () => p.evaluate(() => ({ win: innerHeight, bar: Math.round(document.getElementById("tabs").getBoundingClientRect().bottom), page: document.documentElement.scrollHeight, y: Math.round(scrollY), deck: Math.round(document.getElementById("deck")?.scrollLeft || 0), grows: window.grows || 0, min: document.body.style.minHeight, focus: document.activeElement.dataset?.act || document.activeElement.tagName }));
  const before = await S();
  await p.evaluate(([full, heals]) => {
    window.grows = 0; let short = false; const box = () => document.activeElement.matches("input, textarea");
    addEventListener("focusin", e => { if (box()) { short = true; iosShort(); } });
    new MutationObserver(() => { if (document.body.style.minHeight) grows++; }).observe(document.body, { attributes: true, attributeFilter: ["style"] });
    setInterval(() => { if (heals && short && !box() && document.documentElement.scrollHeight > full) { short = false; iosFull(); } }, 20);
  }, [FULL, heals]);
  if (act) await p.evaluate(act);
  else {
    await p.evaluate(() => { const b = document.querySelector("#app [data-act=feedback]"); b.focus({ preventScroll: true }); b.click(); }); await p.waitForTimeout(400);
    await p.locator("#fbtext").focus(); await p.keyboard.type("bench felt heavy");
  }
  await p.waitForTimeout(500); const typing = await S();
  // on iOS a tap on a button does not move the focus, so the close is a script click
  await p.evaluate(a => a ? document.activeElement.blur() : document.querySelector("#fbsheet [data-act=fbclose]").click(), !!act);
  if (act) { await p.waitForTimeout(150); await h.ev("goEx(1)"); }   // the deck is still moving when the page grows
  await p.waitForTimeout(1500); const after = await S();
  await h.browser.close(); return { before, typing, after, errs: h.errs };
}
(async () => {
  const all = await Promise.all([
    run({ standalone: true, tr: "grind" }), run({ standalone: true, hash: "#plan" }),
    run({ standalone: true, heals: false, act: () => document.querySelector("#deck input[data-a=reps]").focus() }),
    run({ standalone: undefined, tr: "grind" }), run({ standalone: true, tr: "grind", heals: false })]);
  const [a, plan, deck, tab, never] = all;
  check("the pages are short: they fit the full window", a.before.page <= FULL && plan.before.page <= FULL, [a.before, plan.before]);
  check("modelled fault: typing leaves a shorter window, and the page is left alone meanwhile", a.typing.win === STUCK && a.typing.grows === 0, a.typing);
  for (const [n, x] of [["Train, a type with no plan", a], ["Plan", plan]]) {
    check(n + ": after Feedback closes the tab bar is at the bottom of the full window", x.after.bar === FULL, x.after);
    check(n + ": the page has its old height and place again", x.after.min === "" && x.after.page === x.before.page && x.after.y === 0, x.after);
  }
  check("the focus is back on the Feedback button", a.after.focus === "feedback", a.after);
  check("a deck that moves to the next exercise while the page grows gets there", deck.after.deck === 430 && deck.after.grows === 4, deck.after);
  check("a browser tab is never touched", tab.after.grows === 0 && tab.after.min === "", tab.after);
  check("if iOS does not answer, it stops after 4 tries", never.after.grows === 4 && never.after.min === "", never.after);
  check("no page errors", !all.some(x => x.errs.length), all.flatMap(x => x.errs).slice(0, 3));
})().catch(e => { console.error(e); process.exit(1); });
