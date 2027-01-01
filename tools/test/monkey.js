/* Monkey and fuzz runs. One run = one seed, one friend profile, one screen size. A seeded random user taps, rage-taps,
   swipes, scrolls, types hostile text, presses back, reloads, goes offline, turns the phone, changes the clock and
   leaves the app, for STEPS steps. After each step the run checks the page:
     pageerror   a page error or console error
     cutoff      a visible element runs past the right edge and nothing lets you scroll to it
     badtext     NaN, undefined, Infinity or [object Object] on the screen (text the monkey typed is left out)
     badwrite    the same words in a write to the sheet
     dupappend   the same row appended twice within 5 s, both answered by the sheet (a rage tap saved a set twice)
     blank       the page shows nothing
     stuck       the escape hatch (online, #today, Escape) does not bring Today back
     reloadloss  a reload changed the logged sets (data lost or doubled in the phone copy)
     leak        JS heap or DOM nodes keep growing after garbage collection
   Every run uses the fake Google Sheet (monkey-sheet.js), and ends with an audit that follows the data all the way:
     1 screen (the checks above), 2 phone storage (every gl.* key parses, no NaN in the phone copy), 3 the sheet (every
     write parses and lands in a real range; no typed =formula reaches the sheet as a formula), 4 later use (every page,
     the coach, the Sunday review and the recap draw without errors on the final data), 5 a reload (the phone copy and
     the settings are the same after it), 6 a second phone opened on the same sheet (its logged sets match).
     sheetformula  typed text was written to the sheet as a formula (Google would run it)
     storage       a gl.* key does not parse, or the phone copy holds NaN / undefined
     device2       a second phone on the same sheet sees other logged sets, or errors
   MODE=nav|back|leak runs set loops instead of random steps (see special() below).
   AREA=today|food|train|progress|review|plan|cardio|me|setup keeps the monkey in one area (most taps and links there).
   Run:    node tools/test/monkey.js [seed] [steps]           PROFILE=owner|new-friend|... VP=phone|pc|small|fold|WxH
           RUNS=12 JOBS=3 node tools/test/monkey.js 1000 1500  (12 runs from seed 1000, profiles and sizes dealt out)
   Replay: node tools/test/monkey.js --replay /tmp/monkey/<file>.json [upto]   (same actions in the same order)
   Output: /tmp/monkey/<seed>-<profile>-<vp>.json (MONKEY_OUT sets the folder): the action trace and the findings. */
const { open } = require("./lib.js"), { PROFILES, ROUTES, onboard, importPlan } = require("./friends.js");
const fs = require("fs"), path = require("path"), { spawn } = require("child_process");
const OUT = process.env.MONKEY_OUT || "/tmp/monkey";
const VPS = { phone: [390, 844], small: [320, 568], fold: [280, 653], land: [844, 390], tablet: [768, 1024], pc: [1440, 900], pcsmall: [1280, 720] };
const SIZES = [[320, 568], [280, 653], [390, 844], [844, 390], [768, 1024], [1440, 900], [1280, 720], [2560, 700], [600, 1900], [1024, 320], [360, 740]];
const EXTRA_ROUTES = ["", "nonsense", "train/999", "plan/%00", "me/zzz", "progress/<b>", "today/../../", "log/80x10@2", "log/NaNxInfinity@-1", "log/" + "9".repeat(40) + "x1", "start", "quick", "steal=%7B%22x%22%3A1%7D", "machine=%%%", "steal=" + "A".repeat(5000)];
const BIG = n => "War and Peace. ".repeat(Math.ceil(n / 15)).slice(0, n);
// Kyle's playbooks: boundary numbers, junk a careless user types, text that breaks rendering, injection, dates.
const HOSTILE = ["0", "-1", "-0", "NaN", "Infinity", "-Infinity", "2147483648", "9999999999999999999999", "1e309", "0.0000001", "1,000", "1.000,50", "£50.00", "$50", "50kg", "80 kg", "I'm not sure, maybe around 45?", "Free", "none", " 45 ", "45\n", "\t", "   ", "",
  "\u0000", "\u200B", "\u200B45", "👨‍👩‍👧‍👦🏋️‍♀️💪🏽", "\u202Eevil", "Z̴̡̛͓a̷l̸g̶o̵ ̷t̸e̴x̷t̶", "<img src=x onerror=alert(1)>", "<script>alert(1)</script>", "'; DROP TABLE Log;--", "{{7*7}}", "${7*7}", "=1+1", "=HYPERLINK(\"http://x\")", "+1", "@SUM(1)", "a,b|c\"d'e\nf",
  "١٢٣", "４５", "0x1F", "1e3", "−5", "5.", ".5", "05", "5..5", "__proto__", "constructor", "2027-02-29", "1969-12-31", "2038-01-19", "3000-01-01", "13/45/2026", "25:61", "12:30 PM", "100", "12", "8", "3", "60", "80.5", "2.5", "175", "Sam"];
const AREAS = { today: { routes: ["today"] }, food: { routes: ["today"], focus: 'details.sec[data-sec="day"]' }, train: { routes: ["train"] },
  progress: { routes: ["progress", "progress/strength", "progress/pl", "progress/body"] }, review: { routes: ["progress/review"] },
  plan: { routes: ["plan", "plan/program", "plan/machines", "plan/build"] }, cardio: { routes: ["plan/cardio"] }, me: { routes: ["me"] }, setup: { routes: ["today"], profile: "new-friend", setup: true } };
