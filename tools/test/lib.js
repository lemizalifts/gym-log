/* Test harness for the app. No Google sign-in and no real sheet: the repo is served from disk on a fake origin, the
   phone cache (gl.cache) is seeded from seed.json, and every Google request is caught.
   open(opt) -> { page, ev, errs, writes, state, browser }
     ev("code")        runs code inside the app's own scope (rows, settings, coach(x) ...) and returns the value
     imp("code")       the same inside import.js (importHistory, saveHistory, setsCsv ...), which it loads first. It gets app.js
                       functions once, at load: a test that replaces one later sets impApi = null and impApiLoad.p = null
     ob("code")        the same as ev, with setup.js loaded first. After it has loaded, ev also knows its functions (obShow, obFoot ...)
                       ev("code") that names a function of plan.js, cardio.js, me.js, tap-sheets.js or progress.js loads that file first
     plan("code")      runs inside plan.js: use it to replace one of its functions with a stand-in
     errs              page errors and console errors
     writes            bodies of the writes the app sent to the Sheets API
     state.mode        "ok" (writes succeed), "offline" (writes fail), "hang" (writes never answer), "refuse" (Google answers 400), "reply" (writes are recorded and get state.reply, e.g. { status: 200, body: "<html>" })
   opt: hash ("#train"), now ("2026-12-14T09:00:00", fakes the clock), mut (D => {...} changes the seed first),
        settings ({...} merged into gl.settings), ls ({key: value} extra localStorage), token (true = signed in), mode,
        vp ([width, height] of the window from the start, default the phone 390 x 844),
        touch (true = the window has a touch screen),
        tz ("Europe/London", the phone's time zone; default the machine's), locale ("en-GB-u-hc-h12", the phone's language and 12-hour clock),
        google ((route, url) => ...) answers every Google request instead (fakesheet.js),
        strip (true = serve app.js as the deploy step ships it, comments removed; needs esbuild),
        route (async (page, ctx) => {...}: adds page routes before the app opens; they win over the ones here),
        fast (true = the app's timers and requests are counted, which pass(h, ms) below needs; it needs now too),
        sheet (true = a fake Google Sheet made from the seed answers the app's reads and writes, so a test can read back
               what reached the sheet: h.sheet.read("Log!A5:AV700"); pass the h.sheet of one phone to open a second phone
               on the same sheet; see monkey-sheet.js). Without it Google reads fail and the app runs from its phone copy. */
