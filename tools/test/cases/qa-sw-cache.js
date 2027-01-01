// Service worker (sw.js) with a new user: first open online installs it, the next open with no signal must still run the app.
// lib.js blocks service workers, so this file serves the repo itself on localhost (a secure origin) with them on.
const { check } = require("../lib.js"); const { chromium } = require("../no-net.js");
const fs = require("fs"), path = require("path"), http = require("http");
const REPO = path.resolve(__dirname, "..", "..", "..");
const TYPES = { ".html": "text/html", ".js": "application/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".woff2": "font/woff2", ".webmanifest": "application/json" };

// 1. Every file index.html loads (and the logo images the app draws on its first screens) is in SHELL.
const sw = fs.readFileSync(path.join(REPO, "sw.js"), "utf8");
const SHELL = JSON.parse(sw.match(/const SHELL = (\[[\s\S]*?\]);/)[1]);
const html = fs.readFileSync(path.join(REPO, "index.html"), "utf8");
const loads = [...html.matchAll(/(?:src|href)="([^"#:]+)"/g), ...["app.js", "setup.js", "plan.js", "cardio.js", "me.js", "progress.js", "obpc.js", "prog.js"].flatMap(f => [...fs.readFileSync(path.join(REPO, f), "utf8").matchAll(/src="(icons\/[^"]+)"/g)])]
  .map(m => "./" + m[1].split("?")[0]);
const missing = [...new Set(loads)].filter(f => !SHELL.includes(f));
check(`every file index.html loads is in SHELL (${new Set(loads).size} files)`, !missing.length, missing);

// 2. Real service worker: open online, open 3 more times, then open with no signal.
(async () => {
  const srv = http.createServer((q, s) => {
    const p = decodeURIComponent(new URL(q.url, "http://x").pathname), f = path.join(REPO, p === "/" ? "index.html" : p);
    if (!f.startsWith(REPO) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); return s.end(); }
    s.writeHead(200, { "Content-Type": TYPES[path.extname(f)] || "application/octet-stream" }); fs.createReadStream(f).pipe(s);
  }).listen(0, "127.0.0.1");
  await new Promise(r => srv.once("listening", r));
  const url = "http://localhost:" + srv.address().port + "/";
  const browser = await chromium.launch({ local: true }), ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.route(u => new URL(u).hostname !== "localhost", r => r.abort());   // no Google
  const page = await ctx.newPage(), errs = []; page.on("pageerror", e => errs.push(String(e).slice(0, 160)));
  const switches = () => page.evaluate(async () => { let n = 0; for (const k of await caches.keys()) n += (await (await caches.open(k)).keys()).filter(r => /switches\.json/.test(r.url)).length; return n; });
  // A new user opens the app once (the worker installs and stores SHELL), then opens it again with no signal.
  await page.goto(url); await page.evaluate(() => navigator.serviceWorker.ready); await page.waitForTimeout(1000);
  errs.length = 0;
  await ctx.setOffline(true); await page.reload(); await page.waitForTimeout(3500);
  check("offline open: no page error", !errs.length, errs.slice(0, 3));
  check("offline open: body.js ran (GN_BODY defined)", await page.evaluate(() => !!window.GN_BODY));
  check("offline open: the app drew its first screen", await page.evaluate(() => !/Loading/.test(document.getElementById("view").textContent)));
  // Back online: each open fetches switches.json?x=<time>; the cache must not keep one copy per open.
  await ctx.setOffline(false); await page.reload(); await page.waitForTimeout(1500);
  const n0 = await switches();
  for (let i = 0; i < 3; i++) { await page.reload(); await page.waitForTimeout(1200); }
  const n1 = await switches();
  check("switches.json entries in the cache do not grow with each open", n1 <= Math.max(n0, 1), { before: n0, after3opens: n1 });
  await browser.close(); srv.close();
})();
