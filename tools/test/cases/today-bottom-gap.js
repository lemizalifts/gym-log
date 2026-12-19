/* Kyle 19 Dec: no dead space under the last box of the Today timeline. The space comes back while the rest timer bar shows. */
const { open, check } = require("../lib.js");
(async () => {
  const h = await open({ token: true, hash: "#today" }); await h.page.setViewportSize({ width: 393, height: 852 }); await h.page.waitForTimeout(900);
  await h.page.evaluate(() => scrollTo(0, 1e6)); await h.page.waitForTimeout(300);
  const gap = () => h.page.evaluate(() => { const l = [...document.querySelectorAll("#view .tnode")].pop().getBoundingClientRect(), t = document.getElementById("tabs").getBoundingClientRect(); return Math.round(t.top - l.bottom); });
  const g = await gap(), ln = await h.page.evaluate(() => { const b = getComputedStyle(document.querySelector("#view>.tline"), "::before"), r = document.querySelector("#view>.tline").getBoundingClientRect(), t = document.getElementById("tabs").getBoundingClientRect(); return Math.round(t.top - (r.bottom - parseFloat(b.bottom))); });
  check("the timeline line runs down to the tab bar", Math.abs(ln) <= 1, ln);
  check("the last Today box ends 10 to 30 px above the tab bar", g >= 10 && g <= 30, g);
  await h.page.evaluate(() => { const t = document.querySelector(".timer"); if (t) t.classList.add("on"); }); await h.page.evaluate(() => scrollTo(0, 1e6)); await h.page.waitForTimeout(300);
  const g2 = await gap();
  check("with the rest timer bar the space is back, so the bar covers nothing", !(await h.page.evaluate(() => !!document.querySelector(".timer"))) || g2 >= 90, g2);
  await h.page.click('#tabs a[href="#progress"]'); await h.page.waitForTimeout(700);
  check("other tabs keep their bottom space", await h.page.evaluate(() => parseFloat(getComputedStyle(document.body).paddingBottom)) >= 90);
  check("no page errors", !h.errs.length, h.errs.slice(0, 2)); await h.browser.close();
})();