const { chromium } = require("./no-net.js"); const fs = require("fs"), path = require("path");
const REPO = path.resolve(__dirname, "..", ".."), SEED = path.join(__dirname, "seed.json");
const TYPES = { ".html": "text/html", ".js": "application/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".woff2": "font/woff2", ".webmanifest": "application/json" };
const topNames = s => [...s.matchAll(/^(?:async )?function (\w+)|^const (\w+)/gm)].map(m => m[1] || m[2]);
const LAZY = [["plApiLoad", "plan.js"], ["cdApiLoad", "cardio.js"], ["meApiLoad", "me.js"], ["tsApiLoad", "tap-sheets.js"], ["pgApiLoad", "progress.js"]].filter(([, f]) => fs.existsSync(path.join(REPO, f))).map(([l, f]) => [l, new RegExp("\\b(" + topNames(fs.readFileSync(path.join(REPO, f), "utf8")).join("|") + ")\\b" + (f === "me.js" ? "|\"ms-|#ms-|\"#me\"" : ""))]);   // a check that goes to Me or reads a part of it needs me.js too
// runs in the page (opt.fast): __due holds when each waiting timer fires, __busy counts requests whose answer the app has not read yet
const COUNT = () => { const due = window.__due = new Map(), set = window.setTimeout, clear = window.clearTimeout; window.__busy = 0;
  window.setTimeout = (f, ms, ...a) => { const id = set(() => { due.delete(id); return typeof f === "function" ? f(...a) : (0, eval)(f); }, ms); due.set(id, performance.now() + (+ms || 0)); return id; };
  window.clearTimeout = id => { due.delete(id); clear(id); };
  const every = window.setInterval, stop = window.clearInterval;
  window.setInterval = (f, ms, ...a) => { const step = Math.max(1, +ms || 0), next = () => due.set(id, performance.now() + step), id = every(() => { next(); return typeof f === "function" ? f(...a) : (0, eval)(f); }, ms); next(); return id; };
  window.clearInterval = id => { due.delete(id); stop(id); };
  const count = (o, k) => { const f = o[k]; o[k] = function (...a) { window.__busy++; const p = f.apply(this, a), end = () => { window.__busy--; }; p.then(end, end); return p; }; };
  count(window, "fetch"); for (const k of ["json", "text", "arrayBuffer", "blob"]) count(Response.prototype, k); };
exports.open = async (opt = {}) => {
  if (!fs.existsSync(SEED)) throw new Error("Run: python3 tools/test/make-seed.py");
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ ...(opt.tz ? { timezoneId: opt.tz } : {}), ...(opt.locale ? { locale: opt.locale } : {}), viewport: { width: (opt.vp || [390])[0], height: (opt.vp || [0, 844])[1] }, deviceScaleFactor: opt.dsf || 1, hasTouch: !!opt.touch, serviceWorkers: "block" });
  const page = await ctx.newPage(), errs = [], writes = [], state = { mode: opt.mode || "ok" };
  const D = JSON.parse(fs.readFileSync(SEED)); if (opt.mut) opt.mut(D);
  if (D && D.s1 === undefined) D.s1 = true;   // this phone copy was read after the Log V:W formula rewrite
  if (D && D.pl === undefined) D.pl = "";   // and after the app began to read the mark of the saved plan (Program A3); without it the app reads the sheet in full once
  const sheet = opt.sheet ? (opt.sheet === true ? new (require("./monkey-sheet.js").FakeSheet)(D) : opt.sheet) : null;
  page.on("pageerror", e => errs.push(String(e)));
  page.on("console", m => { if (m.type() === "error" && !/Failed to load resource|net::/.test(m.text())) errs.push(m.text()); });
  await ctx.route("**/*", route => {
    const u = new URL(route.request().url());
    if (u.hostname !== "gn.test" && opt.google) return opt.google(route, u);   // a fake sheet that answers (fakesheet.js)
    if (u.hostname !== "gn.test" && sheet && /googleapis\.com$/.test(u.hostname)) {   // the fake sheet answers reads and writes
      const q = route.request(), w = q.method() !== "GET";
      if (state.mode === "offline") return route.abort(); if (state.mode === "hang") return;
      if (w && state.mode === "refuse") return route.fulfill({ status: 400, contentType: "application/json", body: '{"error":{"message":"Unable to parse range"}}' });
      const r = sheet.handle(q.method(), q.url(), q.postData()); if (!r) return route.abort();
      if (w && /sheets\.googleapis/.test(u.hostname)) writes.push(q.postData());
      return route.fulfill({ status: r.status, contentType: "application/json", body: JSON.stringify(r.body) });
    }
    if (u.hostname !== "gn.test") {   // Google: writes are recorded, reads fail (the app then runs from its cache)
      if (/sheets\.googleapis/.test(u.hostname) && route.request().method() !== "GET") {
        if (state.mode === "offline") return route.abort(); if (state.mode === "hang") return;
        if (state.mode === "refuse") return route.fulfill({ status: 400, contentType: "application/json", body: '{"error":{"message":"Unable to parse range"}}' });
        if (state.mode === "reply") { writes.push(route.request().postData()); return route.fulfill(state.reply); }   // a write that reached Google, with this answer (state.reply: status, body)
        writes.push(route.request().postData()); return route.fulfill({ status: 200, contentType: "application/json", body: "{}" });
      }
      // two kinds of read are answered: the names in the Machines tab, which a machine save needs before it is sent (machPlace). The tab holds what the phone holds.
      const rg = u.searchParams.getAll("ranges"); if (opt.token && state.mode !== "offline" && rg.length === 1 && rg[0] === "Machines!A2:N200")
        return page.evaluate(() => window.__ev("JSON.stringify((D && D.mach || []).slice(0, 199))")).then(m => route.fulfill({ status: 200, contentType: "application/json", body: `{"valueRanges":[{"values":${m}}]}` })).catch(() => route.abort());
      // the Week 1 start, which a save reads to see that the sheet still holds the same block (oldBlock), and the Log, which a new plan reads to see that no set is logged (writePlan), and the Cardio tab, which a cardio session reads before it is sent (cardioPlace; a session that waits to be deleted is still there, and the Library, which a new exercise reads to find a free row; one that waits is not there yet)
      const own = opt.token && state.mode !== "offline" && rg.length === 1 && { "Targets!A1:B24": "(D && D.targets || []).slice(0, 24)", "Cardio!A2:K1000": "(D && D.cardio || []).slice(0, 999).map((v, i) => (queue.find(q => q.cdWas && q.data[0].range.startsWith(`Cardio!A${i + 2}:`)) || {}).cdWas || v)", "Library!A5:AL400": "(D && D.lib || []).map((v, i) => queue.some(q => q.lib === i + 5) ? [] : v)", "Log!A5:R700": "(D && D.log || []).map(v => (v || []).slice(0, 18))" }[rg[0]];
      if (own) return page.evaluate(x => window.__ev(`JSON.stringify(${x})`), own).then(m => route.fulfill({ status: 200, contentType: "application/json", body: `{"valueRanges":[{"values":${m}}]}` })).catch(() => route.abort());
      // and the names of the rows a waiting save goes to (rowsCheck: Log A:C, Program D, Library A; logPlace: Log A:AV), and the mark of the saved plan (Program A3). The tabs hold what the phone holds, with each waiting save's own row name.
      if (opt.token && state.mode !== "offline" && rg.length && rg.every(r => /^(Log!A\d+:(C|AV)\d+|Program!D\d+:D\d+|Library!A\d+:A\d+|Program!A3)$/.test(r)))
        return page.evaluate(ids => window.__ev(`(ids => JSON.stringify(ids.map(id => { if (id === "Program!A3") return { values: [[D?.pl || ""]] }; const [t, r] = id.split("!"), q = queue.find(x => x.k && x.k[id]), w = ROWKEY[t]; return { values: [q ? q.k[id].split("|") : ((D && D[w[4]] || [])[r - w[0]] || []).slice(w[2], w[3] + 1)] }; })))(${JSON.stringify(ids)})`), rg.map(r => r.replace(/^(\w+)![A-Z]+(\d+):.*$/, "$1!$2"))).then(v => route.fulfill({ status: 200, contentType: "application/json", body: `{"valueRanges":${v}}` })).catch(() => route.abort());
      return route.abort();
    }
    const p = u.pathname === "/" ? "/index.html" : u.pathname, f = path.join(REPO, p);
    if (!f.startsWith(REPO) || !fs.existsSync(f)) return route.fulfill({ status: 404, body: "" });
    let body = fs.readFileSync(f);
    if (p === "/app.js" && process.env.LIVE_APP) body = fs.readFileSync(process.env.LIVE_APP);   // the check after a release: the file from the live site
    else if (p === "/app.js" && opt.strip) body = Buffer.from(require("../strip.js").strip(body.toString()));   // the live file: comments removed at deploy
    // the app is one closed function; this line lets a test reach inside it
    if (p === "/app.js") body = Buffer.from(body.toString().replace('"use strict";', '"use strict"; window.__ev = s => eval(Object.values(window.__names || {}).join("") + s);'));
    if (p === "/import.js") body = Buffer.from(body.toString().replace('"use strict";', '"use strict"; window.__imp = s => eval(s);'));
    // a stand-in a test gives an app.js function (api = ...) also reaches the files loaded later
    if (p === "/app.js") body = Buffer.from(body.toString().replace('"use strict";', '"use strict"; window.__live = G => new Proxy(G, { get: (t, k) => { const v = t[k]; if (typeof v !== "function") return v; const now = eval("() => " + k); return new Proxy(v, { apply: (f, th, a) => Reflect.apply(now(), th, a) }); } });'));
    const k = { "/setup.js": "ob", "/plan.js": "plan", "/cardio.js": "cardio", "/me.js": "me", "/tap-sheets.js": "ts", "/progress.js": "pg" }[p];
    if (k) { const n = topNames(body.toString()).filter(x => x !== "showOnboarding").join();
      if (k !== "ob" && !opt.csp) body = Buffer.from(body.toString().replace("} = G_;", "} = window.__live(G_);"));
      body = Buffer.from(body.toString().replace('"use strict";', `"use strict"; window.__${k} = s => eval(s); (window.__names = window.__names || {}).${k} = "let {${n}} = window.__${k}('({${n}})');";`)); }
    // the test hooks above need eval, so tests allow it; the rest of the page's security policy still applies (opt.csp: true keeps it as shipped)
    if (p === "/index.html" && !opt.csp) body = Buffer.from(body.toString().replace("script-src 'self'", "script-src 'self' 'unsafe-eval'"));
    route.fulfill({ status: 200, contentType: TYPES[path.extname(f)] || "application/octet-stream", body });
  });
  const GUIDES_SEEN = { today: 1, train: 1, "plan/week": 1, "plan/program": 1, "plan/machines": 1, "plan/cardio": 1, "plan/build": 1, "progress/overview": 1, "progress/strength": 1, "progress/pl": 1, "progress/body": 1, "progress/review": 1, me: 1 };   // every guide seen, on the phone and in its synced settings (as on a phone that has synced), so no guide opens over a test and no first upload of the list waits in the queue. A test that sets gl.guides itself gets no synced list
  const items = Object.assign({ "gl.cache": D, "gl.settings": Object.assign({ sheetId: "x", sheetMode: "linked", sound: false, haptics: false, ageOk: { band: "adult", guardian: false, at: "2026-12-18" }, tplOk: 1 }, opt.ls && "gl.guides" in opt.ls ? {} : { guides: GUIDES_SEEN }, opt.settings || {}), "gl.onboarded": true, "gl.dobAsked": 1, "gl.guides": GUIDES_SEEN, "gl.migW5": { x: 1 }, "gl.migVW": { x: 1 }, "gl.migCred1": { x: 1 }, "gl.migCred2": { x: 1 }, "gl.eq5cols": { x: 1 } }, opt.ls || {});
  if (opt.token) { items["gl.auth"] = { token: "t", exp: 4102444800000 }; items["gl.signedIn"] = true; }
  await page.addInitScript(o => { if (!sessionStorage.getItem("seeded")) { for (const k in o) localStorage.setItem(k, JSON.stringify(o[k])); sessionStorage.setItem("seeded", "1"); } }, items);
  if (opt.route) await opt.route(page, ctx);
  if (opt.now) await page.clock.install({ time: new Date(opt.now) });
  const net = opt.fast ? new Set() : null;
  if (opt.fast) { await page.addInitScript(COUNT); page.on("request", r => { if (r.isNavigationRequest() && r.frame() === page.mainFrame()) net.clear(); net.add(r); });   // a reload ends the requests of the page before it
    for (const e of ["requestfinished", "requestfailed"]) page.on(e, r => net.delete(r)); }
  await page.goto("http://gn.test/" + (opt.hash || "#today"), { timeout: 90000 }); await (net ? exports.pass({ page, net }, 400) : page.waitForTimeout(400));
  return { browser, page, errs, writes, state, sheet, net, ev: s => { const need = LAZY.filter(([, re]) => re.test(s)).map(([f]) => f); return page.evaluate(async ([x, need]) => { for (const f of need) if (!await window.__ev(f + "()")) throw new Error(f + " failed"); return window.__ev(x); }, [s, need]); },
    plan: s => page.evaluate(async x => { if (!await window.__ev("plApiLoad()")) throw new Error("plan.js did not load"); return window.__plan(x); }, s),
    imp: s => page.evaluate(async x => { if (!await window.__ev("impApiLoad()")) throw new Error("import.js did not load"); return window.__imp(x); }, s),
    ob: s => page.evaluate(async x => { if (!await window.__ev("obApiLoad()")) throw new Error("setup.js did not load"); return window.__ev(x); }, s) };
};
/* Wait until an app expression is true, 20 s at most; the check after it decides. A fixed wait fails on a slow machine. */
exports.until = async (h, expr, ms = 20000) => { const end = Date.now() + ms; while (Date.now() < end) { if (await h.ev("!!(" + expr + ")")) return true; await h.page.waitForTimeout(50); } return false; };
/* settle(page, sel): waits until the parts matched by sel stop moving, then returns true (false after ms).
   A fixed wait is too short when CI is loaded: the browser gets little time, so a page slide-in or a row's entrance is
   still running when the test measures (layout-fit.js read 29 px high Plan rows this way on 22 Dec). "Stopped" = the same
   boxes and scroll place in 3 reads 60 ms apart, and no animation that ends still running (endless ones, like the glow
   on today's row, do not count). A test still judges the settled page by its own rule, so this hides no fault. */
