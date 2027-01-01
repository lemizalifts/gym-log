/* The work of a start and of Progress, counted and not timed (a busy test machine is slow).
   R. The coach view switch was read from storage 30,000 times in one start with 3 years of sets.
   P. Each draw of Progress worked out all four sub-tabs, also the three that did not show.
   T. The session clock writes into its text, not a new text node: a new node restyles the whole page. */
const { open, check } = require("../lib.js"), Y = require("../years.js");

(async () => {
  let S, Yd; const h = await open({ token: true, hash: "#today", now: "2026-12-16T09:00:00", settings: { lastBlock: { n: 6 } },
    mut: D => { Yd = Y.years(D, { blocks: 6, cardio: 200 }); D.cardio = Yd.cardio; S = Y.fake(D, { blocks: Yd.hist }); }, route: (page, ctx) => S.route(ctx) });
  await h.page.waitForFunction(() => window.__ev("(D.hist || []).length") === 6, null, { timeout: 30000 });
  const reads = await h.page.evaluate(() => { const g = Storage.prototype.getItem; let n = 0; Storage.prototype.getItem = function (k) { if (k === "gl.cview") n++; return g.call(this, k); }; window.__ev("badgeCheck()"); Storage.prototype.getItem = g; return n; });
  check("R the badge check reads the coach view switch a few times, not for each row", reads <= 5, reads);
  check("R coach view set and left inside one task is seen at once", await h.page.evaluate(() => window.__ev(`(() => { const a = !!CV(); ls.set("gl.cview", { id: "z" }); const b = CV().id; ls.del("gl.cview"); return [a, b, CV()]; })()`)).then(v => JSON.stringify(v) === '[false,"z",null]'));
  await h.page.evaluate(async () => { location.hash = "#progress"; await new Promise(r => setTimeout(r, 1500)); });
  const parts = { overview: "strengthCard", strength: "strengthMore", body: "bodyCharts" }, seen = {};
  for (const s of ["overview", "strength", "body", "review"]) seen[s] = await h.page.evaluate(async ([s, P]) => { location.hash = "#progress/" + s; await new Promise(r => setTimeout(r, 900)); const out = [];
    for (const [k, f] of Object.entries(P)) { const at = f === "strengthCard" ? window.__ev : window.__pg, was = at(f); window.__spy = (...a) => { out.push(k); return was(...a); }; at(f + " = window.__spy"); window.__was = was; window.__ev("render()"); at(f + " = window.__was"); } return out; }, [s, parts]);
  check("P a draw of Progress works out the open sub-tab only", ["overview", "strength", "body", "review"].every(s => seen[s].every(k => k === s)) && ["overview", "strength", "body"].every(s => seen[s].length), seen);
  const clock = await h.page.evaluate(() => { const el = document.createElement("b"); el.textContent = "0:01"; const n = el.firstChild; window.__el = el; window.__ev('putTxt(window.__el, "0:02")'); return el.textContent === "0:02" && el.firstChild === n; });
  check("T a clock keeps its text node", clock);
  check("no page errors", !h.errs.length, h.errs.slice(0, 3));
  await h.browser.close();
})();
