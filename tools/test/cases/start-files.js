/* How the app's files come to the phone, with a line that is slow for each file. index.html loaded its files one after the
   other, so an open took 12 delays; now they go out together, and a file of the same version comes from the phone's copy at once. */
const { check } = require("../lib.js"), { chromium } = require("../no-net.js");
const fs = require("fs"), path = require("path"), http = require("http"), REPO = path.resolve(__dirname, "..", "..", "..");
const TYPES = { ".html": "text/html", ".js": "application/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".woff2": "font/woff2", ".webmanifest": "application/json" };

async function files() {
  let slow = 0, log = [];
  const srv = http.createServer((q, s) => {
    const p = decodeURIComponent(new URL(q.url, "http://x").pathname), f = path.join(REPO, p === "/" ? "index.html" : p); log.push([p, Date.now()]);
    if (!f.startsWith(REPO) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); return s.end(); }
    setTimeout(() => { s.writeHead(200, { "Content-Type": TYPES[path.extname(f)] || "application/octet-stream", "Cache-Control": "no-cache" }); fs.createReadStream(f).pipe(s); }, /sw\.js$/.test(p) ? 0 : slow);
  });
  await new Promise(r => srv.listen(0, "127.0.0.1", r));
  const url = `http://localhost:${srv.address().port}/`, b = await chromium.launch({ local: true });
  const one = async ctx => { const pg = await ctx.newPage(); log = []; await pg.goto(url, { waitUntil: "commit" }); await pg.waitForFunction(() => performance.getEntriesByType("navigation")[0].domContentLoadedEventEnd > 0, null, { timeout: 30000 });
    const js = log.filter(l => /\.js$/.test(l[0]) && l[0] !== "/sw.js").slice(0, 9).map(l => l[1]), ms = await pg.evaluate(() => performance.getEntriesByType("navigation")[0].domContentLoadedEventEnd); return { pg, ms: Math.round(ms), spread: js.length ? Math.max(...js) - Math.min(...js) : 0 }; };
  // first open, nothing on the phone
  slow = 300; const c1 = await b.newContext({ serviceWorkers: "block" }); let r = await one(c1);
  check("F first open: the program files are asked for together, not one after the other", r.spread < 900, r.spread); await c1.close();
  // later opens, the worker holds the files
  slow = 0; const c2 = await b.newContext(); r = await one(c2); await r.pg.evaluate(() => navigator.serviceWorker.ready); await r.pg.waitForTimeout(800); await r.pg.reload(); await r.pg.waitForTimeout(1500);
  slow = 1200; await r.pg.close(); r = await one(c2);
  check("F later open: only index.html waits for the line (1.2 s), its files come from the phone's copy", r.ms >= 1150 && r.ms < 2300, r.ms);
  await b.close(); srv.close();
}

files();
