/* Accessibility and layout hunter. Not a pass/fail test: it measures every main page in many screen states and lists
   what breaks, so each finding can get its own failing test in cases/ before it is fixed.
   States: browser zoom 150% and 200% on a phone (390 px wide shows as 260 and 195 CSS px), foldable cover (280) and
   open (600), split screen, tablet, PC 1366 at 100% and 200% (683), 1920, 2560, phone landscape, the app's own Larger
   text, bold text, right-to-left, light and dark, and a theme switch with no redraw.
   Per page: sideways scroll, things off the right edge, text cut by its box, tap targets under 24 px (WCAG 2.2 AA 2.5.8)
   and under 44 px (the app's aim), tap targets on top of each other, fixed bars that leave little room to read,
   axe-core problems (every impact), and with KEYS=1 a keyboard walk: focus with no visible ring, focus on hidden things,
   things that act on a click but cannot be reached by Tab.
   Run: node tools/test/a11y-hunt.js [state ...]   ONLY_ROUTES=today,train  WHO=owner|friend-3wk
   Output: /tmp/fr/a11y-hunt.json, pictures of flagged screens in /tmp/fr/a11yh/. Needs axe-core (npm i --no-save axe-core). */
const { open } = require("./lib.js"), { PROFILES, ROUTES, onboard } = require("./friends.js"), fs = require("fs");
let axe = null; try { axe = fs.readFileSync(require.resolve("axe-core/axe.min.js", { paths: [process.cwd(), __dirname] }), "utf8"); } catch (_) { console.log("note: axe-core is not installed, axe checks skipped"); }
const BOLD = "*{font-weight:700!important}";
// name: [width, height, touch, extra]
const STATES = {
  "zoom200-phone": [195, 422, true], "zoom150-phone": [260, 562, true], "fold-cover-280": [280, 653, true], "phone-320": [320, 568, true],
  "phone-390": [390, 844, true], "fold-open-600": [600, 900, true], "split-717": [717, 1024, true], "tablet-1024": [1024, 768, true],
  "pc-zoom200": [683, 384, false], "pc-1366": [1366, 768, false], "pc-1920": [1920, 1080, false], "pc-2560": [2560, 1440, false],
  "land-844": [844, 390, true], "land-667": [667, 375, true], "land-568": [568, 320, true],
  "textxl-320": [320, 568, true, { settings: { ts: "xl" } }], "bold-320": [320, 568, true, { css: BOLD }],
  "rtl-390": [390, 844, true, { rtl: true }], "dark-390": [390, 844, true, { settings: { theme: "dark" } }], "light-390": [390, 844, true, { settings: { theme: "light" } }],
  "dark-1366": [1366, 768, false, { settings: { theme: "dark" } }], "flip-390": [390, 844, true, { settings: { theme: "light" }, flip: "dark" }],
  "contrast-more-390": [390, 844, true, { settings: { contrast: "more", theme: "dark" } }]
};
const pick = process.argv.slice(2), routes = process.env.ONLY_ROUTES ? process.env.ONLY_ROUTES.split(",") : ROUTES;
const who = PROFILES.find(p => p.name === (process.env.WHO || "owner"));
// Runs in the page: every measure for the page as it is now
const MEASURE = () => {
  const W = innerWidth, H = innerHeight, cs = e => getComputedStyle(e);
  const vis = e => { const b = e.getBoundingClientRect(), s = cs(e); return b.width > 0 && b.height > 0 && s.visibility !== "hidden" && +s.opacity !== 0 && !e.closest("[hidden],.sheet:not(.on),[aria-hidden=true]"); };
  const name = e => ((e.getAttribute("aria-label") || e.textContent || e.value || e.placeholder || e.className || e.tagName) + "").trim().replace(/\s+/g, " ").slice(0, 50);
  const path = e => { const p = []; for (let x = e; x && x !== document.body && p.length < 4; x = x.parentElement) p.unshift(x.tagName.toLowerCase() + (x.id ? "#" + x.id : "") + (x.classList[0] ? "." + x.classList[0] : "")); return p.join(">"); };
  const scrollerX = e => { for (let x = e.parentElement; x && x !== document.body; x = x.parentElement) { const o = cs(x).overflowX; if (o === "auto" || o === "scroll") return x; } return null; };
  const clipperX = e => { for (let x = e.parentElement; x && x !== document.body; x = x.parentElement) { const o = cs(x).overflowX; if (o === "hidden" || o === "clip") return x; } return null; };
  const TAP = "button,a[href],[role=button],input:not([type=hidden]),select,textarea,summary,[data-act],[tabindex]:not([tabindex='-1'])";
  const taps = [...document.querySelectorAll(TAP)].filter(vis);
  const pinned = e => { for (let x = e; x && x !== document.body; x = x.parentElement) { const p = cs(x).position; if (p === "fixed" || p === "sticky") return true; } return false; };
  const tapInfo = taps.map(e => { const b = e.getBoundingClientRect(); return { e, b, n: name(e), w: Math.round(b.width), h: Math.round(b.height), pin: pinned(e) }; });
  // WCAG 2.2 2.5.8: a target under 24 px still passes when a 24 px circle on its centre touches no other target (spacing),
  // or when it sits inside a sentence (inline link)
  const small = tapInfo.filter(t => (t.w < 24 || t.h < 24) && !(cs(t.e).display === "inline" && t.e.parentElement && [...t.e.parentElement.childNodes].some(n => n.nodeType === 3 && n.textContent.trim().length > 3)))
    .filter(t => { const cx = t.b.left + t.b.width / 2, cy = t.b.top + t.b.height / 2; return tapInfo.some(o => o !== t && !o.e.contains(t.e) && !t.e.contains(o.e) && o.pin === t.pin && Math.max(o.b.left - cx, 0, cx - o.b.right) ** 2 + Math.max(o.b.top - cy, 0, cy - o.b.bottom) ** 2 < 144); });
  // off the right or left edge with no sideways-scrolling box around it, or cut off by a hidden-overflow box
  const off = [], cut = [];
  for (const e of document.querySelectorAll("body *")) {
    if (!vis(e) || e.closest("svg")) continue; const b = e.getBoundingClientRect();
    const leaf = [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()) || e.matches(TAP);
    if (!leaf) continue;
    if ((b.right > W + 1 || b.left < -1) && b.top < H * 4 && !scrollerX(e)) { const c = clipperX(e); (c && c !== document.documentElement ? cut : off).push({ n: name(e), at: path(e), l: Math.round(b.left), r: Math.round(b.right) }); }
    const s = cs(e);
    if ((s.overflowX === "hidden" || s.overflowX === "clip" || s.textOverflow === "ellipsis") && e.scrollWidth > e.clientWidth + 2 && e.textContent.trim()) cut.push({ n: name(e), at: path(e), why: "wide", sw: e.scrollWidth, cw: e.clientWidth });
    else if ((s.overflowY === "hidden" || s.overflowY === "clip") && !s.webkitLineClamp?.match(/\d/) && e.scrollHeight > e.clientHeight + 3 && e.clientHeight > 0 && e.textContent.trim() && !e.matches(".sheet,#app,main")) cut.push({ n: name(e), at: path(e), why: "tall", sh: e.scrollHeight, ch: e.clientHeight });
  }
  // tap targets that sit on top of each other (neither holds the other)
  const overlap = [];
  for (let i = 0; i < tapInfo.length && overlap.length < 15; i++) for (let j = i + 1; j < tapInfo.length; j++) {
    const a = tapInfo[i], c = tapInfo[j]; if (a.pin !== c.pin || a.e.contains(c.e) || c.e.contains(a.e) || a.e.closest("label") === c.e.closest("label") && a.e.closest("label")) continue;
    const x = Math.min(a.b.right, c.b.right) - Math.max(a.b.left, c.b.left), y = Math.min(a.b.bottom, c.b.bottom) - Math.max(a.b.top, c.b.top);
    if (x > 6 && y > 6 && a.b.top < H && c.b.top < H) { const top = document.elementFromPoint(Math.max(a.b.left, c.b.left) + x / 2, Math.max(a.b.top, c.b.top) + y / 2); overlap.push({ a: a.n, b: c.n, x: Math.round(x), y: Math.round(y), onTop: top ? name(top) : null }); }
  }
  // fixed or sticky bars: how much of the window is left to read
  let topBar = 0, botBar = 0;
  for (const e of document.querySelectorAll("body *")) { const s = cs(e); if ((s.position === "fixed" || s.position === "sticky") && vis(e)) { const b = e.getBoundingClientRect(); if (b.width < W * 0.6 || b.height > H * 0.95) continue; if (b.top <= 2) topBar = Math.max(topBar, b.bottom); else if (b.bottom >= H - 2) botBar = Math.max(botBar, H - b.top); } }
  const tiny = [...new Set([...document.querySelectorAll("body *")].filter(e => [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim().length > 1) && vis(e) && parseFloat(cs(e).fontSize) * (parseFloat(cs(document.body).zoom) || 1) < 12).map(name))];
  return { W, H, sideways: document.scrollingElement.scrollWidth - W, off: off.slice(0, 15), offN: off.length, cut: cut.slice(0, 15), cutN: cut.length,
    under24: small.map(t => `${t.n} ${t.w}x${t.h}`).slice(0, 20), under24N: small.length,
    under44N: tapInfo.filter(t => t.w < 44 || t.h < 44).length, taps: tapInfo.length, overlap, readRoom: Math.round(H - topBar - botBar), topBar: Math.round(topBar), botBar: Math.round(botBar), tiny: tiny.slice(0, 12) };
};
// Runs in the page: Tab through the page; returns problems
const KEYWALK_INIT = () => { window.__kw = []; document.addEventListener("focusin", e => { const t = e.target, s = getComputedStyle(t), b = t.getBoundingClientRect();
  const ring = (s.outlineStyle !== "none" && parseFloat(s.outlineWidth) > 0) || (s.boxShadow && s.boxShadow !== "none");
  const shown = b.width > 0 && b.height > 0 && s.visibility !== "hidden" && !t.closest("[hidden],.sheet:not(.on),[aria-hidden=true]") && +s.opacity !== 0;
  const onScreen = b.bottom > 0 && b.top < innerHeight && b.right > 0 && b.left < innerWidth;
  window.__kw.push({ n: ((t.getAttribute("aria-label") || t.textContent || t.value || t.placeholder || t.className || t.tagName) + "").trim().replace(/\s+/g, " ").slice(0, 40), tag: t.tagName, ring, shown, onScreen }); }, true); };
