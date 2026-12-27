/* Service worker hunt: the real sw.js on a real local server (localhost counts as a secure site, so the worker runs;
   lib.js blocks workers). Checks, each against the shipped files:
   1 offline start: after one online open, the app opens with no signal and the lazy files (prog.js, tt.js, evb.json) load
   2 captive portal: a Wi-Fi login page answers every file with 200 HTML; once the signal is gone the app must still open
     from its copy (the portal page must not replace the app files, privacy.html or w.html)
   3 an old tab: a page still running an older app.js loads tt.js after a newer version went live
   4 storage full for the copy: after the first install the browser refuses to store big files (a full phone). A new version
     then goes live: online the app opens on it; offline it still opens, with no page error, from whatever copy it has
   Run: node tools/test/cases/sw-portal-old-tab.js */
const { chromium } = require("../no-net.js"); const http = require("http"), fs = require("fs"), path = require("path"), os = require("os"), cp = require("child_process");
const REPO = path.resolve(__dirname, "..", "..", ".."), SEED = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "seed.json")));
const TYPES = { ".html": "text/html", ".js": "application/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".woff2": "font/woff2", ".webmanifest": "application/json" };
const check = (name, ok, extra) => { console.log((ok ? "PASS " : "FAIL ") + name + (extra !== undefined ? "  " + JSON.stringify(extra) : "")); if (!ok) process.exitCode = 1; };
const srv = { root: REPO, mode: "ok", swPre: "" };   // mode: ok, portal (200 HTML for everything), down (connection closed)
const server = http.createServer((q, r) => {
  if (srv.mode === "down") return q.socket.destroy();
  if (srv.mode === "portal") { r.writeHead(200, { "Content-Type": "text/html" }); return r.end("<!DOCTYPE html><html><body><h1>Sign in to Free Wi-Fi</h1></body></html>"); }
  const p = decodeURIComponent(new URL(q.url, "http://x").pathname), f = path.join(srv.root, p === "/" ? "index.html" : p);
  if (!f.startsWith(srv.root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { "Content-Type": TYPES[path.extname(f)] || "application/octet-stream", "Cache-Control": "max-age=600" }); r.end(p === "/sw.js" && srv.swPre ? srv.swPre + fs.readFileSync(f, "utf8") : fs.readFileSync(f));
});
const ITEMS = s => ({ "gl.cache": SEED, "gl.settings": Object.assign({ sheetId: "x", sheetMode: "linked", sound: false, haptics: false, ageOk: { band: "adult", guardian: false, at: "2026-12-18" } }, s || {}), "gl.onboarded": true, "gl.dobAsked": 1, "gl.guides": { today: 1, train: 1, progress: 1, plan: 1 }, "gl.migW5": { x: 1 }, "gl.migWstr2": { x: 1 }, "gl.migCred1": { x: 1 }, "gl.migCred2": { x: 1 }, "gl.eq5cols": { x: 1 } });
async function start(settings) {
  const browser = await chromium.launch({ local: true }), ctx = await browser.newContext({ viewport: { width: 390, height: 844 } }), errs = [];
  await ctx.route(u => !/^http:\/\/localhost/.test(u.href), r => r.abort());
  await ctx.addInitScript(o => { if (!localStorage.getItem("gl.settings")) for (const k in o) localStorage.setItem(k, JSON.stringify(o[k])); }, ITEMS(settings));
  const page = await ctx.newPage(); page.on("pageerror", e => errs.push(String(e))); page.on("console", m => { if (m.type() === "error" && !/Failed to load resource|net::/.test(m.text())) errs.push(m.text()); });
  await page.goto(BASE + "#today"); await page.evaluate(() => navigator.serviceWorker.ready); await page.waitForTimeout(800);
  return { browser, ctx, page, errs };
}
const shown = page => page.evaluate(() => (document.getElementById("view") || document.body).innerText.trim().slice(0, 80));
const appUp = page => page.evaluate(() => !!document.getElementById("tabs") && !/Sign in to Free Wi-Fi/.test(document.body.innerText) && document.getElementById("view").innerText.trim().length > 20);
let BASE;
(async () => {
  await new Promise(ok => server.listen(0, ok)); BASE = "http://localhost:" + server.address().port + "/";
  { // 1 offline start
    const h = await start({ trMode: "iron", styles: ["iron", "lift"] });
    await h.page.reload(); await h.page.waitForTimeout(800);   // the worker controls this open
    srv.mode = "down"; await h.ctx.setOffline(true);
    await h.page.reload(); await h.page.waitForTimeout(1500);
    check("offline start: the app opens from the phone's copy", await appUp(h.page), await shown(h.page));
    await h.page.evaluate(() => { location.hash = "#progress"; }); await h.page.waitForTimeout(1200);
    check("offline start: Progress opens (prog.js from the copy)", await h.page.evaluate(() => !/could not load/i.test(document.getElementById("view").innerText)), await shown(h.page));
    await h.page.evaluate(() => { location.hash = "#train"; }); await h.page.waitForTimeout(1500);
    check("offline start: Hybrid Train opens (tt.js from the copy)", await h.page.evaluate(() => !/could not load|Loading…/.test(document.getElementById("view").innerText)), await shown(h.page));
    check("offline start: no page error", !h.errs.length, h.errs.slice(0, 3));
    srv.mode = "ok"; await h.browser.close();
  }
  { // 2 captive portal
    const h = await start();
    await h.page.reload(); await h.page.waitForTimeout(800);
    const pages = ["privacy.html", "w.html"], get = () => h.page.evaluate(ps => Promise.all(ps.map(u => fetch(u).then(r => r.text()).then(t => (t.match(/<title>([^<]*)/) || ["", "no title"])[1], () => "none"))), pages);
    const real = await get(); await h.page.waitForTimeout(400);
    srv.mode = "portal"; await get(); await h.page.waitForTimeout(400); await h.page.reload(); await h.page.waitForTimeout(3500);   // the person sees the Wi-Fi login page: that is fine
    srv.mode = "down"; await h.ctx.setOffline(true);
    await h.page.reload(); await h.page.waitForTimeout(1500);
    check("captive portal: after it, the app still opens offline from its copy", await appUp(h.page), await shown(h.page));
    const kept = await get(); check("captive portal: the privacy page and the shared-workout page stay readable offline", kept.join() === real.join() && real.every(t => /Gym Nut Training/.test(t)), { real, kept });
    const bad = await h.page.evaluate(async () => { const out = []; for (const k of await caches.keys()) { const c = await caches.open(k); for (const q of await c.keys()) { const t = await (await c.match(q)).clone().text(); if (/Sign in to Free Wi-Fi/.test(t)) out.push(new URL(q.url).pathname + new URL(q.url).search); } } return out; });
    check("captive portal: no app file in the copy was replaced by the portal page", !bad.length, bad.slice(0, 6));
    srv.mode = "ok"; await h.browser.close();
  }
  { // 3 old tab, newer tt.js. The bug was found with the PR 351 tree (git archive 8292540) and today's tt.js: Save on
    // "Set up Hybrid" threw "A.nutriApply is not a function". Old trees cannot get the fix, so this checks today's app.js
    // as an older version (1.0.0) against today's tt.js: the page must reload into the newer version, with no error.
    const old = fs.mkdtempSync(path.join(os.tmpdir(), "gn-old-"));
    cp.execSync(`git -C "${REPO}" ls-files -z | xargs -0 -I{} cp --parents {} "${old}"`, { cwd: REPO });
    // Every file is stamped old: which lazy files Today loads depends on the day, and a newer one there uses up the one reload
    for (const f of fs.readdirSync(old).filter(f => /\.js$|^index\.html$/.test(f))) fs.writeFileSync(path.join(old, f), fs.readFileSync(path.join(REPO, f), "utf8").replace(/^(window\.GN_\w+_V = )"[\d.]+"/m, '$1"1.0.0"').replace(/version: "[\d.]+"/, 'version: "1.0.0"').replace(/\?v=[\d.]+/g, "?v=1.0.0"));
    srv.root = old;
    const h = await start({ trMode: "iron", styles: ["iron", "lift"] });
    const v0 = await h.page.evaluate(() => window.GYM_CONFIG.version);
    srv.root = REPO;   // a newer version goes live while the tab stays open on Today
    await h.page.evaluate(() => { location.hash = "#train"; }); await h.page.waitForTimeout(3000);
    const v1 = await h.page.evaluate(() => window.GYM_CONFIG.version);
    check("old tab: opening Hybrid after an update loads the new version", v0 === "1.0.0" && v1 !== "1.0.0", [v0, v1]);
    const sv = await h.page.$('[data-tt="isave"]'); if (sv) { await sv.click(); await h.page.waitForTimeout(800); }
    check("old tab: no page error", !h.errs.length, h.errs.slice(0, 2));
    await h.browser.close(); fs.rmSync(old, { recursive: true, force: true });
  }
  { // 4 storage full for the copy. Every sw.js gets a first line that, once a worker has installed, makes the browser refuse
    // to store any file over 20 KB (app.js, exercises.js and others), as on a full phone; small files still store.
    srv.swPre = `const _op = caches.open.bind(caches);
caches.open = n => _op(n).then(c => { const put = c.put.bind(c); c.put = (q, r) => r.clone().arrayBuffer().then(b => !(n === "gymnut-v1" && self.serviceWorker.state === "installing") && b.byteLength > 20000 ? Promise.reject(new DOMException("full", "QuotaExceededError")) : put(q, r)); return c; });\n`;
    const old = fs.mkdtempSync(path.join(os.tmpdir(), "gn-old-"));
    cp.execSync(`git -C "${REPO}" ls-files -z | xargs -0 -I{} cp --parents {} "${old}"`, { cwd: REPO });
    for (const f of ["config.js", "index.html"]) fs.writeFileSync(path.join(old, f), fs.readFileSync(path.join(REPO, f), "utf8").replace(/version: "[\d.]+"/, 'version: "1.0.0"').replace(/\?v=[\d.]+/g, "?v=1.0.0"));
    fs.writeFileSync(path.join(old, "sw.js"), fs.readFileSync(path.join(REPO, "sw.js"), "utf8").replace(/gymnut-v\d+/, "gymnut-v1"));
    srv.root = old;
    const h = await start();
    await h.page.reload(); await h.page.waitForTimeout(800);
    srv.root = REPO;   // a new version goes live; the phone is now full
    await h.page.reload(); await h.page.waitForTimeout(2500); await h.page.reload(); await h.page.waitForTimeout(1500);
    const on = await h.page.evaluate(() => window.GYM_CONFIG.version);
    check("full phone: online, the app opens on the new version", on !== "1.0.0" && await appUp(h.page), [on, await shown(h.page)]);
    srv.mode = "down"; await h.ctx.setOffline(true);
    await h.page.reload(); await h.page.waitForTimeout(2000);
    check("full phone: offline, the app still opens", await appUp(h.page), await shown(h.page));
    await h.page.evaluate(() => { location.hash = "#progress"; }); await h.page.waitForTimeout(1500);
    check("full phone: offline, Progress opens", await h.page.evaluate(() => !/could not load/i.test(document.getElementById("view").innerText)), await shown(h.page));
    check("full phone: no page error", !h.errs.length, h.errs.slice(0, 3));
    const big = await h.page.evaluate(async () => { const c = await caches.open("gymnut-v1"); return (await c.keys()).map(q => q.url.replace(/^.*\//, "")).filter(u => /^(app|exercises)\.js/.test(u)); });
    check("full phone: the simulated full store kept only the first copy of the big files", big.length && big.every(u => !/v=1\.2/.test(u)), big);
    srv.mode = "ok"; srv.swPre = ""; await h.browser.close(); fs.rmSync(old, { recursive: true, force: true });
  }
  server.close();
})();
