/* Giant sets: 3 lifts with one (SS-x) letter are one slide, and the rest timer follows the round. */
const { open, check, logSet } = require("../lib.js");
// day 1 of week 1: put the same letter on three lifts that share kit rules (forced joined by the "keep" answer)
const mut = n => D => { const rs = D.log.filter(r => r[0] === "1"); const d = rs[0][1]; const day = rs.filter(r => r[1] === d).slice(0, 4);
  day.slice(0, n).forEach(r => { r[2] = r[2].replace(/\s*\(SS-[A-Z]\)/, "") + " (SS-Z)"; }); };
const names = h => h.ev(`dayRows(week, day).filter(x => /SS-Z/.test(x.name)).map(x => x.plain)`);
const join = async h => { const n = await names(h); await h.ev(`(() => { const n = ${JSON.stringify(n)}; n.forEach((a, i) => n.slice(i + 1).forEach(b => { ssStore()[ssKey(a, b)] = "keep"; })); saveSettings(); curEx = 0; render(); })()`); await h.page.waitForTimeout(300); return n; };
const tx = h => h.page.evaluate(() => document.querySelector("#tX").textContent);
const ix = (h, name) => h.ev(`rows.indexOf(dayRows(week, day).find(x => x.plain === ${JSON.stringify(name)}))`);
(async () => {
  let h = await open({ now: "2026-12-14T09:00:00", hash: "#train", token: true, mut: mut(3) });
  let n = await join(h);
  const g = await h.ev(`slides(dayRows(week, day)).map(g => g.length)`); check("three lifts make one slide", g[0] === 3, g);
  const head = await h.page.evaluate(() => (document.querySelector(".ssgroup .ssh") || {}).innerText || ""); check("banner says giant set and the order", /Giant set/i.test(head) && /then .* then /i.test(head) && /No rest between/.test(head), head);
  const strip = await h.page.evaluate(() => (document.querySelector("#exstrip") || {}).innerText || ""); check("strip says Giant", /\(Giant\)/.test(strip), strip.slice(0, 80));
  const [a, b, c] = [await ix(h, n[0]), await ix(h, n[1]), await ix(h, n[2])];
  await logSet(h, a, 0, 10, 2, 20); await h.page.waitForTimeout(350); let t = await tx(h); check("after lift 1: go to lift 2", /^Giant set · go to /.test(t) && t.includes(await h.ev(`shortName(rows[${b}])`)), t);
  await logSet(h, b, 0, 10, 2, 20); await h.page.waitForTimeout(350); t = await tx(h); check("after lift 2: go to lift 3 (not back to lift 1)", /^Giant set · go to /.test(t) && t.includes(await h.ev(`shortName(rows[${c}])`)), t);
  await logSet(h, c, 0, 10, 2, 20); await h.page.waitForTimeout(350); t = await tx(h); check("after lift 3: rest, then lift 1", /^Giant set · rest, then /.test(t) && t.includes(await h.ev(`shortName(rows[${a}])`)), t);
  check("ssNext after the round", await h.ev(`(() => { const s = ssNext(rows[${c}]); return s.rest && s.to === rows[${a}] && s.size === 3; })()`));
  // split the whole giant set
  await h.page.evaluate(() => document.querySelector(".ssgroup .ssx").click()); await h.page.waitForTimeout(300);
  const g2 = await h.ev(`slides(dayRows(week, day)).slice(0, 3).map(g => g.length)`); check("Too far apart splits all three", g2.join() === "1,1,1", g2);
  check("no errors", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
  // a pair keeps its wording
  h = await open({ now: "2026-12-14T09:00:00", hash: "#train", token: true, mut: mut(2) }); n = await join(h);
  const head2 = await h.page.evaluate(() => (document.querySelector(".ssgroup .ssh") || {}).innerText || ""); check("pair banner unchanged", /Superset/i.test(head2) && /straight into one set of/.test(head2) && !/Giant/.test(head2), head2);
  const [p, q] = [await ix(h, n[0]), await ix(h, n[1])];
  await logSet(h, p, 0, 10, 2, 20); await h.page.waitForTimeout(350); t = await tx(h); check("pair: go to partner", /^Superset · go to /.test(t), t);
  await logSet(h, q, 0, 10, 2, 20); await h.page.waitForTimeout(350); t = await tx(h); check("pair: rest, then first lift", /^Superset · rest, then /.test(t), t);
  check("pair: no errors", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})();
