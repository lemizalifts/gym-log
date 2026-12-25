// Me > Gyms: two phones that each chose their own main gym. Opening the app does not write the gyms again and again, and a new name made with no signal stays.
// Then: an older change that waited on one phone lands after a rename on the other. The sheet gets the new name back
const { open, check } = require("../lib.js");
const gym = (id, name) => ({ id, name, pts: [], has: {}, swaps: {} }), two = () => [gym("g1", "Iron"), gym("g2", "Holiday")];
const dev = async (sheet, st) => { const h = await open({ now: "2026-12-21T09:00:00", hash: "#me/gyms", token: true, sheet: sheet || true, settings: { gymSkip: "2099-01-01", ...st } }); await h.page.waitForTimeout(3500); return h; };
const ref = async h => { await h.ev("(refresh(true, false), 0)"); await h.page.waitForTimeout(2500); };
const name = (h, id) => h.ev(`gymBy('${id}').name`), wr = h => h.writes.filter(w => /Gyms!A2/.test(w)).length;
const row = h => ((h.sheet.read("Gyms!A2:C60") || []).find(x => x && x[0] === "g1") || [])[1];
(async () => {
  if (process.argv[2] !== "late") {
    const a = await dev(null, { gyms: two(), gymMain: "g1" }), b = await dev(a.sheet, { gyms: two(), gymMain: "g2" });
    await b.ev("(gymBy('g2').name = 'Edit', settings.gymMain = 'g2', saveSettings(), 0)"); await b.page.waitForTimeout(2500);
    for (let i = 0; i < 2; i++) for (const h of [a, b]) await ref(h);
    const n = wr(a) + wr(b); for (let i = 0; i < 2; i++) for (const h of [b, a]) await ref(h);
    check("only opening the app writes no gyms", wr(a) + wr(b) === n, [n, wr(a), wr(b)]);
    a.state.mode = "offline"; await a.ev("(gymBy('g1').name = 'A1', saveSettings(), 0)"); await a.page.waitForTimeout(6000); await ref(b);
    a.state.mode = "ok"; for (let i = 0; i < 3; i++) for (const h of [a, b]) await ref(h);
    const r = [await name(a, "g1"), await name(b, "g1"), row(a)]; check("a new name made with no signal stays on both phones and in the sheet", r.every(x => x === "A1"), r);
    check("no errors", !a.errs.length && !b.errs.length, [a.errs, b.errs]); await a.browser.close(); await b.browser.close(); }
  if (process.argv[2] !== "mains") {
    const a = await dev(null, { gyms: two(), gymMain: "g1" }), b = await dev(a.sheet, {});
    b.state.mode = "offline"; await b.ev("(gymBy('g2').name = 'B2', saveSettings(), 0)"); await b.page.waitForTimeout(6000);
    await a.ev("(gymBy('g1').name = 'A1', saveSettings(), 0)"); await a.page.waitForTimeout(3000);
    b.state.mode = "ok"; for (let i = 0; i < 4; i++) for (const h of [b, a]) await ref(h);
    const r = [await name(a, "g1"), await name(b, "g1"), row(a)]; check("an older write does not take the new name out of the sheet", r.every(x => x === "A1"), r);
    check("no errors", !a.errs.length && !b.errs.length, [a.errs, b.errs]); await a.browser.close(); await b.browser.close(); }
})();