const AREA = AREAS[process.env.AREA || ""] || null;
const isBigTyped = s => s.length > 300;
// Seeded random numbers (mulberry32), so a seed gives the same choices again.
const rng = seed => { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
const WEIGHTS = { tap: 38, rage: 5, pair: 3, pocket: 5, type: 14, select: 3, scroll: 6, swipe: 4, key: 3, back: 4, fwd: 1, nav: 6, reload: 2, net: 4, resize: 3, media: 2, away: 2, clock: 2, file: 1, font: 1 };
const FILES = () => { const d = path.join(OUT, "files"); fs.mkdirSync(d, { recursive: true });
  const f = { "empty.jpg": Buffer.alloc(0), "exe-as.jpg": Buffer.concat([Buffer.from("MZ\x90\x00"), Buffer.alloc(2000, 7)]), "garbage.xlsx": Buffer.from("PK\x03\x04 not really a zip " + "x".repeat(500)),
    "empty.xlsx": Buffer.alloc(0), "rows.csv": Buffer.from("Day,Exercise,Sets,Reps\n" + Array.from({ length: 3000 }, (_, i) => `D${i % 9},"=cmd|' /C calc'!A0",${i % 50 - 10},NaN`).join("\n")),
    "bin.csv": Buffer.from(Array.from({ length: 4000 }, (_, i) => (i * 7919) % 256)), "big.json": Buffer.from(JSON.stringify({ weeks: Array(2000).fill({ sessions: [{ name: "<b>x</b>", ex: [{ name: "__proto__", sets: 1e9, reps: "∞" }] }] }) })), "utf16.txt": Buffer.from("\ufeffhello", "utf16le") };
  for (const k in f) fs.writeFileSync(path.join(d, k), f[k]); return Object.keys(f).map(k => path.join(d, k)); };

async function run({ seed, steps, profile, vp, replay, upto }) {
  // R draws the choices a step saves (what to tap, what to type); L draws the rest (touch or mouse, waits, dialog answers)
  // and starts again at each step from the seed and the step number, so a replay sees the same L as the first run
  const R = rng(seed), pick = a => a[Math.floor(R() * a.length)], pickW = w => { let t = R() * Object.values(w).reduce((a, b) => a + b, 0); for (const k in w) { t -= w[k]; if (t < 0) return k; } };
  const prof = PROFILES.find(p => p.name === profile) || PROFILES[0], files = FILES();
  const home = AREA ? AREA.routes[0] : "today";
  const opt = Object.assign({}, prof.opt, { vp, touch: vp[0] < 900, hash: "#" + home, sheet: true });
  const h = await open(opt), p = h.page, ctx = p.context(), cdp = await ctx.newCDPSession(p);
  const rec = { seed, profile: prof.name, vp, steps: [], findings: [], metrics: [] }, typed = new Set(), seen = new Set();
  const reqs = []; p.on("request", q => { const u = q.url(); if (/sheets\.googleapis/.test(u) && q.method() !== "GET") reqs.push({ t: Date.now(), u: u.replace(/\?.*/, ""), b: q.postData() || "" }); });
  await p.addInitScript(() => { const L = window.__navlog = [], keep = (k, u) => { L.push(k + " " + String(u).slice(-40) + " @ " + (new Error().stack || "").split("\n").slice(2, 5).map(x => x.trim().replace(/https?:\/\/gn\.test\//, "")).join(" < ")); if (L.length > 12) L.shift(); };
    for (const f of ["replaceState", "pushState"]) { const o = history[f].bind(history); history[f] = (a, b, u) => { keep(f, u); return o(a, b, u); }; }
    addEventListener("hashchange", e => keep("hashchange", e.newURL)); });
  const stacks = []; p.on("pageerror", e => stacks.push(String(e.stack || e).split("\n").slice(0, 4).join(" | ")));
  let L = rng(seed * 10007);
  p.on("dialog", d => (L() < 0.6 ? d.accept(L() < 0.5 ? HOSTILE[Math.floor(L() * HOSTILE.length)] : undefined) : d.dismiss()).catch(() => {}));
  p.on("filechooser", fc => fc.setFiles(pick(files)).catch(() => {}));
  ctx.on("page", np => { if (np !== p) np.close().catch(() => {}); });
  let step = 0, errN = 0, reqN = 0;
  // dupappend counts only appends the sheet answered: a send that failed (offline, refused) and went again is a retry, not a second row
  const landed = []; p.on("response", r => { const q = r.request(), u = q.url().replace(/\?.*/, ""); if (!r.ok() || q.method() === "GET" || !/sheets\.googleapis.*:append/.test(u)) return;
    const b = q.postData() || "", t = Date.now(); if (landed.some(o => o.u === u && o.b === b && t - o.t < 5000)) find("dupappend", u.split("/values/")[1] + " " + b.slice(0, 200), "dup|" + b.slice(0, 80)); landed.push({ t, u, b }); });
  const find = (kind, detail, key) => { const k = kind + "|" + (key || detail); if (seen.has(k)) return; seen.add(k);
    const f = { step, kind, detail: String(detail).slice(0, 600), route: p.url().replace(/^.*?#/, "#").slice(0, 80), vp: p.viewportSize(), last: rec.steps.slice(-6) }; rec.findings.push(f);
    if (!process.env.QUIET) console.log(`  [${prof.name} ${seed}] step ${step} ${kind}: ${f.detail.slice(0, 160)} (${f.route})`); };
  rec.area = process.env.AREA || ""; rec.onboarded = replay ? !!replay.onboarded : !(AREA && AREA.setup) && /friend/.test(prof.name) && prof.name !== "friend-signed-out" && vp[0] < 900 && R() < 0.6;
  if (rec.onboarded) await onboard(h).catch(e => find("pageerror", "onboard: " + e.message));
  if (prof.plan) { await importPlan(h).catch(() => {}); const c = await h.ev("D").catch(() => null); if (c) h.sheet.load(c); }   // the import's writes go to the sheet too
  const settle = ms => p.waitForTimeout(ms);
  const saved = path.join(OUT, `${seed}-${prof.name}-${vp.join("x")}${process.env.MODE ? "-" + process.env.MODE : ""}${replay ? ".replay" : ""}.json`);
  const save = () => { fs.mkdirSync(OUT, { recursive: true }); fs.writeFileSync(saved, JSON.stringify(rec)); };   // also every 25 steps, so a frozen run keeps its trace
  const inApp = () => /^http:\/\/gn\.test\//.test(p.url());
  const back2app = async () => { if (!inApp()) { await p.goto("http://gn.test/#today").catch(() => {}); await settle(400); } };
  const ev = s => p.evaluate(s).catch(() => null);
  // candidates a user can hit: visible, on screen, the top element at its centre
  const focusOn = () => AREA && AREA.focus && L() < 0.75 ? AREA.focus : "";
  const cands = () => p.evaluate(sel => { const out = [], W = innerWidth, H = innerHeight, box = sel ? document.querySelector(sel) : document; if (!box) return out; if (box.tagName === "DETAILS") box.open = true;
    box.querySelectorAll("button,a[href],[data-a],[data-act],[data-r],input,select,textarea,summary,label,[role=button],[role=tab],[onclick],[tabindex]").forEach(el => {
      const r = el.getBoundingClientRect(); if (r.width < 2 || r.height < 2 || r.bottom < 0 || r.right < 0 || r.top > H || r.left > W || el.disabled) return;
      const x = Math.min(W - 1, Math.max(0, r.left + r.width / 2)), y = Math.min(H - 1, Math.max(0, r.top + r.height / 2)), top = document.elementFromPoint(x, y);
      if (!top || !(top === el || el.contains(top) || top.contains(el))) return;
      const href = el.getAttribute("href") || ""; if (/^https?:/.test(href) && !href.startsWith(location.origin)) return;
      out.push({ x: Math.round(x), y: Math.round(y), sig: [el.tagName, el.id, el.type || "", el.dataset.a || el.dataset.act || el.dataset.r || "", (el.textContent || el.value || "").trim().slice(0, 30)].join("|") }); });
    return out; }, focusOn()).catch(() => []) || [];
  const fields = () => p.evaluate(sel => { const out = [], box = sel ? document.querySelector(sel) : document; if (!box) return out; if (box.tagName === "DETAILS") box.open = true; box.querySelectorAll("input:not([type=file]):not([type=checkbox]):not([type=radio]):not([type=hidden]),textarea,[contenteditable=true]").forEach((el, i) => { const r = el.getBoundingClientRect(); if (r.width < 2 || r.height < 2 || el.disabled || el.readOnly) return;
    el.dataset.mk = i; out.push({ i, sig: [el.tagName, el.id, el.type, el.name || el.dataset.a || el.dataset.k || el.dataset.pk || "", el.placeholder || ""].join("|"), onScreen: r.bottom > 0 && r.top < innerHeight }); }); return out; }, focusOn()).catch(() => []) || [];
  const tap = async (x, y) => { if (opt.touch && L() < 0.7) await p.touchscreen.tap(x, y); else await p.mouse.click(x, y, { delay: L() < 0.2 ? 0 : 20 }); };
  const swipe = async (x0, y0, x1, y1) => { const n = 6; await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: x0, y: y0 }] });
    for (let i = 1; i <= n; i++) await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: x0 + (x1 - x0) * i / n, y: y0 + (y1 - y0) * i / n }] });
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] }); };
  let realSig = null;   // practice saves nothing (seed 16), so while it is open the logged sets are those of the last step before it. saving: a save still reads the sheet, and its set is not in D.log yet. stopHeld: the phone keeps such a set through a reload, until the sheet can be read
  const logSig = async () => { const l = await ev(() => { try { return window.__ev("PRACTICE ? 'practice' : D.log.map((v, i) => { const x = [...saving.keys(), ...rows.filter(y => y.s.some(z => [...stopHeld.values()].includes(z)))].find(y => y.r === i + 5); if (!x) return v; v = v.slice(); rowVals(x).forEach((c, k) => v[7 + k] = c); setLoads(x).forEach((c, k) => v[29 + k] = c); return v; })"); } catch (_) { return null; } }); return l === "practice" ? realSig : l ? realSig = sets(l) : null; };
  const queueLen = () => ev(() => (JSON.parse(localStorage.getItem("gl.queue") || "[]") || []).length);
  const clockOn = !!opt.now; let now = opt.now ? new Date(opt.now).getTime() : Date.now();

  const act = async (a) => {   // a = { k: kind, ... }; fills in its own random values when replaying is off
    const W = p.viewportSize().width, H = p.viewportSize().height;
    switch (a.k) {
      case "tap": case "rage": case "pair": { const c = await cands(); if (!c.length && a.x == null) return;
        const t = a.sig ? (c.find(e => e.sig === a.sig) || a) : pick(c); a.sig = t.sig; a.x = t.x; a.y = t.y;
        if (a.k === "tap") await tap(t.x, t.y);
        else if (a.k === "rage") { a.n = a.n || 3 + Math.floor(R() * 15); for (let i = 0; i < a.n; i++) { await p.mouse.click(t.x, t.y).catch(() => {}); if (L() < 0.5) await settle(Math.floor(L() * 40)); } }
        else { const u = a.sig2 ? (c.find(e => e.sig === a.sig2) || a.u) : pick(c); a.sig2 = u.sig; a.u = { x: u.x, y: u.y }; await Promise.all([p.mouse.click(t.x, t.y), p.mouse.click(u.x, u.y)]).catch(() => {}); }
        break; }
      case "pocket": { a.x = a.x ?? Math.floor(R() * W); a.y = a.y ?? Math.floor(R() * H); await tap(a.x, a.y); break; }
      case "type": { const f = await fields(); if (!f.length) return; const t = a.sig ? (f.find(e => e.sig === a.sig) || f[0]) : pick(f); a.sig = t.sig;
        if (a.v == null) { const r = R(); a.v = r < 0.03 ? BIG(1000000) : r < 0.08 ? BIG(100000) : r < 0.2 ? pick(HOSTILE) + pick(HOSTILE) : pick(HOSTILE); a.enter = R() < 0.3; a.blur = R() < 0.5; }
        { const big = /^BIG:(\d+)$/.exec(a.v); if (big) a.v = BIG(+big[1]); }   // a replay types the big text again, not its saved short form "BIG:<n>"
        if (!isBigTyped(a.v)) typed.add(a.v.trim());
        await p.evaluate(([i, v]) => { const el = document.querySelector(`[data-mk="${i}"]`); if (!el) return; el.scrollIntoView({ block: "center" }); el.focus();
          if (el.isContentEditable) el.textContent = v; else { const proto = el.tagName === "TEXTAREA" ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype; Object.getOwnPropertyDescriptor(proto, "value").set.call(el, v); }
          el.dispatchEvent(new InputEvent("input", { bubbles: true, data: v.slice(0, 50) })); }, [t.i, a.v]);
        if (a.enter) await p.keyboard.press("Enter").catch(() => {});
        if (a.blur) await p.evaluate(i => { const el = document.querySelector(`[data-mk="${i}"]`); if (el) { el.dispatchEvent(new Event("change", { bubbles: true })); el.blur(); } }, t.i).catch(() => {});
        a.v = isBigTyped(a.v) ? "BIG:" + a.v.length : a.v; break; }
      case "select": { a.r = a.r ?? R(); await p.evaluate(r => { const s = [...document.querySelectorAll("select")].filter(e => e.offsetParent); if (!s.length) return; const e = s[Math.floor(r * s.length)]; if (!e.options.length) return; e.selectedIndex = Math.floor(r * 7919) % e.options.length; e.dispatchEvent(new Event("change", { bubbles: true })); }, a.r); break; }
      case "scroll": { a.dy = a.dy ?? Math.floor((R() - 0.3) * 3000); a.x = a.x ?? Math.floor(R() * W); a.y = a.y ?? Math.floor(R() * H); await p.mouse.move(a.x, a.y); await p.mouse.wheel(R() < 0.2 ? a.dy : 0, a.dy); break; }
      case "swipe": { if (!a.pts) a.pts = [R() * W, R() * H, R() * W, R() * H].map(Math.floor); await swipe(...a.pts); break; }
      case "key": { a.key = a.key || pick(["Escape", "Tab", "Enter", "Backspace", "Space", "ArrowDown", "Shift+Tab", "Control+a", "Control+z"]); await p.keyboard.press(a.key); break; }
      case "back": await p.goBack({ timeout: 3000 }).catch(() => {}); break;
      case "fwd": await p.goForward({ timeout: 3000 }).catch(() => {}); break;
      case "nav": { a.h = a.h ?? (AREA && R() < 0.85 ? pick(AREA.routes) : R() < 0.8 ? pick(ROUTES) : pick(EXTRA_ROUTES)); await p.evaluate(h => { location.hash = "#" + h; }, a.h); break; }
      case "reload": { await settle(300); const before = await logSig(), q0 = await queueLen(); await p.reload({ timeout: 15000 }).catch(() => {}); await settle(900); const after = await logSig();
        if (before && after && before !== after) find("reloadloss", `logged sets differ after reload (queue ${q0} before): ` + firstDiff(before, after), "x" + step); break; }
      case "net": { a.m = a.m || pick(["ok", "ok", "offline", "hang", "refuse", "airplane", "online"]);
        if (a.m === "airplane") { await ctx.setOffline(true); h.state.mode = "offline"; } else if (a.m === "online") { await ctx.setOffline(false); h.state.mode = "ok"; } else { h.state.mode = a.m; }
        await p.evaluate(m => dispatchEvent(new Event(m === "airplane" || m === "offline" ? "offline" : "online")), a.m).catch(() => {}); break; }
      case "resize": { a.s = a.s || pick(SIZES); await p.setViewportSize({ width: a.s[0], height: a.s[1] }); break; }
      case "media": { a.c = a.c || pick(["dark", "light"]); a.rm = a.rm || pick(["reduce", "no-preference"]); await p.emulateMedia({ colorScheme: a.c, reducedMotion: a.rm }); break; }
      case "away": { a.ms = a.ms ?? pick([2000, 60000, 3600000, 9 * 3600000]);   // the app goes to the background, time passes, it comes back
        await p.evaluate(() => { Object.defineProperty(document, "visibilityState", { value: "hidden", configurable: true }); Object.defineProperty(document, "hidden", { value: true, configurable: true }); document.dispatchEvent(new Event("visibilitychange")); dispatchEvent(new Event("pagehide")); }).catch(() => {});
        if (clockOn) { await p.clock.fastForward(a.ms).catch(() => {}); now += a.ms; }
        await p.evaluate(() => { Object.defineProperty(document, "visibilityState", { value: "visible", configurable: true }); Object.defineProperty(document, "hidden", { value: false, configurable: true }); document.dispatchEvent(new Event("visibilitychange")); dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true })); dispatchEvent(new Event("focus")); }).catch(() => {}); break; }
      case "clock": { if (!clockOn) return; a.d = a.d ?? pick([-3650, -400, -1, 1, 1, 7, 30, 400, 3650, 0.5, "dst", "leap"]);
        const t = a.d === "dst" ? new Date("2027-03-28T00:59:30Z").getTime() : a.d === "leap" ? new Date("2028-02-29T23:59:40Z").getTime() : now + a.d * 864e5; now = t; await p.clock.setSystemTime(t).catch(() => {}); break; }
      case "file": { const c = await ev(() => { const f = [...document.querySelectorAll("input[type=file]")]; f.forEach((e, i) => e.dataset.mkf = i); return f.length; }); if (!c) return; a.i = a.i ?? Math.floor(R() * c); a.f = a.f || path.basename(pick(files));
        await p.setInputFiles(`[data-mkf="${a.i}"]`, path.join(OUT, "files", a.f), { timeout: 3000 }).catch(() => {}); break; }
      case "font": { a.z = a.z || pick(["200%", "100%", "rtl", "ltr"]); await p.evaluate(z => { const d = document.documentElement; if (z === "rtl" || z === "ltr") d.dir = z; else d.style.fontSize = z; }, a.z); break; }
    }
  };

  const check = async () => {
    if (!inApp()) { if (p.url() === "about:blank") { errN = h.errs.length; await back2app(); return; }   // back from the first page closes the app; reopen it
      if (/accounts\.google|chrome-error/.test(p.url())) { errN = h.errs.length; await back2app(); return; }
      find("leftapp", p.url().slice(0, 100), "left|" + p.url().replace(/\?.*/, "")); await back2app(); return; }
    for (; errN < h.errs.length; errN++) if (!/Access is denied for this document/.test(h.errs[errN])) find("pageerror", (stacks.find(x => x.includes(h.errs[errN].replace(/^\w+: /, "").slice(0, 40))) || h.errs[errN]), h.errs[errN].slice(0, 120));
    for (; reqN < reqs.length; reqN++) { const q = reqs[reqN], bad = /\bNaN\b|"undefined"|\[object Object\]|\bInfinity\b/.exec(q.b);
      if (bad && ![...typed].some(t => t && q.b.includes(t))) find("badwrite", bad[0] + " in " + q.b.slice(Math.max(0, bad.index - 120), bad.index + 80), "bw|" + bad[0]);
    }
    const s = await ev(() => { const de = document.documentElement, b = document.body; if (!b) return null; const txt = b.innerText || "";
      // the page clips sideways overflow (overflow-x: clip), so look for content cut off at the right edge instead:
      // a visible element past the screen edge that no sideways-scrolling box holds, not moving, not a ghost
      let wide = 0, who = ""; const W = innerWidth, roots = new Set([de, b, document.getElementById("app")]);
      if (window.__mkN = (window.__mkN || 0) + 1, window.__mkN % 8 === 0) for (const el of document.querySelectorAll("#app *")) { const r = el.getBoundingClientRect();
        if (r.right <= W + 2 || r.width === 0 || r.height === 0 || r.left >= W || el.closest(".wkghost") || el.getAnimations?.({ subtree: false }).length) continue;
        let p = el.parentElement, held = false; while (p && !roots.has(p)) { const o = getComputedStyle(p); if (/auto|scroll|hidden|clip/.test(o.overflowX) || o.position === "fixed" || p.getAnimations?.().length) { held = true; break; } p = p.parentElement; }
        if (held || getComputedStyle(el).position === "fixed" || getComputedStyle(el).visibility === "hidden") continue;
        wide = Math.round(r.right - W); who = el.tagName + "." + [...el.classList].join(".") + (el.id ? "#" + el.id : "") + " '" + (el.textContent || "").trim().slice(0, 30) + "'"; break; }
      return { wide, who, txt: txt.slice(0, 200000), len: txt.trim().length, ob: !!document.querySelector("#ob:not([hidden]), .ob") }; });
    if (!s) return;
    if (s.wide > 2 && document_dir_ok()) find("cutoff", `${s.wide}px cut off at the right edge at ${p.viewportSize().width}px: ${s.who}`, "w|" + s.who + "|" + p.url().replace(/^.*?#/, "").split("/")[0]);
    let t = s.txt; for (const x of typed) if (x && x.length > 1) t = t.split(x).join(" ");
    const m = /(^|[^\w])(NaN|undefined|Infinity|\[object Object\])([^\w]|$)/.exec(t); if (m) find("badtext", m[2] + ": …" + t.slice(Math.max(0, m.index - 80), m.index + 60).replace(/\s+/g, " ") + "…", "bt|" + m[2] + "|" + t.slice(Math.max(0, m.index - 30), m.index).replace(/\s+/g, " "));
    if (s.len < 5) find("blank", "the page shows no text", "blank|" + p.url().replace(/^.*?#/, ""));
  };
  let dirSet = false; const document_dir_ok = () => !dirSet;   // RTL forced by the monkey is not the app's layout
  const hatch = async () => {   // the escape hatch a real user has: back online, close things, go to Today
    await ctx.setOffline(false); h.state.mode = "ok"; await p.keyboard.press("Escape").catch(() => {}); await back2app();
    await p.evaluate(() => { document.documentElement.dir = ""; document.documentElement.style.fontSize = ""; location.hash = "#" + home; }).catch(() => {}); dirSet = false; await settle(800);
    if (await ev(() => location.hash) !== "#" + home) { await p.evaluate(x => { location.hash = "#" + x; }, home).catch(() => {}); await settle(1500); }   // a second try, as a user would
    const ok = await ev(() => { const v = document.getElementById("view"), tabs = document.getElementById("tabs"); return { v: v ? v.innerText.trim().length : 0, vt: v ? v.innerText.trim().replace(/\s+/g, " ").slice(0, 140) : "", tabs: tabs && !tabs.hidden, at: location.hash, ob: !!document.getElementById("onboard"), splash: !!document.querySelector("#view .splash"), spin: !!document.querySelector("#view .splash .spin"), txt: (document.querySelector("#view .splash") || {}).innerText?.trim().slice(0, 120) || "" }; });
    if (ok && ok.splash) {   // signed out, sheet picker or a setup screen: a spinner still turning after 8 s is stuck; else start again
      if (ok.spin) { await settle(8000); const still = await ev(() => !!document.querySelector("#view .splash .spin")); if (still) find("stuck", "a setup spinner still turns 8 s after the network came back: " + ok.txt, "spin|" + ok.txt.slice(0, 40)); }
      rec.resets = (rec.resets || 0) + 1; await p.evaluate(() => { localStorage.clear(); sessionStorage.clear(); indexedDB.deleteDatabase && indexedDB.databases && indexedDB.databases().then(l => l.forEach(d => indexedDB.deleteDatabase(d.name))); }).catch(() => {});
      await p.reload().catch(() => {}); await settle(800); return; }
    if (ok && AREA && AREA.setup && !ok.ob) { rec.resets = (rec.resets || 0) + 1; await p.evaluate(() => { localStorage.setItem("gl.onboarded", "false"); localStorage.removeItem("gl.obDraft"); }).catch(() => {}); await p.reload().catch(() => {}); await settle(800); return; }   // setup area: start setup again
    if (ok && !ok.ob && (ok.v < 5 || !ok.tabs || ok.at !== "#" + home)) find("stuck", `#${home} does not come back (tab bar ${ok.tabs ? "shown" : "hidden"}, page ${ok.at}): ${ok.vt.slice(0, 60)} | nav: ${(await ev(() => (window.__navlog || []).slice(-4).join(" || "))) || ""}`, "stuck|" + (rec.steps.slice(-1)[0] || {}).k);
  };
  const bad = v => { const m = /^(NaN|undefined|Infinity|-Infinity|\[object Object\]|null)$/.exec(String(v).trim()); return m && ![...typed].includes(String(v).trim()) ? m[1] : ""; };
  const sets = rows => { const o = (rows || []).map(r => [...[0, 1, 2, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 29, 30, 31, 32, 33].map(c => String((r || [])[c] ?? "").trim())]);
    while (o.length && o[o.length - 1].every(v => v === "")) o.pop(); return JSON.stringify(o); };   // rows past the last set (formula columns only) are not data
  const audit = async () => {   // follow the data: storage, sheet, later use, reload, second phone
    step = "audit"; await hatch(); h.state.mode = "ok"; await ctx.setOffline(false);
    if (await ev(() => window.__ev("PRACTICE"))) { rec.practice = true; await p.evaluate(() => window.__ev("endPractice()")).catch(() => {}); await settle(2500); }   // practice holds real changes back until it ends (seed 2929); after it, every one must still leave
    for (let i = 0; i < 45 && await queueLen(); i++) { /* a write that hung waits for its 20 s time-out first */ await p.evaluate(() => dispatchEvent(new Event("online"))).catch(() => {}); await settle(700); }
    const q = await queueLen(); rec.audit = { queueLeft: q };
    if (q) { rec.audit.queue = await ev(() => (JSON.parse(localStorage.getItem("gl.queue") || "[]") || []).slice(0, 3).map(x => (x.data || []).map(d => d.range).join(", ").slice(0, 200)));
      rec.audit.badge = await ev(() => { const b = document.querySelector(".sync, #sync, [data-sync]"); return b ? b.textContent.trim().slice(0, 120) : ""; });
      rec.audit.signedIn = await ev(() => { try { return !!window.__ev("token()"); } catch (_) { return null; } });
      rec.audit.lastSheetCalls = h.sheet.log.slice(-5);
      if (rec.audit.signedIn) find("queuestuck", `${q} writes still wait 30 s after the network came back, signed in: ${rec.audit.queue.join(" | ")}`, "qs"); }
    // 2 phone storage
    const st = await p.evaluate(() => { const out = { bad: [], cells: [] }; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (!/^gl\./.test(k)) continue; try { JSON.parse(localStorage.getItem(k)); } catch (_) { out.bad.push(k); } }
      let D = null; try { D = window.__ev("D"); } catch (_) {} if (D) for (const t of ["log", "daily", "prog", "lib", "mach", "tape", "targets", "review"]) (D[t] || []).forEach((r, i) => (r || []).forEach((v, j) => { if (typeof v === "number" && isFinite(v)) return; if (typeof v !== "string" && v != null) out.cells.push([t, i, j, typeof v + ":" + String(v)]); else out.cells.push([t, i, j, v]); }));
      out.cells = out.cells.filter(c => /^(NaN|undefined|Infinity|-Infinity|\[object Object\]|null)$|^(number|object|boolean):/.test(String(c[3]).trim())); return out; }).catch(() => ({ bad: [], cells: [] }));
    st.bad.forEach(k => find("storage", k + " does not parse as JSON", "st|" + k));
    st.cells.filter(c => bad(c[3]) || /^(number|object|boolean):/.test(c[3])).slice(0, 5).forEach(c => find("storage", `phone copy ${c[0]} row ${c[1]} column ${c[2]} holds ${c[3]}`, "stc|" + c[0] + "|" + c[2] + "|" + c[3]));
    // 3 the sheet
    for (const g of h.sheet.tabs.values()) for (const [k, v] of g.cells) { const b = bad(v); if (b && !(b === "null" && g.title === "App settings")) find("badwrite", `${g.title} row ${Math.floor(k / 1000) + 1} column ${k % 1000 + 1} holds ${v}`, "sh|" + g.title + "|" + (k % 1000) + "|" + b); }
    h.sheet.formulas.filter(f => [...typed].some(t => t.length >= 4 && /^[=+@]/.test(t) && f.v.includes(t))).forEach(f => find("sheetformula", `${f.range} written as a formula: ${f.v.slice(0, 80)}`, "fx|" + f.range.split("!")[0] + "|" + f.v.slice(0, 20)));
    rec.audit.unknownCalls = [...new Set(h.sheet.unknown)].slice(0, 20);
    // 4 later use: every page draws on the final data
    for (const r of ROUTES) { await p.evaluate(x => { location.hash = "#" + x; }, r).catch(() => {}); await settle(350); step = "audit:" + r; await check().catch(() => {}); }
    // 5 reload
    const s0 = sets(await ev(() => window.__ev("D").log)), set0 = await ev(() => localStorage.getItem("gl.settings"));
    await p.reload().catch(() => {}); await settle(2500); step = "audit:reload"; await check().catch(() => {});
    const s1 = sets(await ev(() => window.__ev("D").log)); if (s0 !== s1) find("reloadloss", "the logged sets differ after the final reload: " + firstDiff(s0, s1), "final");
    // 6 second phone on the same sheet
    if (q) { rec.audit.device2 = "skipped: " + q + " writes still queued"; return; }
    const set1 = JSON.parse(set0 || "{}"), h2 = await open({ sheet: h.sheet, token: true, vp: [390, 844], now: clockOn ? new Date(now).toISOString().slice(0, 19) : undefined, settings: Object.assign({}, set1), hash: "#train" });
    try { await h2.page.waitForTimeout(3500); const s2 = sets(await h2.ev("D.log").catch(() => null)), s1b = sets(await ev(() => window.__ev("D").log));
      if (s2 !== s1b) find("device2", "a second phone on the same sheet sees other logged sets: " + firstDiff(s1b, s2), "d2");
      h2.errs.forEach(e => find("device2", "second phone page error: " + e, "d2e|" + e.slice(0, 80))); rec.audit.device2 = "compared"; }
    finally { await h2.browser.close().catch(() => {}); }
  };
  const firstDiff = (a, b) => { try { const x = JSON.parse(a), y = JSON.parse(b); for (let i = 0; i < Math.max(x.length, y.length); i++) if (JSON.stringify(x[i]) !== JSON.stringify(y[i])) return `row ${i}: ${JSON.stringify(x[i])} vs ${JSON.stringify(y[i])}`; } catch (_) {} return "(lengths " + a.length + " / " + b.length + ")"; };
  /* Set loops instead of random steps (MODE):
       nav   T24: fast loops through the pages and sub-pages (0 to 60 ms apart), with back and forward mashed in between
       back  C23: the back button mashed 25 times to leave, from every page of the area, with a sheet or box open first
       leak  T51: the area's heavy pages opened again and again (steps times); heap, DOM nodes and listeners after a GC
             every 25 rounds must not keep growing */
  const special = async mode => {
    const routes = AREA ? AREA.routes.concat(ROUTES.filter(r => !AREA.routes.includes(r)).slice(0, 4)) : ROUTES;
    if (mode === "nav") for (step = 0; step < steps; step++) {
      const a = R() < 0.15 ? { k: R() < 0.7 ? "back" : "fwd" } : { k: "nav", h: pick(routes) }; rec.steps.push(a);
      if (a.k === "nav") await p.evaluate(x => { location.hash = "#" + x; }, a.h).catch(() => {}); else await p.evaluate(k => k === "back" ? history.back() : history.forward(), a.k).catch(() => {});
      await settle(Math.floor(R() * 60)); if (step % 10 === 9) { await settle(250); await check().catch(() => {}); }
      if (step % 100 === 99) { await hatch(); await metric(); }
    }
    if (mode === "back") for (const r of routes) for (let round = 0; round < Math.max(1, Math.round(steps / 100)); round++) {
      step = r + ":" + round; await back2app(); await p.evaluate(x => { location.hash = "#" + x; }, r).catch(() => {}); await settle(500);
      const c = await cands(); for (let i = 0; i < 3 && c.length; i++) { const t = pick(c); rec.steps.push({ k: "tap", sig: t.sig, x: t.x, y: t.y }); await tap(t.x, t.y).catch(() => {}); await settle(150); }   // open something first
      const f = await fields(); if (f.length) { const t = pick(f); rec.steps.push({ k: "type", sig: t.sig, v: "81.5" }); await p.evaluate(i => { const el = document.querySelector(`[data-mk="${i}"]`); if (el) { el.value = "81.5"; el.dispatchEvent(new InputEvent("input", { bubbles: true })); } }, t.i).catch(() => {}); }
      for (let i = 0; i < 25; i++) { rec.steps.push({ k: "back" }); await p.goBack({ timeout: 1500 }).catch(() => {}); await settle(Math.floor(R() * 80)); if (!inApp()) break; }
      await settle(300); if (inApp()) await check().catch(() => {}); else { errN = h.errs.length; await back2app(); }   // left the app: the next open must still be whole
      await settle(600); await check().catch(() => {});
    }
    if (mode === "leak") { const heavy = AREA ? [...AREA.routes, AREA.routes[0] === "today" ? "plan" : "today"] /* a page opened again needs a page between */ : ["progress", "progress/strength", "progress/body", "progress/review", "plan/build", "me", "train"];
      for (step = 0; step < steps; step++) { for (const r of heavy) { await p.evaluate(x => { location.hash = "#" + x; }, r).catch(() => {}); await settle(60); }
        if (step % 25 === 24) { await p.evaluate(x => { location.hash = "#" + x; }, heavy[0]).catch(() => {}); await settle(400); await metric(); await check().catch(() => {}); } }
      const m = rec.metrics.slice(1); if (m.length >= 4) { const a = m[0], b = m[m.length - 1], mid = m[Math.floor(m.length / 2)];
        if (b.heap > a.heap * 1.5 + 3 && b.heap > mid.heap) find("leak", `JS heap after a GC grows with each round of ${heavy.join(", ")}: ${m.map(x => x.heap).join(" > ")} MB`, "leakheap");
        if (b.nodes > a.nodes * 1.5 + 500 && b.nodes > mid.nodes) find("leak", `DOM nodes grow: ${m.map(x => x.nodes).join(" > ")}`, "leaknodes");
        if (b.listeners > a.listeners + 200 && b.listeners > mid.listeners) find("leak", `event listeners grow: ${m.map(x => x.listeners).join(" > ")}`, "leaklisteners"); } }
  };
  const metric = async () => { try { await cdp.send("HeapProfiler.collectGarbage"); const m = await cdp.send("Performance.getMetrics"), g = k => (m.metrics.find(x => x.name === k) || {}).value;
    rec.metrics.push({ step, heap: Math.round(g("JSHeapUsedSize") / 1e5) / 10, nodes: g("Nodes"), listeners: g("JSEventListeners") }); } catch (_) {} };
  await cdp.send("Performance.enable").catch(() => {});
  const plan = replay ? replay.steps.slice(0, upto || replay.steps.length) : null, N = plan ? plan.length : steps;
  await metric();
  const MODE = process.env.MODE || ""; rec.mode = MODE;
  if (MODE) await special(MODE);
  for (step = 0; !MODE && step < N; step++) {
    const a = plan ? Object.assign({}, plan[step]) : { k: pickW(WEIGHTS) }; L = rng(seed * 10007 + step + 1);
    if (a.k === "font" && /rtl/.test(a.z || "")) dirSet = true;
    const t0 = Date.now(), slow = await Promise.race([logSig().then(() => act(a)).then(() => 0, e => { if (!/Target closed|has been closed/.test(e.message)) a.err = e.message.slice(0, 120); return 0; }), new Promise(r => setTimeout(() => r(1), 30000))]);
    if (slow || Date.now() - t0 > 15000) { rec.steps.push(a); find("freeze", `the page did not answer for ${Math.round((Date.now() - t0) / 1000)} s after: ${JSON.stringify(a).slice(0, 200)}`, "freeze|" + a.k);
      if (slow) { save(); await h.browser.close().catch(() => {}); return { file: saved, findings: rec.findings }; } }
    if (a.k === "font" && a.z === "rtl") dirSet = true; if (a.k === "font" && a.z === "ltr") dirSet = false;
    if (rec.steps[rec.steps.length - 1] !== a) rec.steps.push(a); await settle(a.k === "reload" ? 50 : 120 + Math.floor(L() * 120)); if (step % 25 === 24) save();
    if (await Promise.race([check().then(() => 0, e => { a.cerr = e.message.slice(0, 80); return 0; }), new Promise(r => setTimeout(() => r(1), 30000))])) {
      find("freeze", "the page did not answer a 30 s check after: " + JSON.stringify(a).slice(0, 200), "freeze|check"); save(); await h.browser.close().catch(() => {}); return { file: saved, findings: rec.findings }; }
    if (step % 50 === 49) { await hatch(); await check().catch(() => {}); await metric(); }
  }
  if (process.env.DUMP) console.log("DUMP", JSON.stringify(await h.ev(process.env.DUMP).catch(e => e.message)), process.env.DUMP_SHEET ? JSON.stringify(h.sheet.read(process.env.DUMP_SHEET)) : "");   // debugging a replay
  await hatch(); await metric();
  if (!process.env.NO_AUDIT) await audit().catch(e => find("pageerror", "audit: " + e.message, "audit"));
  // leak: compare heap and DOM nodes on Today after the first and the last hatch (both on Today, after a GC)
  const m = rec.metrics; if (m.length >= 6) { const a = m[1], b = m[m.length - 1]; if (b.heap > a.heap * 2 + 20) find("leak", `JS heap ${a.heap} MB at step ${a.step} -> ${b.heap} MB at step ${b.step}`, "heap");
    if (b.listeners > a.listeners * 3 + 500) find("leak", `event listeners ${a.listeners} -> ${b.listeners}`, "listeners"); }
  await h.browser.close().catch(() => {});
  save(); return { file: saved, findings: rec.findings };
}

(async () => {
  const a = process.argv.slice(2);
  if (a[0] === "--replay") { const r = JSON.parse(fs.readFileSync(a[1], "utf8")); r.onboarded = r.onboarded && r.profile !== "friend-signed-out";
    const res = await run({ seed: r.seed, steps: 0, profile: r.profile, vp: r.vp, replay: r, upto: +a[2] || 0 });
    console.log(`replayed ${a[2] || r.steps.length} steps: ${res.findings.length} findings`); res.findings.forEach(f => console.log(`  step ${f.step} ${f.kind}: ${f.detail.slice(0, 200)}`)); process.exitCode = res.findings.length ? 1 : 0; return; }
  const seed = +(a[0] || Date.now() % 1e6), steps = +(a[1] || 300), runs = +(process.env.RUNS || 1);
  const vpOf = v => VPS[v] || (/^\d+x\d+$/.test(v || "") ? v.split("x").map(Number) : null);
  if (runs === 1) { const prof = process.env.PROFILE || (AREA && AREA.profile) || PROFILES[seed % PROFILES.length].name, vp = vpOf(process.env.VP) || Object.values(VPS)[seed % Object.keys(VPS).length];
    const t0 = Date.now(), res = await run({ seed, steps, profile: prof, vp }).catch(e => ({ file: "(harness stopped: " + e.message.split("\n")[0] + ")", findings: [], stopped: true }));
    if (res.stopped) process.exitCode = 1;   // a crashed harness must not pass the nightly job
    console.log(`seed ${seed} ${prof} ${vp.join("x")}: ${steps} steps in ${Math.round((Date.now() - t0) / 1000)} s, ${res.findings.length} findings -> ${res.file}`);
    if (process.env.FAIL_ON) { const k = process.env.FAIL_ON.split(","), bad = res.findings.filter(f => k.includes(f.kind)); bad.forEach(f => console.log(`FAIL ${f.kind} at step ${f.step} ${f.route}: ${f.detail.slice(0, 300)}`)); if (bad.length) process.exitCode = 1; }
    return; }
  // several runs: each in its own process, JOBS at a time
  const jobs = Math.max(1, +process.env.JOBS || 2), queue = Array.from({ length: runs }, (_, i) => seed + i); let n = 0;
  await Promise.all(Array.from({ length: jobs }, async () => { while (queue.length) { const s = queue.shift();
    await new Promise(res => { const c = spawn(process.execPath, [__filename, String(s), String(steps)], { env: Object.assign({}, process.env, { RUNS: "1" }), stdio: ["ignore", "pipe", "pipe"] });
      let out = ""; c.stdout.on("data", d => out += d); c.stderr.on("data", d => out += d); c.on("close", () => { n++; console.log(`[${n}/${runs}] ` + out.trim().split("\n").slice(-1)[0]); res(); }); }); } }));
})();
