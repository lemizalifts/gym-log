// Me > Gyms: a phone writes its whole list, so it can cover a row that the other phone added. The phone that has that gym writes it again
const { open, check } = require("../lib.js");
const gym = (id, name) => ({ id, name, pts: [], has: {}, swaps: {} });
const NOW = "2026-12-21T09:00:00", list = h => h.ev("gyms().map(g => g.name).sort().join()");
const rows = s => (s.read("Gyms!A2:H60") || []).map(r => (r || []).join("|")).join("\n");
const names = s => (s.read("Gyms!A2:H60") || []).filter(r => r && r[0]).map(r => r[1]).sort().join();
const add = async (h, n) => { await h.ev(`(addGym(${JSON.stringify(n)}, null), 0)`); await h.page.waitForTimeout(3500); };
(async () => {
  const pair = async () => { const a = await open({ now: NOW, hash: "#me/gyms", token: true, sheet: true, settings: { gymSkip: "2099-01-01", gymMain: "g1", gyms: [gym("g1", "Iron Works"), gym("g2", "Holiday gym"), gym("g3", "Garage")] } }); await a.page.waitForTimeout(3500);
    const b = await open({ now: NOW, hash: "#me/gyms", token: true, sheet: a.sheet, settings: { gymSkip: "2099-01-01" } }); await b.page.waitForTimeout(3500); return [a, b]; };
  const both = async (a, b) => { for (let i = 0; i < 2; i++) for (const p of [b, a]) { await p.ev("(refresh(true, false), 0)"); await p.page.waitForTimeout(3000); } };
  let [a, b] = await pair();
  await a.page.evaluate(() => ["[data-act=gymopen][data-id=g2]", "[data-act=gymdel]", "[data-act=gymdelgo]"].forEach(q => document.querySelector(q).click())); await a.ev("(gymDropGo(), 0)"); await a.page.waitForTimeout(3500); await add(a, "New D");
  await b.ev(`(gymBy("g3").nt = { s: 2 }, saveSettings(), 0)`); await b.page.waitForTimeout(4000);
  for (let i = 0; i < 2; i++) { await b.ev("(refresh(true, false), 0)"); await b.page.waitForTimeout(3000); }   // the other phone takes the deleted row out itself, so the first phone sees no other change
  await both(a, b);
  check("a gym added after a deletion is not lost when the other phone writes first", [names(a.sheet), await list(a), await list(b)].every(x => x === "Garage,Iron Works,New D"), [names(a.sheet), await list(a), await list(b)]);
  check("the change on the other phone is kept", await a.ev(`(gymBy("g3").nt || {}).s`) === 2);
  check("no page errors", !a.errs.length && !b.errs.length, [a.errs, b.errs]); await a.browser.close(); await b.browser.close();
  [a, b] = await pair();
  await add(a, "From A"); await add(b, "From B"); await both(a, b);
  check("two phones that each add a gym before they refresh keep both", [names(a.sheet), await list(a), await list(b)].every(x => x === "From A,From B,Garage,Holiday gym,Iron Works"), [names(a.sheet), await list(a), await list(b)]);
  await both(a, b); const w = rows(a.sheet); await both(a, b);
  check("and then the tab stays the same", rows(a.sheet) === w, rows(a.sheet));
  check("no page errors on both", !a.errs.length && !b.errs.length, [a.errs, b.errs]); await a.browser.close(); await b.browser.close();
  // the settings sync is turned off in switches.json: the phones do not share the list of deleted gyms, so the row must not go in and out for ever
  [a, b] = await pair(); for (const p of [a, b]) await p.ev("(SW_ON = { settingsSync: false }, 0)");
  await a.page.evaluate(() => ["[data-act=gymopen][data-id=g2]", "[data-act=gymdel]", "[data-act=gymdelgo]"].forEach(q => document.querySelector(q).click())); await a.ev("(gymDropGo(), 0)"); await a.page.waitForTimeout(3500);
  const seen = []; for (const p of [b, a, b]) { await p.ev("(refresh(true, false), 0)"); await p.page.waitForTimeout(3000); seen.push(names(a.sheet)); }
  check("without the settings sync a deleted gym stays out of the sheet", seen.every(x => x === "Garage,Iron Works"), seen); await a.browser.close(); await b.browser.close();
})();
