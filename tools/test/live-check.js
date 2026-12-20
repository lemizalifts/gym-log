/* Job 8: check the LIVE app (GitHub Pages), not the files on disk. Opens it as a new visitor on a phone (390 x 844,
   touch) and a PC (1366 x 768), with no service worker, and checks: the page loads, no page errors, the version the
   live app reports equals config.js on main, the first screen draws something, and no sideways scroll.
   Run: node tools/test/live-check.js [url]   Exit 1 on any problem. Pictures: /tmp/live/*.jpg */
const { chromium } = require("playwright"), fs = require("fs"), path = require("path");
const URL0 = process.argv[2] || "https://lemizalifts.github.io/gym-log/";
const want = (fs.readFileSync(path.join(__dirname, "..", "..", "config.js"), "utf8").match(/version:\s*"([\d.]+)"/) || [])[1];
(async () => {
  fs.mkdirSync("/tmp/live", { recursive: true }); let bad = 0;
  const b = await chromium.launch();
  for (const [name, vp, touch] of [["phone", [390, 844], true], ["pc", [1366, 768], false]]) {
    const ctx = await b.newContext({ viewport: { width: vp[0], height: vp[1] }, hasTouch: touch, serviceWorkers: "block" });
    const p = await ctx.newPage(), errs = [];
    p.on("pageerror", e => errs.push(String(e)));
    p.on("console", m => { if (m.type() === "error" && !/accounts\.google|gsi|Failed to load resource/.test(m.text())) errs.push(m.text()); });
    const r = await p.goto(URL0 + "?live=" + Date.now(), { waitUntil: "load", timeout: 60000 }).catch(e => ({ status: () => String(e) }));
    await p.waitForTimeout(4000);
    const s = await p.evaluate(() => ({ v: window.GYM_CONFIG && window.GYM_CONFIG.version, words: (document.body.innerText || "").split(/\s+/).filter(Boolean).length,
      side: document.scrollingElement.scrollWidth > innerWidth + 1 })).catch(e => ({ err: String(e) }));
    await p.screenshot({ path: `/tmp/live/${name}.jpg`, type: "jpeg", quality: 70 }).catch(() => {});
    const probs = [];
    if (r.status() !== 200) probs.push("page status " + r.status());
    if (s.err) probs.push(s.err);
    if (want && s.v !== want) probs.push(`live version ${s.v}, main has ${want}`);
    if (!(s.words > 5)) probs.push("the first screen is (nearly) empty");
    if (s.side) probs.push("sideways scroll");
    probs.push(...errs.slice(0, 5).map(e => "page error: " + e));
    console.log((probs.length ? "FAIL " : "PASS ") + `${name} ${vp.join("x")} version ${s.v}` + (probs.length ? "  " + probs.join(" | ") : ""));
    bad += probs.length; await ctx.close();
  }
  await b.close(); process.exit(bad ? 1 : 0);
})();