exports.settle = async (page, sel = "#view", ms = 8000) => { const end = Date.now() + ms; let last = null, same = 0;
  while (Date.now() < end) {
    const sig = await page.evaluate(sel => { const run = document.getAnimations().filter(a => a.playState === "running" && a.effect && isFinite(a.effect.getComputedTiming().endTime)).length;
      return run + "|" + Math.round(scrollX) + "," + Math.round(scrollY) + "|" + [...document.querySelectorAll(sel)].map(e => { const b = e.getBoundingClientRect(); return [b.left, b.top, b.width, b.height].map(Math.round).join(); }).join(";"); }, sel).catch(() => null);
    if (sig !== null && sig === last && sig.startsWith("0|")) { if (++same >= 2) return true; } else same = 0;
    last = sig; await page.waitForTimeout(60); }
  console.log("NOTE settle: \"" + sel + "\" was still moving after " + ms + " ms; measured as it was");
  return false; };
/* pass(h, ms): use it in place of a fixed wait of ms. The same ms pass on the app's own clock, so every timer and interval of the
   app that would have run in a real wait of ms runs here too, in the same order; a check that something does NOT happen stays as strict.
   Only the real time is shorter: the clock jumps to the next timer as soon as no request is open and no answer is unread. A request that
   gets no answer holds the jump for ms of real time, and at least 5 s, so a loaded machine gets the time it needs. CSS and element.animate() animations run in real time: use settle()
   or a real wait before you measure a moving part, or check that a part stays or goes after its animation. Needs open({ fast: true, now: ... }). */
