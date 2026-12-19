// RW71 (Kyle 19 Dec): a change of plan week slides as one piece, with no stagger and no bounce
const { open } = require("../lib.js");
let pass = 0, fail = 0; const check = (n, ok, x) => { ok ? pass++ : fail++; console.log((ok ? "PASS " : "FAIL ") + n + (x !== undefined ? "  " + JSON.stringify(x) : "")); };
(async () => {
  const h = await open({ token: true });
  await h.page.click('#tabs a[href="#plan"]'); await h.page.waitForTimeout(1200);
  const lab0 = await h.page.evaluate(() => document.querySelector("#top .wk .num").textContent);
  await h.page.click('#top [data-act="plw+"]'); await h.page.waitForTimeout(120);
  const mid = await h.page.evaluate(() => { const g = document.querySelector(".wkghost"), v = document.getElementById("view");
    return { ghosts: document.querySelectorAll(".wkghost").length, inert: g && g.inert, acts: g ? g.querySelectorAll("[data-act],[href],[id]").length : -1,
      gx: g ? Math.round(g.getBoundingClientRect().left) : null, vx: Math.round(v.getBoundingClientRect().left), rows: [...v.querySelectorAll(".plist .dayrow")].map(r => r.getAnimations().length),
      lab: document.querySelector("#top .wk .num").textContent, sx: document.documentElement.scrollWidth <= innerWidth }; });
  check("the week label changed", mid.lab !== lab0, [lab0, mid.lab]);
  check("the old week stays for a moment as one piece that cannot be tapped", mid.ghosts === 1 && mid.inert && mid.acts === 0, mid);
  check("the old week moves left and the new week comes from the right", mid.gx < 0 && mid.vx > 0, [mid.gx, mid.vx]);
  check("no day row has its own animation (no stagger)", mid.rows.length > 0 && mid.rows.every(n => n === 0), mid.rows);
  check("the page does not scroll sideways", mid.sx);
  await h.page.waitForTimeout(500);
  const end = await h.page.evaluate(() => ({ ghosts: document.querySelectorAll(".wkghost").length, vx: Math.round(document.getElementById("view").getBoundingClientRect().left), x0: Math.round(document.querySelector("#top").getBoundingClientRect().left) }));
  check("after 0.5 s the old week is gone and the new week is in place", end.ghosts === 0 && end.vx >= 0 && end.vx < 40, end);
  await h.page.click('#top [data-act="plw-"]'); await h.page.waitForTimeout(120);
  const back = await h.page.evaluate(() => { const g = document.querySelector(".wkghost"); return [g ? Math.round(g.getBoundingClientRect().left) : null, Math.round(document.getElementById("view").getBoundingClientRect().left)]; });
  check("the back arrow slides the other way", back[0] > 0 && back[1] < 0, back);
  await h.page.waitForTimeout(500);
  check("no page errors", h.errs.length === 0, h.errs.slice(0, 3));
  console.log(`\n${pass} passed, ${fail} failed`); await h.browser.close(); process.exit(fail ? 1 : 0);
})();
