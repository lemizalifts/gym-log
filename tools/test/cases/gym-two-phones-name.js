// Me > Gyms: phone A makes another gym the main one with no signal, while phone B deletes that gym and renames the first. Both end with the same gyms
const { open, check } = require("../lib.js");
const gym = (id, name) => ({ id, name, pts: [], has: {}, swaps: {} });
const dev = async (sheet, st) => { const h = await open({ now: "2026-12-21T09:00:00", hash: "#me/gyms", token: true, sheet: sheet || true, settings: { gymSkip: "2099-01-01", ...st } }); await h.page.waitForTimeout(3500); return h; };
const ref = async h => { await h.ev("(refresh(true, false), 0)"); await h.page.waitForTimeout(2500); };
const list = h => h.ev("settings.gymMain + ' ' + gyms().map(g => g.id + ':' + g.name).join()");
(async () => {
  const a = await dev(null, { gyms: [gym("g2", "Holiday"), gym("g3", "Garage")], gymMain: "g2" }), b = await dev(a.sheet, {});
  a.state.mode = "offline"; await b.ev("(gymUi.drop = 'g3', gymDropGo(), 0)"); await b.page.waitForTimeout(3000); b.state.mode = "offline";
  await a.ev("(settings.gymMain = 'g3', saveSettings(), 0)"); await a.page.waitForTimeout(2500);
  await b.ev("(gymBy('g2').name = 'New name', saveSettings(), 0)"); await b.page.waitForTimeout(2500);
  a.state.mode = b.state.mode = "ok"; for (let i = 0; i < 3; i++) for (const h of [a, b]) await ref(h);
  const r = [await list(a), await list(b)], row = (a.sheet.read("Gyms!A2:C60") || []).filter(x => x && x[0]).map(x => x.slice(0, 3).join("|")).join();
  check("both phones have the same gyms and main gym", r[0] === r[1] && /^g2 g2:/.test(r[0]), r);
  check("the sheet has the same name and marks the main gym", row === `g2|${r[0].split(":")[1]}|1`, row);
  check("no errors", !a.errs.length && !b.errs.length, [a.errs, b.errs]); await a.browser.close(); await b.browser.close();
})();
