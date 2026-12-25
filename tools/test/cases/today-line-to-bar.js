/* Kyle 25 Dec: the line on the left of Today always meets the tab bar, however few or closed the boxes are. Read from the pixels at 3x. */
const { open, check, settle } = require("../lib.js");
const NIGHT = "2027-01-06T21:00:00", SUNDAY = "2027-01-10T21:00:00";
const line = async h => { const at = await h.page.evaluate(() => { const l = document.querySelector("#view>.tline").getBoundingClientRect(), t = document.getElementById(document.documentElement.classList.contains("exone") ? "top" : "tabs").getBoundingClientRect(), d = [...document.querySelectorAll("#view .tdot")].map(e => e.getBoundingClientRect()).filter(r => r.bottom + 6 < t.top).pop(), one = t.top > innerHeight / 2 && document.documentElement.classList.contains("exone"), z = parseFloat(getComputedStyle(document.body).zoom) || 1; return { x: Math.round(l.left + 7 * z), y: Math.ceil(Math.max(one ? 0 : document.getElementById("top").getBoundingClientRect().bottom + 12, d.bottom + 2)), end: t.top }; });
  const png = (await h.page.screenshot({ clip: { x: at.x - 4, y: at.y, width: 8, height: at.end - at.y } })).toString("base64");
  return h.page.evaluate(async s => { const b = await createImageBitmap(new Blob([Uint8Array.from(atob(s), c => c.charCodeAt(0))])), k = document.createElement("canvas").getContext("2d"); k.canvas.width = b.width; k.canvas.height = b.height; k.drawImage(b, 0, 0);
    const p = (x, y) => [...k.getImageData(x, y, 1, 1).data].slice(0, 3), far = (a, c) => Math.max(...a.map((v, i) => Math.abs(v - c[i]))), x = 12, ink = p(x, 0); let miss = 0; for (let y = 0; y < b.height; y++) if (far(p(x, y), ink) > 24) miss++;
    return { drawn: far(ink, p(1, 0)) > 24, missing: Math.round(miss / 3 * 10) / 10 }; }, png); };
const one = async (name, vp, o = {}) => {
  const h = await open({ token: true, hash: "#today", now: o.now || NIGHT, vp, dsf: 3, settings: o.hand ? { ex: { one: 1 } } : {} });
  if (o.hand) await h.page.waitForFunction(() => getComputedStyle(document.getElementById("top")).position === "fixed");   // one-hand mode: the header sits on the tab bar, and the line goes to the header
  if (o.home) { const c = await h.page.context().newCDPSession(h.page); await c.send("Emulation.setSafeAreaInsetsOverride", { insets: { top: o.top ?? 62, bottom: 34 } }); await h.page.evaluate(() => document.documentElement.classList.add("ioshome")); }
  if (o.skin) await h.page.evaluate(k => { document.documentElement.dataset.skin = k; }, o.skin);
  if (o.dark) await h.page.emulateMedia({ colorScheme: "dark" });
  if (o.big) await h.page.evaluate(t => { document.documentElement.dataset.ts = t; }, o.big);
  if (o.practice) { await h.ev("startPractice(); 1"); await h.page.evaluate(() => { location.hash = "#today"; }); await h.page.waitForSelector("#view>.tline"); }
  if (o.past) await h.page.click("#top button");
  // the shortest page: no practice offer, no privacy note over the line, every box closed, one step left if asked
  await h.page.evaluate(only => { document.querySelectorAll("#view>.pracoffer, .privline").forEach(e => e.remove()); document.querySelectorAll("#view details[open]").forEach(d => { d.open = false; }); if (only) document.querySelectorAll("#view .tnode:not(:first-child)").forEach(n => n.remove()); }, !!o.one);
  await settle(h.page);
  const top = await line(h); await h.page.evaluate(() => scrollTo(0, 1e6)); await h.page.waitForTimeout(80); const end = await line(h);
  check(name + ": the line meets the tab bar, at the top and at the end of the page", top.drawn && end.drawn && !top.missing && !end.missing, { top, end });
  const len = await h.page.evaluate(id => { const bar = document.getElementById(id).getBoundingClientRect().top, n = [...document.querySelectorAll("#view .tnode")].pop().getBoundingClientRect(); return { over: document.scrollingElement.scrollHeight - innerHeight, need: n.bottom + scrollY + 14 - bar, gap: Math.round(bar - n.bottom) }; }, o.hand ? "top" : "tabs");
  check(name + ": the page is no longer than its boxes need", len.over <= Math.max(o.home ? o.top ?? 62 : 0, o.big ? vp[1] * (o.big === "l" ? 0.12 : 0.25) : 0, Math.ceil(len.need)) + 4, len);
  check(name + ": at the end of the page the last box is clear of the bar", len.gap >= 8, len.gap);
  check(name + ": no page errors", !h.errs.length, h.errs.slice(0, 2)); await h.browser.close(); };
(async () => {   // the largest text zooms the page by 1.25, and its height too: that was so before
  await Promise.all([one("390 px, evening", [390, 844]), one("tallest iPhone, one closed box", [440, 956], { home: true, one: true }), one("402 px iPhone Home Screen app", [402, 874], { home: true })]);
  await Promise.all([one("360 px, past day", [360, 740], { past: true }), one("320 px, one closed box", [320, 568], { one: true }), one("390 px, no session", [390, 844], { now: SUNDAY })]);
  await Promise.all([one("402 px, dark", [402, 874], { dark: true }), one("402 px, practice", [402, 874], { practice: true }), one("402 px, largest text", [402, 874], { big: "xl", one: true })]);
  await Promise.all([one("one-hand mode, status bar 62 px", [402, 874], { home: true, hand: true }), one("one-hand mode, no status bar", [402, 874], { home: true, hand: true, top: 0 }), one("one-hand mode in a browser", [390, 844], { hand: true })]);
  await Promise.all([one("Arcade look", [402, 874], { home: true, skin: "arcade" }), one("Arcade look, one-hand mode", [402, 874], { home: true, hand: true, skin: "arcade" })]);
  await Promise.all([one("Home Screen app, large text", [402, 874], { home: true, big: "l", one: true }), one("Home Screen app, largest text", [402, 874], { home: true, big: "xl", one: true }), one("Home Screen app, largest text, one-hand mode", [402, 874], { home: true, big: "xl", hand: true, one: true })]);
  await Promise.all([one("one-hand mode, long page", [390, 664], { home: true, hand: true, now: SUNDAY }), one("one-hand mode, long page, largest text", [402, 874], { home: true, hand: true, big: "xl", now: SUNDAY })]);
})();