exports.pass = async (h, ms) => { if (!h.net) throw new Error("pass needs open({ fast: true, now })");
  const t0 = Date.now(), real = t0 + Math.max(ms, 5000), look = () => h.page.evaluate(() => window.__due ? { t: performance.now(), busy: window.__busy, due: [...window.__due.values()] } : null).catch(() => null);
  // quiet = 2 reads 25 ms apart with no request open and none unread
  const quiet = async () => { for (let same = 0, z;;) { z = await look(); same = z && !z.busy && !h.net.size ? same + 1 : 0; if (z && (same === 2 || Date.now() >= real)) return z; if (Date.now() > real + 30000) throw new Error("pass: the page does not answer"); await h.page.waitForTimeout(25); } };
  let z = await quiet(); const end = z.t + ms - (Date.now() - t0);
  while (z.t < end) { await h.page.clock.runFor(Math.max(1, Math.min(end, ...z.due.filter(d => d > z.t)) - z.t)); const was = z.t; z = await quiet(); if (z.t <= was) throw new Error("pass: the app's clock stands still"); } };
exports.check = (name, ok, extra) => { console.log((ok ? "PASS " : "FAIL ") + name + (extra !== undefined ? "  " + JSON.stringify(extra) : "")); if (!ok) process.exitCode = 1; };
/* Log a set on the Train card of rows[i] by script. Use this, not a mouse click: the header and tab bar cover part of the card. */
exports.logSet = async (h, i, k, reps, rir, load) => { await exports.lift(h, i); return h.page.evaluate(([i, k, reps, rir, load]) => {
  const c = document.querySelector('.card[data-i="' + i + '"]'), set = [...c.querySelectorAll("[data-a=reps]")].map(r => r.closest("[data-k]"))[k], fire = (el, t) => el.dispatchEvent(new Event(t, { bubbles: true }));
  const ld = c.querySelector("[data-a=load]"); if (ld && load != null) { ld.value = String(load); fire(ld, "input"); fire(ld, "change"); }
  const r = set.querySelector("[data-a=reps]"); r.value = String(reps); fire(r, "input");
  set.querySelector('.rir button[data-v="' + rir + '"]').click(); set.querySelector("[data-a=save]").click();
}, [i, k, reps, rir, load]); };
// opens every closed line on a phone screen, so a test can read and tap what is inside
exports.lines = async h => { await h.page.evaluate(() => document.querySelectorAll("#view .stl:not([open])").forEach(d => { d.open = true; })); await h.page.waitForTimeout(60); };
// opens the lift of rows[i] on Train (a phone shows one lift open and the others as lines)
exports.lift = (h, i) => h.page.evaluate(i => window.__ev(`(k => { if (k >= 0 && k !== curEx) goEx(k, false); return 1; })(slideIx(dayRows(week, day), rows[${i}]))`), i);   // h.page only: some tests pass { page }
// opens More and More tools on every lift, so a test can read and tap what is folded there on a phone (nothing to open on a PC)
exports.moreAll = async h => { await h.page.evaluate(() => window.__ev(`(rows.forEach(x => { trMore.add(x.r); trTools.add(x.r); }), route === "train" && render(), 1)`)); await h.page.waitForTimeout(60); };
/* rested(h): waits until the app has sent all that it sends by itself after it opens, also the mark of the automatic week review: that one waits
   for a script, an answer of the site and a 1.5 s timer, so an empty queue alone is no proof. Use it before a test cuts the signal. */
const REST = `(() => { if (setTab === undefined || queue.length || flushing || rvAuto.busy || typeof ptApi === "undefined" || !ptApi) return false;
  const p = planFor(today0()), w = p && p.week ? p.week - 1 : 0; if (w > 0 && !(+settings.rvAutoW >= w) && !lsBlk("gl.rvauto")[w] && rows.some(x => x.week === w && loggedSets(x))) return false;
  const t = ls.get("gl.setT", {}), s = ls.get("gl.setSnap", {}); return [...new Set([...Object.keys(settings), ...Object.keys(s)])].every(k => SET_SKIP.has(k) || (setSeenT[k] === t[k] && setVal(k) === s[k])); })()`;
exports.rested = async (h, ms = 20000) => { const end = Date.now() + ms; while (Date.now() < end) { if (await h.ev(REST)) return true; await h.page.waitForTimeout(100); }
  console.log("NOTE rested: the app still had something to send after " + ms + " ms"); return false; };
