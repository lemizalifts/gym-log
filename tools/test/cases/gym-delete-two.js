// Me > Gyms: gyms deleted while a second phone, or Google, is not up to date (split from gym-delete.js, two parts run at the same time)
const { open, check } = require("../lib.js");
const A = { id: "g1", name: "Iron Works", pts: [], has: {}, swaps: {} }, B = { id: "g2", name: "Holiday gym", pts: [], has: { "Hack squat": false }, swaps: {}, nt: { s: 4, n: "Two racks" } }, C = { id: "g3", name: "Garage", pts: [], has: {}, swaps: {} };
const NOW = "2026-12-21T09:00:00", set = o => ({ gymSkip: "2099-01-01", gymMain: "g1", ...o });
const list = h => h.page.evaluate(() => [...document.querySelectorAll(".gymrow .gmb")].map(e => e.querySelector("b").textContent + (/main/i.test(e.innerText) ? "" : "+")).join());   // + = not the main gym
const names = s => (s.read("Gyms!A2:H60") || []).filter(r => r && r[0]).map(r => [r[1], r[7] || ""].join("|")).join();
const click = (h, q) => h.page.evaluate(q => document.querySelector(q).click(), q), openRow = (h, id) => h.page.evaluate(id => { const b = document.querySelector(`.gmb[data-id="${id}"]`); if (b.getAttribute("aria-expanded") !== "true") b.click(); }, id);
const del = async (h, id) => { await openRow(h, id); await click(h, "[data-act=gymdel]"); await click(h, "[data-act=gymdelgo]"); await h.ev("(gymDropGo(), 0)"); };   // gymDropGo: do not wait for the 9 seconds of Undo
const pair = async () => { const a = await open({ now: NOW, hash: "#me/gyms", token: true, sheet: true, settings: set({ gyms: [A, B, C] }) }); await a.page.waitForTimeout(3500);
  const b = await open({ now: NOW, hash: "#me/gyms", token: true, sheet: a.sheet, settings: { gymSkip: "2099-01-01" } }); await b.page.waitForTimeout(3500); return [a, b]; };
const both = async (a, b) => { for (let i = 0; i < 2; i++) for (const p of [b, a]) { await p.ev("refresh(true, false)"); await p.page.waitForTimeout(3500); } };
const T = [async () => {
  const [a, b] = await pair();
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
}, async () => {
  const [a, b] = await pair();
  await del(a, "g2"); await a.page.waitForTimeout(3500); await del(b, "g3"); await b.page.waitForTimeout(4500); await both(a, b);
  check("a deletion on each phone: both gyms stay deleted", await list(a) === "Iron Works" && await list(b) === "Iron Works" && names(a.sheet).startsWith("Iron Works|") && !/Garage|Holiday/.test(names(a.sheet)), [names(a.sheet), await list(a), await list(b)]);
  check("no page errors on both", !a.errs.length && !b.errs.length, [a.errs, b.errs]);
  await a.browser.close(); await b.browser.close();
}, async () => {
  // Google does not answer the question about the columns: the rows wait, so no note moves to another gym
  const [a, b] = await pair(); await b.ev(`(gymBy("g3").nt = { s: 5, n: "Side door" }, saveSettings(), 0)`); await b.page.waitForTimeout(3500); await a.ev("refresh(true, false)"); await a.page.waitForTimeout(3500);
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
}, async () => {
  // the only gym is deleted while a second phone, offline, adds one
  const a = await open({ now: NOW, hash: "#me/gyms", token: true, sheet: true, settings: set({ gyms: [A] }) }); await a.page.waitForTimeout(3500);
  const b = await open({ now: NOW, hash: "#me/gyms", token: true, sheet: a.sheet, settings: { gymSkip: "2099-01-01" } }); await b.page.waitForTimeout(3500);
  b.state.mode = "offline"; await b.ev(`(addGym("New X", null), 0)`); await b.page.waitForTimeout(1000); await del(a, "g1"); await a.page.waitForTimeout(4500); b.state.mode = "ok"; await both(a, b);
  check("the gym that is left becomes the main one", await a.ev("(gymNow() || {}).name") === "New X" && await b.ev("(gymNow() || {}).name") === "New X", [await list(a), await list(b)]);
  await a.browser.close(); await b.browser.close();
}, async () => {
  // the only gym
  const h = await open({ now: NOW, hash: "#me/gyms", token: true, sheet: true, settings: set({ gyms: [A] }) }); await h.page.waitForTimeout(3000);
  await del(h, "g1"); await h.page.waitForTimeout(3500);
  check("the only gym can be deleted", await h.ev("gyms().length") === 0 && names(h.sheet) === "" && /No gym yet/.test(await h.page.evaluate(() => document.querySelector("#ms-gyms").innerText)), names(h.sheet));
  await h.page.evaluate(() => { document.querySelector("#meGym").value = "New place"; document.querySelector("[data-act=gymaddme]").click(); }); await h.page.waitForTimeout(3000);
  check("the next gym is the main one", await h.ev("gymNow().name") === "New place" && /New place/.test(names(h.sheet)));
  check("no page errors with no gym", !h.errs.length, h.errs); await h.browser.close();
}];
const lane = async () => { while (T.length) await T.shift()(); };
Promise.all([lane(), lane()]).catch(e => { console.log("FAIL " + e.message); process.exit(1); });
