/* Kyle 19 Dec: no dead space under the last box of the Today timeline. The space comes back only while the rest timer bar shows (Train). */
const { open, check } = require("../lib.js");
(async () => {
  const h = await open({ token: true, hash: "#today" }); await h.page.setViewportSize({ width: 393, height: 852 }); await h.page.waitForTimeout(900);
  await h.page.evaluate(() => scrollTo(0, 1e6)); await h.page.waitForTimeout(300);
  const gap = () => h.page.evaluate(() => { const l = [...document.querySelectorAll("#view .tnode")].pop().getBoundingClientRect(), t = document.getElementById("tabs").getBoundingClientRect(); return Math.round(t.top - l.bottom); });
  const g = await gap(), ln = await h.page.evaluate(() => { const b = getComputedStyle(document.querySelector("#view>.tline"), "::before"), r = document.querySelector("#view>.tline").getBoundingClientRect(), t = document.getElementById("tabs").getBoundingClientRect(); return Math.round(t.top - Math.min(r.bottom - parseFloat(b.bottom), document.getElementById("app").getBoundingClientRect().bottom)); });   // #app cuts the line at its own end
  check("the timeline line runs down to the tab bar", Math.abs(ln) <= 1, ln);
  check("the last Today box ends 10 to 30 px above the tab bar", g >= 10 && g <= 30, g);
  await h.page.evaluate(() => { const t = document.querySelector(".timer"); if (t) t.classList.add("on"); }); await h.page.evaluate(() => scrollTo(0, 1e6)); await h.page.waitForTimeout(300);
  const g1 = await gap(); check("a rest timer that is hidden on this page (away) leaves no space", g1 >= 10 && g1 <= 30, g1);
  await h.page.evaluate(() => document.querySelector(".timer")?.classList.remove("away")); await h.page.evaluate(() => scrollTo(0, 1e6)); await h.page.waitForTimeout(300);
  const g2 = await gap();
  check("with the rest timer bar the space is back, so the bar covers nothing", !(await h.page.evaluate(() => !!document.querySelector(".timer"))) || g2 >= 90, g2);
  await h.page.click('#tabs a[href="#progress"]'); await h.page.waitForTimeout(700);
  // Kyle 24 Dec: no empty end on any phone page; the room comes back only when the bar shows
  const pad = () => h.page.evaluate(() => Math.round(parseFloat(getComputedStyle(document.body).paddingBottom) - document.getElementById("tabs").getBoundingClientRect().height));
  const p0 = await pad(); await h.page.evaluate(() => document.querySelector(".timer")?.classList.remove("away")); const p1 = await pad(); await h.page.evaluate(() => document.querySelector(".timer")?.classList.add("away"));
  check("other tabs end just above the tab bar, and get the room back when the timer bar shows", p0 >= 0 && p0 <= 20 && p1 >= 80, [p0, p1]);
  await h.page.waitForTimeout(700);
  const nb = await h.page.evaluate(() => { const a = document.querySelector("#tabs a.on"), r = a.getBoundingClientRect(), i = a.querySelector("svg").getBoundingClientRect(), p = document.querySelector("#tabs .tpill").getBoundingClientRect(), b = getComputedStyle(document.querySelector("#tabs .tpill"), "::before");
    return { fill: Math.abs(p.left - r.left) <= 1 && Math.abs(p.width - r.width) <= 1 && Math.abs(p.bottom - innerHeight) <= 1 && parseFloat(b.top) === 0 && parseFloat(b.left) === 0, radius: b.borderTopLeftRadius, icon: i.top >= p.top && i.bottom <= p.bottom && i.left >= p.left && i.right <= p.right, tf: getComputedStyle(a.querySelector("svg")).transform }; });
  check("NB1 look C: the lit block fills the whole active tab, with square corners", nb.fill && nb.radius === "0px", nb);
  check("NB1 look C: the icon is inside the lit block and is not lifted", nb.icon && nb.tf === "none", nb.tf);
  check("no page errors", !h.errs.length, h.errs.slice(0, 2)); await h.browser.close();
})();
