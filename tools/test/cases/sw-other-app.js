/* A second app on the same site (lemizalifts.github.io/<other app>/) shares the browser's cache storage with this app.
   A gym app update, and the "Update" button, must delete only the gym app's own old copies (every one was named
   gymnut-v<number>), never the other app's offline copy. Real sw.js on a real local server (lib.js blocks workers).
   Run: node tools/test/cases/sw-other-app.js */
const { chromium } = require("../no-net.js"); const http = require("http"), fs = require("fs"), path = require("path");
const REPO = path.resolve(__dirname, "..", "..", ".."), SEED = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "seed.json")));
const TYPES = { ".html": "text/html", ".js": "application/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".woff2": "font/woff2", ".webmanifest": "application/json" };
const check = (name, ok, extra) => { console.log((ok ? "PASS " : "FAIL ") + name + (extra !== undefined ? "  " + JSON.stringify(extra) : "")); if (!ok) process.exitCode = 1; };
let next = false;   // true = a newer version of the app is live (a new cache name in sw.js)
const server = http.createServer((q, r) => {
  const p = decodeURIComponent(new URL(q.url, "http://x").pathname), f = path.join(REPO, p === "/" ? "index.html" : p);
  if (!f.startsWith(REPO) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
  let body = fs.readFileSync(f); if (p === "/sw.js" && next) body = body.toString().replace(/const CACHE = "gymnut-v\d+"/, 'const CACHE = "gymnut-v99999"');
  r.writeHead(200, { "Content-Type": TYPES[path.extname(f)] || "application/octet-stream", "Cache-Control": "no-store" }); r.end(body);
});
const OTHER = ["kitchen-v1", "gymnut-kitchen-v3", "workbox-precache-v2", "gymnut-vfoo"], OLD = ["gymnut-v1", "gymnut-v291"];
(async () => {
  await new Promise(ok => server.listen(0, ok)); const BASE = "http://localhost:" + server.address().port + "/";
  const browser = await chromium.launch({ local: true }), ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.route(u => !/^http:\/\/localhost/.test(u.href), r => r.abort());
  await ctx.addInitScript(o => { if (!localStorage.getItem("gl.settings")) for (const k in o) localStorage.setItem(k, JSON.stringify(o[k])); },
    { "gl.cache": SEED, "gl.settings": { sheetId: "x", sheetMode: "linked", sound: false, haptics: false, ageOk: { band: "adult", guardian: false, at: "2026-12-18" } }, "gl.onboarded": true, "gl.dobAsked": 1, "gl.guides": { today: 1, train: 1, progress: 1, plan: 1 } });
  const page = await ctx.newPage(); await page.goto(BASE + "#today"); await page.evaluate(() => navigator.serviceWorker.ready); await page.waitForTimeout(800);
  const now = (fs.readFileSync(path.join(REPO, "sw.js"), "utf8").match(/const CACHE = "(gymnut-v\d+)"/) || [])[1];
  const keys = () => page.evaluate(() => caches.keys()), kept = async n => page.evaluate(async n => !!(await (await caches.open(n)).match("/kitchen/app.js")), n);
  const put = names => page.evaluate(async names => { for (const n of names) await (await caches.open(n)).put("/kitchen/app.js", new Response("offline copy", { headers: { "Content-Type": "application/javascript" } })); }, names);
  await put([...OTHER, ...OLD]);
  check("before the update: this version's copy is there", (await keys()).includes(now), await keys());
  // a newer version goes live and takes over
  next = true; await page.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration(); await r.update(); });
  for (let i = 0; i < 60 && !(await keys()).includes("gymnut-v99999"); i++) await page.waitForTimeout(250);
  for (let i = 0; i < 40 && (await keys()).includes(now); i++) await page.waitForTimeout(250);
  await page.waitForTimeout(2000); await page.waitForLoadState("load");   // the page reloads itself when the new worker takes over
  let ks = await keys();
  check("a gym app update keeps the other app's offline copies", OTHER.every(n => ks.includes(n)) && (await Promise.all(OTHER.map(kept))).every(Boolean), ks);
  check("a gym app update still deletes every old gym copy", !ks.includes(now) && OLD.every(n => !ks.includes(n)) && ks.includes("gymnut-v99999"), ks);
  // the Update button in the app
  await put(OLD);
  await page.evaluate(() => { const b = document.createElement("button"); b.dataset.act = "update"; document.getElementById("view").append(b); b.click(); });
  await page.waitForTimeout(2500); await page.evaluate(() => navigator.serviceWorker.ready); ks = await keys();
  check("the Update button keeps the other app's offline copies", OTHER.every(n => ks.includes(n)), ks);
  check("the Update button deletes the old gym copies", OLD.every(n => !ks.includes(n)), ks);
  await page.reload(); await page.waitForTimeout(1200);
  check("the app opens after both", await page.evaluate(() => !!document.getElementById("tabs") && document.getElementById("view").innerText.trim().length > 20));
  await browser.close(); server.close();
})();
