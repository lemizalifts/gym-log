/* No test may reach the network: a random test run put two notes in the owner's real feedback form on 24 Dec 2026.
   A small proxy on this machine stands in for the internet: Chromium uses it unless the harness blocks it, and it counts
   what gets out. The address ends in .invalid, which never exists, so this test cannot reach anything real either way.
   Run: node tools/test/cases/no-net.js */
const net = require("net"), fs = require("fs"), path = require("path"); const T = path.join(__dirname, "..");
const { open, check } = require("../lib.js"), wait = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const out = [], proxy = net.createServer(s => { s.on("error", () => {}); s.once("data", d => { out.push(String(d).split("\r\n")[0]); s.end("HTTP/1.1 502 no\r\nContent-Length: 0\r\n\r\n"); }); });
  await new Promise(ok => proxy.listen(0, "127.0.0.1", ok));
  for (const k of ["http_proxy", "https_proxy", "HTTP_PROXY", "HTTPS_PROXY", "all_proxy", "ALL_PROXY"]) process.env[k] = "http://127.0.0.1:" + proxy.address().port;
  for (const k of ["no_proxy", "NO_PROXY"]) delete process.env[k];
  const h = await open(), ctx = h.page.context(), post = (p, name, extra = {}) => p.evaluate(([u, x]) => { fetch(u, Object.assign({ method: "POST", mode: "no-cors", body: "note" }, x)).catch(() => {}); }, [`https://${name}.invalid/form`, extra]);
  for (let i = 0; i < 3; i++) { const p = await ctx.newPage(); await post(p, "page-closed"); await p.close(); }
  { const p = await ctx.newPage(); await post(p, "keepalive", { keepalive: true }); await p.evaluate(() => { navigator.sendBeacon("https://beacon.invalid/form", "note"); }); await wait(300); await p.close(); }
  await wait(700);
  check("a request that slips past the page routes does not leave the test browser", out.length === 0, out);
  await h.browser.close(); proxy.close();
  // a test file that opens Playwright itself has no block
  const files = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? files(path.join(d, e.name)) : /\.js$/.test(e.name) ? [path.join(d, e.name)] : []);
  const own = files(T).filter(f => /require\(["'`]playwright/.test(fs.readFileSync(f, "utf8"))).map(f => path.relative(T, f)).sort();
  check("only no-net.js and live-check.js open Playwright themselves", own.join() === "live-check.js,no-net.js", own);
})();
