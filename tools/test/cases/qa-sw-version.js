// Service worker on a slow line after an update: index.html arrives new (app.js?v=NEW) but app.js is slow. The page must
// not run the old app.js from the cache (?v=OLD) with the new index.html. Served on localhost with service workers on.
const { check } = require("../lib.js"); const { chromium } = require("../no-net.js");
const fs = require("fs"), path = require("path"), http = require("http");
const REPO = path.resolve(__dirname, "..", "..", "..");
const TYPES = { ".html": "text/html", ".js": "application/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".woff2": "font/woff2", ".webmanifest": "application/json" };
(async () => {
  let ver = "OLD", slow = 0;
  const srv = http.createServer((q, s) => {
    const p = decodeURIComponent(new URL(q.url, "http://x").pathname), f = path.join(REPO, p === "/" ? "index.html" : p);
    if (!f.startsWith(REPO) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); return s.end(); }
    let body = fs.readFileSync(f);
    if (/index\.html$/.test(f)) body = Buffer.from(body.toString().replace(/\?v=[\d.]+/g, "?v=" + ver));
    if (p === "/app.js") body = Buffer.concat([Buffer.from(`window.__appVer = "${ver}";\n`), body]);
    const send = () => { s.writeHead(200, { "Content-Type": TYPES[path.extname(f)] || "application/octet-stream" }); s.end(body); };
    if (p === "/app.js" && slow) setTimeout(send, slow); else send();
  }).listen(0, "127.0.0.1");
  await new Promise(r => srv.once("listening", r));
  const url = "http://localhost:" + srv.address().port + "/";
  const browser = await chromium.launch({ local: true }), ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.route(u => new URL(u).hostname !== "localhost", r => r.abort());
  const page = await ctx.newPage();
  // open twice on the old version, so the worker controls the page and has app.js?v=OLD in its cache
  await page.goto(url); await page.evaluate(() => navigator.serviceWorker.ready); await page.waitForTimeout(800);
  await page.reload(); await page.waitForTimeout(1500);
  check("old version runs before the update", await page.evaluate(() => window.__appVer) === "OLD", await page.evaluate(() => window.__appVer));
  // the update is out; the line is slow for app.js (4 s, past the worker's 2.5 s wait)
  ver = "NEW"; slow = 4000;
  await page.reload(); await page.waitForTimeout(6500);
  const got = await page.evaluate(() => ({ app: window.__appVer, html: [...document.scripts].map(s => s.src).find(s => /app\.js/.test(s)) }));
  check("slow line after an update: index.html asks for ?v=NEW and the app.js that runs is the new one", /v=NEW/.test(got.html) && got.app === "NEW", got);
  // no signal at all: the phone's copy still opens the app
  slow = 0; await ctx.setOffline(true); await page.reload(); await page.waitForTimeout(3500);
  check("offline open after the update runs the new app.js, the same version as its index.html", await page.evaluate(() => window.__appVer) === "NEW", await page.evaluate(() => window.__appVer));
  await browser.close(); srv.close();
})();
