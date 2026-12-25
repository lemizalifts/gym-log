// Me hunt 22 Dec: location denied on one phone must not turn it off on the other phone of the same person.
const { open, check } = require("../lib.js"), F = require("../fakesheet.js");
const S = F.make(JSON.parse(JSON.stringify(require("../seed.json"))));
const dev = async () => { const h = await open({ now: "2026-12-21T09:00:00", hash: "#me", token: true, google: S.handler }); await h.page.waitForTimeout(2200); return h; };
const geo = (h, ok) => h.page.evaluate(ok => { Object.defineProperty(navigator, "permissions", { configurable: true, value: { query: async () => ({ state: ok ? "granted" : "denied" }) } });
  Object.defineProperty(navigator, "geolocation", { configurable: true, value: { getCurrentPosition: (a, b) => setTimeout(() => ok ? a({ coords: { latitude: 51.5, longitude: -0.12 } }) : b({ code: 1 }), 20) } }); }, ok);
const read = async h => { await h.ev(`meOpen.add("gyms"); geoSt = ""; render(); 1`); await h.page.waitForTimeout(500); return h.page.evaluate(() => document.querySelector('.f[data-k^="location gps"] .rk').textContent); };
const ask = async h => { await h.page.evaluate(() => document.querySelector("[data-act=gymloc]").click()); await h.page.waitForTimeout(3000); };
(async () => {
  const a = await dev(); await geo(a, true); await read(a); await ask(a); const a1 = await read(a);
  const b = await dev(); await geo(b, true); if (await read(b) !== "On") await ask(b); const b1 = await read(b);
  await geo(a, false); await read(a); await ask(a); const a2 = await read(a);
  await b.page.reload(); await b.page.waitForTimeout(2500); await geo(b, true); const b2 = await read(b);
  check("both phones have location on", a1 === "On" && b1 === "On", { a1, b1 });
  check("location denied on phone A leaves it on on phone B", a2 === "Blocked" && b2 === "On", { a2, b2 });
  check("no page errors", !a.errs.length && !b.errs.length, [...a.errs, ...b.errs]); await a.browser.close(); await b.browser.close();
})();
