/* How the app's files come to the phone, with a line that is slow for each file. index.html loaded its files one after the
   other, so an open took 12 delays; now they go out together, and a file of the same version comes from the phone's copy at once. */
const { check } = require("../lib.js"), { chromium } = require("../no-net.js");
const fs = require("fs"), path = require("path"), http = require("http"), REPO = path.resolve(__dirname, "..", "..", "..");
const TYPES = { ".html": "text/html", ".js": "application/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".woff2": "font/woff2", ".webmanifest": "application/json" };

async function files() {
  let slow = 0, log = [], edit = null;
  const srv = http.createServer((q, s) => {
    const p = decodeURIComponent(new URL(q.url, "http://x").pathname), f = path.join(REPO, p === "/" ? "index.html" : p); log.push([p, Date.now()]);
    /* the page asks for ?v= files and the worker reads the plain address: a late page shows each time when the worker keeps an old file */
    if (edit) { const body = edit(p, /\?v=/.test(q.url)); if (body === null) return q.socket.destroy(); if (body !== undefined) { s.writeHead(200, { "Content-Type": TYPES[path.extname(p === "/" ? "index.html" : p)], "Cache-Control": "no-cache" }); return void setTimeout(() => s.end(body), /\?v=/.test(q.url) ? 300 : 0); } }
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
  slow = 0; const c2 = await b.newContext(); r = await one(c2); await r.pg.evaluate(() => navigator.serviceWorker.ready); await r.pg.waitForTimeout(800); await r.pg.reload();
  // a busy machine stores the files late: wait until the phone has each one (red after 15 s)
  const kept = await r.pg.waitForFunction(async () => { const u = [...document.querySelectorAll("script[src*='?v='], link[href*='?v=']")].map(e => e.src || e.href); return u.length > 5 && (await Promise.all(u.map(x => caches.match(x)))).every(Boolean); }, null, { timeout: 15000, polling: 200 }).then(() => true, () => false);
  slow = 1200; await r.pg.close(); r = await one(c2);
  // each file is timed on its own, so a slow processor does not look like a slow line
  const line = await r.pg.evaluate(() => { const n = performance.getEntriesByType("navigation")[0], own = [...document.querySelectorAll("script[src], link[rel=stylesheet]")].map(e => e.src || e.href).filter(u => u.startsWith(location.origin)), f = performance.getEntriesByType("resource").filter(e => own.includes(e.name) && e.startTime < n.domContentLoadedEventEnd); return { page: Math.round(n.responseStart), files: f.length, slowest: Math.round(Math.max(...f.map(e => e.responseEnd - e.startTime))) }; });
  check("F later open: only index.html waits for the line (1.2 s), its files come from the phone's copy", kept && line.page >= 1150 && line.page < 2300 && line.files > 5 && line.slowest < 1100, JSON.stringify({ kept, ...line, ms: r.ms }));
  // a release: the site gives the OLD gem.js once, at the new ?v= address (which then fails) or at the plain address that the install reads
  const src = f => fs.readFileSync(path.join(REPO, f), "utf8"), gem = n => src("gem.js") + `\nwindow.__rel = ${n}; t_ran(new URL(document.currentScript.src).search + " ran ${n}");`;
  for (const plain of [false, true]) {
    slow = 0; edit = null; let stale = true, cut = false; const ran = [], c3 = await b.newContext(); await c3.exposeFunction("t_ran", x => { ran.push(x); });
    const rel = n => (p, v) => p === "/" || p === "/index.html" ? src("index.html").replace(/\?v=[\d.]+/g, `?v=9.0.${n}`) : p === "/sw.js" ? src("sw.js").replace(/gymnut-v\d+/, "gymnut-v900" + n) : cut ? null : p !== "/gem.js" ? undefined
      : n === 2 && stale && v !== plain ? (stale = false, gem(1)) : n === 2 && v && !plain ? null : gem(n);
    const caches3 = () => r.pg.evaluate(async () => (await caches.keys()).filter(k => /^gymnut-v/.test(k)).join());
    edit = rel(1); r = await one(c3); await r.pg.evaluate(() => navigator.serviceWorker.ready); await r.pg.waitForTimeout(800); await r.pg.close(); r = await one(c3); await r.pg.waitForTimeout(800);
    edit = rel(2); await r.pg.close(); r = await one(c3); for (let i = 0; i < 60 && await caches3().catch(() => "") !== "gymnut-v9002"; i++) await r.pg.waitForTimeout(250);
    const has = await caches3(); await r.pg.waitForTimeout(500); cut = !plain; await r.pg.close(); r = await one(c3); await r.pg.waitForFunction(() => window.__rel, null, { timeout: 10000 }).catch(() => {});
    const got = await r.pg.evaluate(() => [window.__rel, new URL(document.querySelector("script[src*='gem.js']").src).search]);
    check(`F after a release: an old file that the site gave ${plain ? "at the plain address" : "under the new address"} is not used`, !stale && has === "gymnut-v9002" && got[0] === 2 && got[1] === "?v=9.0.2" && (!plain || !ran.includes("?v=9.0.2 ran 1")), [stale, has, got, ran]); await c3.close();
  }
  await b.close(); srv.close();
}

files();
