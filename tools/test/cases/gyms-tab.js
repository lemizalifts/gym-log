/* B2: gyms are kept in a "Gyms" tab of the sheet, Me > Gyms lists them, and location can be turned on again. */
const { open, check } = require("../lib.js");
const fs = require("fs"), path = require("path");
// the harness fails every read; this lets one test answer the Gyms read
const withGyms = async (h, rows, status) => { await h.page.context().route(/sheets\.googleapis\.com.*batchGet.*Gyms/, r => status ? r.fulfill({ status, contentType: "application/json", body: JSON.stringify({ error: { message: "Unable to parse range" } }) }) : r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ valueRanges: [{ values: rows }] }) })); };
const G1 = { id: "g1", name: "Iron Works", pts: [{ lat: 51.5, lon: -0.1 }], has: { "Hack squat": false }, swaps: { "Hack squat": "Leg press" } };
(async () => {
  // 1. this phone has a gym, the sheet has no tab: the tab is made and the gym is written
  let h = await open({ now: "2026-12-21T09:00:00", hash: "#me/gyms", token: true, settings: { gyms: [G1], gymMain: "g1", gymSkip: "2099-01-01" } });
  await withGyms(h, [], 400); await h.ev("loadGyms()"); await h.page.waitForTimeout(2200);
  let w = h.writes.join("\n"); check("no Gyms tab: the app makes it", /addSheet/.test(w) && /"title":"Gyms"/.test(w), w.slice(0, 200));
  check("the gym is written as one row", /Gyms!A2:G2/.test(w) && /Iron Works/.test(w) && /51\.5,-0\.1/.test(w) && /Hack squat/.test(w), (w.match(/Gyms!A2[^\]]{0,300}/) || [""])[0]);
  let t = await h.page.evaluate(() => (document.querySelector("#ms-gyms") || {}).innerText || ""); check("Me > Gyms lists it with the map link", /Iron Works/.test(t) && /Main/i.test(t) && await h.page.evaluate(() => !!document.querySelector("#ms-gyms .gymrow.on a[href*='query=51.5,-0.1']")), t.replace(/\s+/g, " ").slice(0, 300));
  check("no page errors", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
  // 2. a new phone with no gyms: they come from the sheet
  h = await open({ now: "2026-12-21T09:00:00", hash: "#me/gyms", token: true, settings: { gymSkip: "2099-01-01" } });
  await withGyms(h, [["g1", "Iron Works", "1", "51.5,-0.1; 51.5001,-0.1002", JSON.stringify(G1.has), JSON.stringify(G1.swaps), "2026-12-20T10:00:00.000Z"], ["g2", "Hotel gym", "", "", "{}", "{}", "2026-12-19T10:00:00.000Z"]]);
  await h.ev("loadGyms()"); await h.page.waitForTimeout(1800);
  const g = await h.ev("({ n: gyms().length, main: settings.gymMain, pts: gyms()[0].pts.length, swap: gyms()[0].swaps['Hack squat'], name2: gyms()[1].name })");
  check("a new phone takes the gyms from the sheet", g.n === 2 && g.main === "g1" && g.pts === 2 && g.swap === "Leg press" && g.name2 === "Hotel gym", g);
  check("nothing is written back when nothing changed", !h.writes.some(x => /Gyms!A2/.test(x)), h.writes.length);
  await h.page.evaluate(() => { document.querySelector("#meGym").value = "Garage"; document.querySelector("[data-act=gymaddme]").click(); }); await h.page.waitForTimeout(1800);
  w = h.writes.join("\n"); check("a gym added in Me goes to the sheet", /Gyms!A2:G4/.test(w) && /Garage/.test(w) && await h.ev("gyms().length") === 3, (w.match(/Gyms!A2[^\]]{0,200}/) || [""])[0]);
  await h.browser.close();
  // 3. the newer side wins for each gym
  h = await open({ now: "2026-12-21T09:00:00", hash: "#me/gyms", token: true, settings: { gyms: [Object.assign({}, G1, { upd: "2026-12-01T00:00:00.000Z" })], gymMain: "g1", gymSkip: "2099-01-01" }, ls: { "gl.gymSnap": { g1: JSON.stringify(["Iron Works", G1.pts, G1.has, G1.swaps, true]) } } });
  await withGyms(h, [["g1", "Iron Works Gym", "1", "51.5,-0.1", JSON.stringify(G1.has), JSON.stringify(G1.swaps), "2026-12-10T00:00:00.000Z"]]); await h.ev("loadGyms()"); await h.page.waitForTimeout(600);
  check("a newer row in the sheet wins", await h.ev("gyms()[0].name") === "Iron Works Gym"); await h.browser.close();
  // 4. location: off, then turned on; and the blocked text
  h = await open({ now: "2026-12-21T09:00:00", hash: "#me/gyms", token: true, settings: { gyms: [{ id: "g1", name: "Iron Works", pts: [], has: {}, swaps: {} }], gymMain: "g1", gymSkip: "2099-01-01" } });
  await h.page.waitForTimeout(400); t = await h.page.evaluate(() => document.querySelector("#ms-gyms").innerText.replace(/\s+/g, " "));
  check("location off: a button to turn it on, and the gym has no place", /Location/.test(t) && /Turn on/i.test(t) && /No place saved/.test(t), t.slice(0, 260));
  // the test origin is not https, so the browser gives no location: stand in for the phone's answer
  await h.page.evaluate(() => { Object.defineProperty(navigator, "geolocation", { configurable: true, value: { getCurrentPosition: ok => ok({ coords: { latitude: 53.48, longitude: -2.24 } }) } }); Object.defineProperty(navigator, "permissions", { configurable: true, value: { query: async () => ({ state: "granted" }) } }); });
  await h.page.evaluate(() => document.querySelector("[data-act=gymloc]").click()); await h.page.waitForTimeout(900);
  t = await h.page.evaluate(() => document.querySelector("#ms-gyms").innerText.replace(/\s+/g, " ")); check("after the tap location is on", await h.ev("geoOn()") === true && /Location .*On/i.test(t), t.slice(0, 200));
  await h.page.evaluate(() => document.querySelector("[data-act=gymhere]").click()); await h.page.waitForTimeout(900);
  const p = await h.ev("gyms()[0].pts"); check("I am here now saves the place", p.length === 1 && p[0].lat === 53.48 && p[0].lon === -2.24, p);
  await h.ev(`geoSt = "blocked"; render()`); await h.page.waitForTimeout(200); t = await h.page.evaluate(() => document.querySelector("#ms-gyms").innerText.replace(/\s+/g, " "));
  check("blocked: the row says where to allow it, with Try again", /Blocked/i.test(t) && /Your browser blocks it/.test(t) && /Try again/i.test(t), t.slice(0, 300));
  check("no page errors", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
  check("privacy page names the Gyms tab", /"Gyms" tab of your own Google Sheet/.test(fs.readFileSync(path.join(__dirname, "../../../privacy.html"), "utf8")));
})();
