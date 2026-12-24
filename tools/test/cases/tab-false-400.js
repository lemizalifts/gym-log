// #559 (monkey seed 108): Google answered "add the tab" with a 400 for another reason, the app read it as "the tab is there",
// and its writes to a tab that does not exist waited in the queue. Only "already exists" is proof of a tab.
const { open, check } = require("../lib.js");
const head = { "access-control-allow-origin": "*" }, bad = m => ({ status: 400, headers: head, contentType: "application/json", body: JSON.stringify({ error: { message: m } }) });
const TABS = [["Gyms", "loadGyms()", /Gyms!A[12]/], ["App settings", "loadSettingsTab()", /'App settings'!A/]];
const count = (w, re) => w.filter(x => re.test(x)).length;
(async () => {
  for (const [tab, load, row] of TABS) for (const msg of ["Internal error encountered.", `Invalid requests[0].addSheet: A sheet with the name "${tab}" already exists. Please enter another name.`]) {
    const there = /already exists/.test(msg); let no = true; const adds = () => count(h.writes, new RegExp(`addSheet.*"${tab}"`));
    const h = await open({ now: "2026-12-21T09:00:00", hash: "#me/gyms", token: true, settings: { gyms: [{ id: "g1", name: "Iron Works", pts: [], has: {}, swaps: {} }], gymMain: "g1", gymSkip: "2099-01-01" } });
    await h.page.context().route(/sheets\.googleapis\.com/, r => { const q = r.request(), u = decodeURIComponent(q.url()).replace(/\+/g, " ");
      if (q.method() === "GET" && u.includes(tab)) return r.fulfill(bad("Unable to parse range: " + tab));
      if (no && /addSheet/.test(q.postData() || "") && q.postData().includes(`"${tab}"`)) { h.writes.push(q.postData()); return r.fulfill(bad(msg)); } return r.fallback(); });
    await h.ev(tab === "Gyms" ? "gymTab = undefined" : "setTab = undefined"); await h.ev(load);
    for (let i = 0; i < 60 && !adds(); i++) await h.page.waitForTimeout(100); await h.page.waitForTimeout(700);
    const first = count(h.writes, row); no = false; await h.ev(load);
    for (let i = 0; i < 60 && !count(h.writes, row); i++) await h.page.waitForTimeout(100);
    const r = { adds: adds(), first, last: count(h.writes, row), errs: h.errs.slice(0, 2) };
    check(there ? `${tab}: the tab is already there: the rows go to it` : `${tab}: another 400: no row goes to a missing tab, and the next read makes the tab and writes the rows`, r.adds >= (there ? 1 : 2) && (there ? r.first > 0 : r.first === 0) && r.last > 0 && !r.errs.length, r);
    await h.browser.close();
  }
})();
