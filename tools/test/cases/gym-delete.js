// Me > Gyms: a gym can be deleted. It leaves the sheet, a second phone does not bring it back, and logged sets stay
const { open, check } = require("../lib.js");
const A = { id: "g1", name: "Iron Works", pts: [], has: {}, swaps: {} }, B = { id: "g2", name: "Holiday gym", pts: [], has: { "Hack squat": false }, swaps: {}, nt: { s: 4, n: "Two racks" } }, C = { id: "g3", name: "Garage", pts: [], has: {}, swaps: {} };
const NOW = "2026-12-21T09:00:00", set = o => ({ gymSkip: "2099-01-01", gymMain: "g1", ...o });
const list = h => h.page.evaluate(() => [...document.querySelectorAll(".gymrow .gmb")].map(e => e.querySelector("b").textContent + (/main/i.test(e.innerText) ? "" : "+")).join());   // + = not the main gym
const names = s => (s.read("Gyms!A2:H60") || []).filter(r => r && r[0]).map(r => [r[1], r[7] || ""].join("|")).join();
const click = (h, q) => h.page.evaluate(q => document.querySelector(q).click(), q), openRow = (h, id) => h.page.evaluate(id => { const b = document.querySelector(`.gmb[data-id="${id}"]`); if (b.getAttribute("aria-expanded") !== "true") b.click(); }, id);
const del = async (h, id) => { await openRow(h, id); await click(h, "[data-act=gymdel]"); await click(h, "[data-act=gymdelgo]"); await h.ev("(gymDropGo(), 0)"); };   // gymDropGo: do not wait for the 9 seconds of Undo
(async () => {
  const one = await open({ now: NOW, hash: "#me/gyms", token: true, sheet: true, settings: set({ gyms: [A, B, C], gymAt: { id: "g2", day: "2026-12-20", until: "2027-01-03" } }) });
  const S = one.sheet; await one.page.waitForTimeout(3500);
  check("every gym but the main one can be deleted", await list(one) === "Iron Works,Holiday gym+,Garage+", await list(one));
  check("the sheet has the three gyms", /^Iron Works\|.*,Holiday gym\|.*Two racks.*,Garage\|/.test(names(S)), names(S));
  const two = await open({ now: NOW, hash: "#me/gyms", token: true, sheet: S, settings: { gymSkip: "2099-01-01" } }); await two.page.waitForTimeout(3500);
  check("a second phone has them too", await two.ev("gyms().length") === 3, await list(two));
  const n0 = await one.ev("JSON.stringify(D.log)");
  await openRow(one, "g1"); check("the main gym has no Delete while there are others", await one.page.evaluate(() => !document.querySelector("[data-act=gymdel]") && document.querySelectorAll(".gymrow.on").length === 1));
  await openRow(one, "g2"); await click(one, "[data-act=gymdel]"); const q = await one.page.evaluate(() => document.querySelector(".gmq").innerText);
  check("Delete asks first, and says what goes and what stays", /Delete Holiday gym\?/.test(q) && /place, kit, swaps and notes go/.test(q) && /sets you logged there stay/.test(q), q);
  await click(one, "[data-act=gymkeep]"); check("Keep it: the gym and its buttons are back", await one.ev("gyms().length") === 3 && await one.page.evaluate(() => !document.querySelector(".gmq") && document.activeElement.dataset.act === "gymdel"));
  await click(one, "[data-act=gymdel]"); await click(one, "[data-act=gymdelgo]"); check("after Delete the row is gone and Undo shows, nothing is saved yet", await list(one) === "Iron Works,Garage+" && /Holiday gym deleted/.test(await one.page.evaluate(() => document.querySelector("#swtoast").innerText)) && await one.ev("gymGone().length") === 0);
  await click(one, "[data-act=gymback]"); check("Undo brings the gym back, open, with its notes", await list(one) === "Iron Works,Holiday gym+,Garage+" && /Two racks/.test(await one.page.evaluate(() => document.querySelector(".gymrow.on").innerText)) && await one.page.evaluate(() => !document.querySelector("#swtoast")));
  await one.page.waitForTimeout(500); await click(one, "[data-act=gymdel]"); await click(one, "[data-act=gymdelgo]"); await one.ev("(location.hash = '#today', 0)"); await one.page.waitForTimeout(600);
  check("a new page ends Undo and deletes the gym", await one.ev("gymGone().join()") === "g2" && await one.page.evaluate(() => !document.querySelector("#swtoast [data-act=gymback]"))); await one.ev("(location.hash = '#me/gyms', 0)");
  await one.page.waitForTimeout(3500);
  check("the gym is gone from the list", await list(one) === "Iron Works,Garage+", await list(one));
  check("the trip there ends: the app is back at the main gym", await one.ev("gymNow().id") === "g1");
  check("the sheet has two gyms, and the notes did not move to another gym", names(S).startsWith("Iron Works|") && /,Garage\|/.test(names(S)) && !/Holiday|Two racks/.test(names(S)) && !(S.read("Gyms!A2:H60")[3] || []).some(Boolean), S.read("Gyms!A2:H60"));
  check("the log did not change", await one.ev("JSON.stringify(D.log)") === n0);
  // the other phone still had the gym; it changes a gym before and after it hears of it
  await two.ev(`(async () => { gyms().find(g => g.id === "g3").nt = { s: 5 }; saveSettings(); await refresh(true, false); })()`); await two.page.waitForTimeout(4000);
  await one.ev("refresh(true, false)"); await one.page.waitForTimeout(3500);
  check("a second phone does not bring it back", !/Holiday/.test(names(S)) && !/Holiday/.test(await list(one)) && !/Holiday/.test(await list(two)), [names(S), await list(one), await list(two)]);
  check("its own change is kept", /Garage\|.*5/.test(names(S)) && await one.ev(`gymBy("g3").nt.s`) === 5, names(S));
  await one.page.evaluate(() => { document.querySelector("#meGym").value = "Holiday gym"; document.querySelector("[data-act=gymaddme]").click(); }); await one.page.waitForTimeout(3500);
  check("a gym with the same name can be added again", await list(one) === "Iron Works,Garage+,Holiday gym+" && /Holiday gym\|/.test(names(S)) && !/Two racks/.test(names(S)), [await list(one), names(S)]);
  check("no page errors", !one.errs.length && !two.errs.length, [one.errs, two.errs]);
  await one.browser.close(); await two.browser.close();
  // two phones that do not know of each other's change yet
  const pair = async () => { const a = await open({ now: NOW, hash: "#me/gyms", token: true, sheet: true, settings: set({ gyms: [A, B, C] }) }); await a.page.waitForTimeout(3500);
    const b = await open({ now: NOW, hash: "#me/gyms", token: true, sheet: a.sheet, settings: { gymSkip: "2099-01-01" } }); await b.page.waitForTimeout(3500); return [a, b]; };
  const both = async (a, b) => { for (let i = 0; i < 2; i++) for (const p of [b, a]) { await p.ev("refresh(true, false)"); await p.page.waitForTimeout(3500); } };
  let [a, b] = await pair();
  await a.ev(`(localStorage.setItem("gl.cgpass", '{"g2":1}'), 0)`); await del(a, "g2"); await a.page.waitForTimeout(3500);
  check("the place, the notes and the entry pass of the gym leave this phone", await a.page.evaluate(() => !/g2/.test(localStorage["gl.cgpass"]) && !/Holiday|Two racks/.test(JSON.stringify(JSON.parse(localStorage["gl.settings"]).gyms))));
  await b.ev(`(localStorage.setItem("gl.cgpass", '{"g2":1}'), 0)`); await b.ev("refresh(true, false)"); await b.page.waitForTimeout(3500);
  check("they leave the second phone too", await b.page.evaluate(() => !/g2/.test(localStorage["gl.cgpass"]) && !/Holiday|Two racks/.test(JSON.stringify(JSON.parse(localStorage["gl.settings"]).gyms))));
  await b.ev(`(addGym("New B", null), 0)`); await b.page.waitForTimeout(3500);
  await a.ev(`(gymBy("g1").nt = { s: 3 }, saveSettings(), 0)`); await a.page.waitForTimeout(3500);
  check("a change after a deletion does not take out a gym that the other phone added", /New B/.test(names(a.sheet)), names(a.sheet));
  await b.ev(`(addGym("New C", null), 0)`); await b.page.waitForTimeout(3500); await del(a, "g3"); await a.page.waitForTimeout(4500); await both(a, b);
  check("nor does the next deletion", await list(a) === "Iron Works,New B+,New C+" && await list(b) === await list(a) && !/Garage/.test(names(a.sheet)) && /New B.*New C/.test(names(a.sheet)), [names(a.sheet), await list(a), await list(b)]);
  await a.browser.close(); await b.browser.close();
  [a, b] = await pair();
  await del(a, "g2"); await a.page.waitForTimeout(3500); await del(b, "g3"); await b.page.waitForTimeout(4500); await both(a, b);
  check("a deletion on each phone: both gyms stay deleted", await list(a) === "Iron Works" && await list(b) === "Iron Works" && names(a.sheet).startsWith("Iron Works|") && !/Garage|Holiday/.test(names(a.sheet)), [names(a.sheet), await list(a), await list(b)]);
  check("no page errors on both", !a.errs.length && !b.errs.length, [a.errs, b.errs]);
  await a.browser.close(); await b.browser.close();
  // Google does not answer the question about the columns: the rows wait, so no note moves to another gym
  [a, b] = await pair(); await b.ev(`(gymBy("g3").nt = { s: 5, n: "Side door" }, saveSettings(), 0)`); await b.page.waitForTimeout(3500); await a.ev("refresh(true, false)"); await a.page.waitForTimeout(3500);
  const S2 = a.sheet, h0 = S2.handle.bind(S2); S2.handle = (m, u, d) => m === "GET" && /\/spreadsheets\/[^/:?]+(\?|$)/.test(u) ? { status: 503, body: { error: { message: "unavailable" } } } : h0(m, u, d);
  await a.ev(`(localStorage.removeItem("gl.gymH"), 0)`); await del(a, "g2"); await a.page.waitForTimeout(5000); S2.handle = h0; await both(a, b);
  check("a failed answer from Google in a deletion loses no note", /^Iron Works\|[^,]*,Garage\|.*Side door/.test(names(S2)) && await b.ev(`gymBy("g3").nt.n`) === "Side door", names(S2));
  // offline, the second phone makes a gym the main one that the first phone deletes; and a row was cleared by hand
  b.state.mode = "offline"; await b.ev(`(settings.gymMain = "g3", saveSettings(), 0)`); await b.page.waitForTimeout(1000);
  S2.write("Gyms!A4:H4", S2.read("Gyms!A3:H3")); S2.write("Gyms!A3:H3", [["", "", "", "", "", "", "", ""]]);
  await del(a, "g3"); await a.page.waitForTimeout(4500); b.state.mode = "ok"; await both(a, b);
  check("a deleted gym is never the main gym", await a.ev("gymNow().id") === "g1" && await b.ev("gymNow().id") === "g1", [await a.ev("settings.gymMain"), await b.ev("settings.gymMain")]);
  check("a deleted gym leaves the sheet, also below an empty row", names(S2).split("|")[0] === "Iron Works" && !/Garage/.test(names(S2)), names(S2));
  await a.browser.close(); await b.browser.close();
  // the only gym is deleted while a second phone, offline, adds one
  a = await open({ now: NOW, hash: "#me/gyms", token: true, sheet: true, settings: set({ gyms: [A] }) }); await a.page.waitForTimeout(3500);
  b = await open({ now: NOW, hash: "#me/gyms", token: true, sheet: a.sheet, settings: { gymSkip: "2099-01-01" } }); await b.page.waitForTimeout(3500);
  b.state.mode = "offline"; await b.ev(`(addGym("New X", null), 0)`); await b.page.waitForTimeout(1000); await del(a, "g1"); await a.page.waitForTimeout(4500); b.state.mode = "ok"; await both(a, b);
  check("the gym that is left becomes the main one", await a.ev("(gymNow() || {}).name") === "New X" && await b.ev("(gymNow() || {}).name") === "New X", [await list(a), await list(b)]);
  await a.browser.close(); await b.browser.close();
  // the only gym
  const h = await open({ now: NOW, hash: "#me/gyms", token: true, sheet: true, settings: set({ gyms: [A] }) }); await h.page.waitForTimeout(3000);
  await del(h, "g1"); await h.page.waitForTimeout(3500);
  check("the only gym can be deleted", await h.ev("gyms().length") === 0 && names(h.sheet) === "" && /No gym yet/.test(await h.page.evaluate(() => document.querySelector("#ms-gyms").innerText)), names(h.sheet));
  await h.page.evaluate(() => { document.querySelector("#meGym").value = "New place"; document.querySelector("[data-act=gymaddme]").click(); }); await h.page.waitForTimeout(3000);
  check("the next gym is the main one", await h.ev("gymNow().name") === "New place" && /New place/.test(names(h.sheet)));
  check("no page errors with no gym", !h.errs.length, h.errs); await h.browser.close();
})();
