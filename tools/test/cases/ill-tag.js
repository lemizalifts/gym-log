/* RW74 C: while the lifter is ill, the plan box on Today keeps its place and a small tag sits on its corner. */
const { open, check } = require("../lib.js");
const run = async kind => { const h = await open({ now: "2026-12-21T09:00:00", hash: "#today", token: true }); await h.page.waitForTimeout(600);
  if (kind) { await h.ev(`illSet("${kind}"); render()`); await h.page.waitForTimeout(500); }
  const r = await h.page.evaluate(() => { const t = document.querySelector(".plancard .illtag"), c = document.querySelector(".plancard"); if (!t) return { tags: 0, name: !!c.querySelector(".plan b") }; c.scrollIntoView({ block: "center" }); const a = t.getBoundingClientRect(), b = c.getBoundingClientRect(), e = document.elementFromPoint(a.left + a.width / 2, a.top + a.height / 2);
    return { tags: document.querySelectorAll(".illtag").length, text: t.textContent.trim(), icon: !!t.querySelector("svg"), corner: a.top < b.top && a.bottom > b.top && a.right <= b.right && a.left > b.left + b.width / 2, seen: !!e && (e === t || t.contains(e)), name: !!c.querySelector(".plan b"), line: !!c.querySelector(".illline"), sx: document.documentElement.scrollWidth <= innerWidth }; });
  r.errs = h.errs.slice(0, 3); await h.browser.close(); return r; };
(async () => {
  let a = await run("");
  check("RW74: no tag when the lifter is not ill", a.tags === 0 && a.name, a);
  a = await run("body");
  check("RW74: ill with a fever shows one tag, Ill · paused, with the icon", a.tags === 1 && a.text === "Ill · paused" && a.icon, a);
  check("RW74: the tag sits on the top right corner of the plan box and is not covered", a.corner && a.seen, a);
  check("RW74: the plan box stays, with its name and the ill line", a.name && a.line, a);
  check("RW74: no sideways scroll, no page errors", a.sx && !a.errs.length, a.errs);
  a = await run("head");
  check("RW74: a head cold shows Ill · lighter", a.tags === 1 && a.text === "Ill · lighter", a);
})();
