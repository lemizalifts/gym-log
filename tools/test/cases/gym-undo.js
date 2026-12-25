// Me > Gyms: the 9 seconds between "Delete gym" and the real deletion, and "I am here"
const { open, check } = require("../lib.js");
const gym = (id, name) => ({ id, name, pts: [], has: {}, swaps: {} }), G3 = () => [gym("g1", "Iron Works"), gym("g2", "Holiday gym"), gym("g3", "Garage")], NOW = "2026-12-21T09:00:00";
const start = async (gyms, o = {}) => { const h = await open({ now: NOW, hash: "#me/gyms", settings: { gymSkip: "2099-01-01", gymMain: "g1", gyms, ...o } }); await h.page.waitForTimeout(700); return h; };
const click = async (h, q) => { await h.page.evaluate(q => document.querySelector(q).click(), q); await h.page.waitForTimeout(250); };
const openRow = (h, id) => h.page.evaluate(id => { const b = document.querySelector(`.gmb[data-id="${id}"]`); if (b.getAttribute("aria-expanded") !== "true") b.click(); }, id);
const del = async (h, id) => { await openRow(h, id); await click(h, "[data-act=gymdel]"); await click(h, "[data-act=gymdelgo]"); };
const list = h => h.page.evaluate(() => [...document.querySelectorAll(".gmb b")].map(e => e.textContent).join()), end = h => h.ev("(gymDropGo(), 0)");
const add = async (h, name) => { await h.page.fill("#meGym", name); await click(h, "[data-act=gymaddme]"); };
const go = async (h, to) => { await h.ev(`(location.hash = "${to}", 0)`); await h.page.waitForTimeout(700); };
const T = [async () => {
  const h = await start(G3(), { name: "Real" }), saved = () => h.page.evaluate(() => { const s = JSON.parse(localStorage["gl.settings"]); return [s.name, s.gyms.length, (s.gymDel || []).length].join(); }), was = await saved();
  await h.ev("(startPractice(), 0)"); await h.page.waitForTimeout(600); await go(h, "#me/gyms"); await h.ev('(settings.name = "Practice", saveSettings(), 0)');
  await del(h, "g2"); await h.page.evaluate(() => document.querySelector("[data-act=pracend]").click()); await h.page.waitForTimeout(1500);
  check("End practice in the 9 seconds leaves the real settings and gyms as they were", was === "Real,3,0" && await saved() === was, [was, await saved()]); await h.browser.close();
}, async () => {
  const h = await start(G3()); await del(h, "g2"); check("after Delete the focus is on Undo", await h.page.evaluate(() => document.activeElement.dataset.act === "gymback"));
  await h.page.click("#meGym"); await h.page.keyboard.type("My new gy"); await end(h);
  check("the end of the 9 seconds does not empty the box they type in", await h.page.evaluate(() => document.activeElement.id === "meGym" && document.activeElement.value === "My new gy") && await h.ev("gyms().length") === 2);
  await h.page.fill("#meGym", ""); await del(h, "g3"); await add(h, "Garage"); await end(h); check("the same name added again in the 9 seconds stays", await list(h) === "Iron Works,Garage" && await h.ev("gyms().length") === 2, await list(h));
  await openRow(h, await h.ev("gyms()[1].id")); await click(h, "[data-act=gymdel]"); await go(h, "#today"); await go(h, "#me/gyms"); check("an open delete question closes when they leave the page", await h.page.evaluate(() => !document.querySelector(".gmq"))); await h.browser.close();
}, async () => {
  const h = await start([gym("g1", "Iron Works")]); await del(h, "g1"); await add(h, "New place"); await end(h);
  check("the only gym deleted, then a new one: the new one is the main gym", await h.ev("gyms().length === 1 && gymNow() && gymNow().name") === "New place"); await h.browser.close();
}, async () => {
  const h = await start(G3(), { gymAt: { id: "g3", day: "2026-12-10", until: null } }); await openRow(h, "g1"); await click(h, "[data-act=gymhere]"); await h.page.waitForTimeout(500);
  check("I am here at the main gym sets it for today", await h.ev("settings.gymAt.id + settings.gymAt.day") === "g12026-12-21", await h.ev("settings.gymAt"));
  await h.ev('(settings.gymAt = { id: "g2", day: "2026-12-20", until: "2027-01-03" }, render(), 0)'); await openRow(h, "g2"); await click(h, "[data-act=gymhere]"); await h.page.waitForTimeout(500);
  check("I am here on a trip keeps the end of the trip", await h.ev("settings.gymAt.until") === "2027-01-03"); await h.browser.close();
}, async () => {   // the picture of an entry pass is on this phone only (IndexedDB), and practice has no copy of it
  const kv = (h, put) => h.page.evaluate(put => new Promise(ok => { const r = indexedDB.open("gymnut", 1); r.onupgradeneeded = () => r.result.createObjectStore("kv"); r.onsuccess = () => { const t = r.result.transaction("kv", "readwrite"), o = t.objectStore("kv"); if (put) o.put(new Blob(["x"]), "cgpass:g2"); const q = o.getAllKeys(); t.oncomplete = () => { r.result.close(); ok(q.result.join()); }; }; }), put);
  const h = await start(G3()); await h.page.evaluate(() => { localStorage["gl.cgpass"] = '{"g2":1}'; }); const was = await kv(h, true);
  await h.ev("(startPractice(), 0)"); await go(h, "#me/gyms"); await h.ev('cgLoad().then(c => c.passDel("g2")).then(() => 0)'); await del(h, "g2"); await go(h, "#today"); await h.ev("(endPractice(), 0)").catch(() => {}); await h.page.waitForTimeout(1500);
  check("a pass removed or a gym deleted in practice keeps the real entry pass", /cgpass:g2/.test(was) && await kv(h) === was, [was, await kv(h)]);
  await go(h, "#me/gyms"); await del(h, "g2"); await h.page.click("#meGym"); await h.page.keyboard.type("My new gy"); await end(h); await h.page.waitForTimeout(900);
  check("a real deletion removes the pass, and the typed text stays", !/cgpass:g2/.test(await kv(h)) && await h.page.evaluate(() => document.activeElement.id + document.activeElement.value) === "meGymMy new gy");
  await h.page.evaluate(() => document.activeElement.blur()); await h.ev("(render(), 0)"); check("a redraw keeps a half typed name", await h.page.inputValue("#meGym") === "My new gy");
  await click(h, "[data-act=gymaddme]"); check("Add empties the box", await h.page.inputValue("#meGym") === "" && /My new gy/i.test(await list(h)), await list(h)); await h.browser.close();
}, async () => {   // the preview as a new user: Exit in the 9 seconds
  const h = await open({ now: NOW, hash: "#me/gyms", settings: { gymSkip: "2099-01-01", name: "Preview", gyms: G3(), gymMain: "g1" }, ls: { "gl.preview": true } }); await h.page.waitForTimeout(700);
  await h.page.evaluate(g => { localStorage["glpreview.backup"] = JSON.stringify({ "gl.settings": JSON.stringify({ name: "Real", gyms: g, gymMain: "g1" }), "gl.onboarded": "true" }); }, G3());
  await del(h, "g2"); await h.page.evaluate(() => document.querySelector("[data-act=pvexit]").click()); await h.page.waitForTimeout(1800);
  const s = await h.page.evaluate(() => { const s = JSON.parse(localStorage["gl.settings"]); return [s.name, s.gyms.length, (s.gymDel || []).length].join(); }); check("Exit of the preview in the 9 seconds gives the real settings back", s === "Real,3,0", s); await h.browser.close();
}, async () => {   // the preview opened in the 9 seconds with a slow reload: the timers of the real deletion still run
  let hold = false; const h = await open({ now: NOW, hash: "#me/gyms", token: true, sheet: true, settings: { gymSkip: "2099-01-01", gymMain: "g1", name: "Real", gyms: G3() }, route: p => p.route(u => u.hostname === "gn.test" && u.pathname === "/", async r => { if (hold) await new Promise(x => setTimeout(x, 3500)); return r.fallback(); }) });
  await h.page.waitForTimeout(4000); await del(h, "g2"); hold = true; await h.ev("(previewStart(), 0)"); await h.page.waitForTimeout(5500); hold = false;
  const s = await h.page.evaluate(() => [localStorage["gl.preview"], JSON.parse(localStorage["gl.settings"] || "{}").name || "", /Real/.test(localStorage["glpreview.backup"] || "")].join());
  check("the preview starts empty, and the backup keeps the real settings", s === "true,,true", s); await h.browser.close();
}, async () => {   // End practice with a slow reload: the timers of the practice change still run
  let hold = false; const h = await open({ now: NOW, hash: "#me/gyms", token: true, sheet: true, settings: { gymSkip: "2099-01-01", gymMain: "g1", name: "Real", gyms: G3() }, route: p => p.route(u => u.hostname === "gn.test" && u.pathname === "/", async r => { if (hold) await new Promise(x => setTimeout(x, 3500)); return r.fallback(); }) });
  await h.page.waitForTimeout(4000); const sheet = () => (h.sheet.read("Gyms!A2:H60") || []).filter(r => r && r[0]).map(r => r[1]).join(), was = sheet();
  await h.ev("(startPractice(), 0)"); await go(h, "#me/gyms"); await del(h, "g2"); await go(h, "#today"); hold = true; await h.page.evaluate(() => document.querySelector("[data-act=pracend]").click()); await h.page.waitForTimeout(8500);
  check("End practice with a slow reload sends nothing of the practice", was === "Iron Works,Holiday gym,Garage" && sheet() === was && await h.ev("gyms().length + settings.name") === "3Real", [was, sheet()]); await h.browser.close();
}, async () => {
  const h = await open({ now: NOW, hash: "#me/gyms", vp: [320, 568], settings: { gymSkip: "2099-01-01", gymMain: "g1", gyms: G3() } }); await h.page.waitForTimeout(700); await openRow(h, "g3"); await click(h, "[data-act=gymdel]");
  check("320 x 568: both answers can be tapped", await h.page.evaluate(() => [...document.querySelectorAll(".gmq button")].every(b => { const r = b.getBoundingClientRect(); return b.contains(document.elementFromPoint(r.x + r.width / 2, r.bottom - 4)); }))); await h.browser.close();
}];
const lane = async () => { while (T.length) await T.shift()(); };
Promise.all([lane(), lane(), lane()]).catch(e => { console.log("FAIL " + e.message); process.exit(1); });