(async () => {
  const out = [], dir = "/tmp/fr/a11yh"; fs.mkdirSync(dir, { recursive: true });
  const list = Object.entries(STATES).filter(([k]) => !pick.length || pick.some(p => k.includes(p)));
  const JOBS = +process.env.JOBS || 3; let next = 0;
  const one = async ([state, [w, hgt, touch, x = {}]]) => {
    const opt = Object.assign({}, who.opt, { vp: [w, hgt], touch, hash: "#today" }); if (x.settings) opt.settings = Object.assign({}, opt.settings || {}, x.settings);
    const h = await open(opt);
    // fade-ins make axe read half-drawn colours, so animations are off unless MOTION=1
    if (!process.env.MOTION) await h.page.emulateMedia({ reducedMotion: "reduce" });
    if (who.name !== "owner") await onboard(h);
    if (x.css) await h.page.addStyleTag({ content: x.css });
    if (x.rtl) await h.page.evaluate(() => document.documentElement.dir = "rtl");
    if (axe) await h.page.evaluate(s => (0, eval)(s), axe);
    if (process.env.KEYS) await h.page.evaluate(KEYWALK_INIT);
    for (const r of routes) {
      await h.page.evaluate(r => location.hash = "#" + r, r); await h.page.waitForTimeout(700);
      if (x.flip) { await h.ev(`settings.theme = "${x.flip}"; applyTheme()`); await h.page.waitForTimeout(150); }
      const a = await h.page.evaluate(MEASURE).catch(e => ({ err: String(e) }));
      if (axe) a.axe = await h.page.evaluate(() => axe.run(document, { resultTypes: ["violations"] }).then(x => x.violations.map(v => ({ id: v.id, impact: v.impact, n: v.nodes.length, els: v.nodes.slice(0, 4).map(n => n.target.join(" ") + (n.any[0] && n.any[0].data && n.any[0].data.contrastRatio ? " ratio " + n.any[0].data.contrastRatio + " " + n.any[0].data.fgColor + "/" + n.any[0].data.bgColor : "")) })))).catch(e => [{ id: "axe-error", n: 0, els: [String(e)] }]);
      if (process.env.KEYS) {
        await h.page.evaluate(() => { window.__kw = []; document.activeElement && document.activeElement.blur(); window.scrollTo(0, 0); });
        for (let i = 0; i < 120; i++) await h.page.keyboard.press("Tab");
        const kw = await h.page.evaluate(() => window.__kw);
        // things that do something on a click but are not buttons, links or fields and have no tabindex
        const deaf = await h.page.evaluate(() => [...document.querySelectorAll("[data-act],[data-r],[data-v],[onclick]")].filter(e => !e.matches("button,a[href],input,select,textarea,summary,[tabindex],label") && !e.closest("button,a[href],label") && e.getBoundingClientRect().width > 0 && !e.closest("[hidden],.sheet:not(.on)")).map(e => (e.tagName + "." + e.className + " " + (e.getAttribute("data-act") || "") + " " + e.textContent.trim().slice(0, 30)).replace(/\s+/g, " ")));
        a.keys = { stops: kw.length, noRing: [...new Set(kw.filter(k => !k.ring && k.shown).map(k => k.tag + " " + k.n))].slice(0, 20), hidden: [...new Set(kw.filter(k => !k.shown).map(k => k.tag + " " + k.n))].slice(0, 15), deaf: [...new Set(deaf)].slice(0, 20), deafN: deaf.length };
        // Tab from the top: does the tab bar come before the page? (skip link)
        await h.page.evaluate(() => window.__kw = []);
      }
      const flag = a.sideways > 0 || a.offN || a.cutN || a.under24N || (a.axe || []).some(v => /serious|critical/.test(v.impact)) || a.overlap?.length || a.readRoom < hgt * 0.45;
      const shot = `${dir}/${state}-${r.replace(/\//g, "-")}.jpg`;
      if (flag) await h.page.screenshot({ path: shot, type: "jpeg", quality: 60 }).catch(() => {});
      out.push(Object.assign({ state, route: r, shot: flag ? shot : null }, a));
    }
    if (h.errs.length) out.push({ state, pageErrors: [...new Set(h.errs)].slice(0, 6) });
    await h.browser.close(); console.log("done", state);
  };
  await Promise.all(Array.from({ length: JOBS }, async () => { while (next < list.length) await one(list[next++]).catch(e => out.push({ state: list[next - 1][0], fatal: String(e).slice(0, 300) })); }));
  const file = process.env.OUT || "/tmp/fr/a11y-hunt.json"; fs.writeFileSync(file, JSON.stringify(out, null, 1)); console.log(`${out.length} screens. saved ${file}`);
})();
