// AP18 picker rows fold while typing; NV1 soft pill behind the active tab stretches to the new tab (Kyle 19 Dec)
const { open } = require("../lib.js");
let pass = 0, fail = 0; const check = (n, ok, x) => { ok ? pass++ : fail++; console.log((ok ? "PASS " : "FAIL ") + n + (x !== undefined ? "  " + JSON.stringify(x) : "")); };
(async () => {
  const h = await open({ token: true });
  await h.page.waitForTimeout(400);
  const p0 = await h.page.evaluate(() => { const p = document.querySelector("#tabs .tpill"); return p ? { l: Math.round(p.getBoundingClientRect().left), w: Math.round(p.getBoundingClientRect().width), n: document.querySelectorAll("#tabs .tpill").length } : null; });
  check("NV1: one pill sits behind the active tab", p0 && p0.n === 1 && p0.l === 0 && p0.w > 60, p0);
  // widest pill seen over 700 ms of frames, not one sample at 200 ms: on a busy CI runner the 200 ms sample could land after the stretch (CI 21 Dec: 123 px)
  const wide = h.page.evaluate(() => new Promise(res => { let m = 0; const t0 = performance.now(); const f = () => { const p = document.querySelector("#tabs .tpill"); if (p) m = Math.max(m, p.getBoundingClientRect().width); performance.now() - t0 < 700 ? requestAnimationFrame(f) : res(Math.round(m)); }; requestAnimationFrame(f); }));
  await h.page.click('#tabs a[href="#progress"]'); const mid = await wide;
  check("NV1: during the move the pill is wider than one tab", mid > p0.w * 1.3, [mid, p0.w]);
  await h.page.waitForTimeout(600);
  const p1 = await h.page.evaluate(() => { const r = document.querySelector("#tabs .tpill").getBoundingClientRect(), a = document.querySelector("#tabs a.on").getBoundingClientRect(); return [Math.round(r.left), Math.round(a.left), Math.round(r.width), Math.round(a.width)]; });
  check("NV1: it ends on the new tab at one tab width", p1[0] === p1[1] && Math.abs(p1[2] - p1[3]) <= 1, p1);
  check("NV1: the pill never takes a tap", await h.page.evaluate(() => getComputedStyle(document.querySelector("#tabs .tpill")).pointerEvents === "none"));
  await h.page.click('#tabs a[href="#train"]'); await h.page.waitForTimeout(700);
  const opened = await h.page.evaluate(() => { const b = document.querySelector('[data-act="add"],[data-act="addex"],[data-act="padd"]'); if (b) b.click(); return !!b; });
  await h.page.waitForTimeout(500);
  const has = await h.page.evaluate(() => !!document.getElementById("pSearch"));
  check("AP18: the exercise picker opens", has, { opened });
  if (has) {
    const n0 = await h.page.evaluate(() => document.querySelectorAll("#plist button[data-pick]").length);
    await h.page.fill("#pSearch", "leg"); await h.page.waitForTimeout(60);
    const a = await h.page.evaluate(() => ({ gone: document.querySelectorAll("#plist .foldgone").length, live: document.querySelectorAll("#plist button[data-pick]").length, tap: [...document.querySelectorAll("#plist .foldgone")].every(g => !g.dataset.pick && g.inert) }));
    check("AP18: rows that stop matching stay for a moment as folding rows", a.gone > 0 && a.gone <= 14 && a.live < n0, [n0, a]);
    check("AP18: a folding row cannot be tapped or picked", a.tap);
    await h.page.waitForTimeout(500);
    const b = await h.page.evaluate(() => ({ gone: document.querySelectorAll("#plist .foldgone").length, names: [...document.querySelectorAll("#plist button[data-pick]")].map(x => x.dataset.pick.toLowerCase()) }));
    check("AP18: after 0.5 s only real matches are left", b.gone === 0 && b.names.length > 0 && b.names.every(n => n.includes("leg")), b.names.slice(0, 4));
    await h.page.fill("#pSearch", ""); await h.page.waitForTimeout(500);
    check("AP18: clearing the box brings every row back", await h.page.evaluate(() => document.querySelectorAll("#plist button[data-pick]").length) === n0);
  }
  check("no page errors", !h.errs.length, h.errs.slice(0, 2)); await h.browser.close();
  console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})();
