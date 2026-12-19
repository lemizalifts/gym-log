/* Layout fit (testers 19 Dec): no sideways scroll on a phone, PC check-in labels shown in full, the session summary
   heading not cut off on a 1280 x 720 PC, and phone tap targets at least 44 x 44 (hit area, measured by elementFromPoint). */
const { open, check } = require("../lib");
const { ROUTES, logWeeks } = require("../friends");
const NOW = "2027-01-06T09:00:00";
const go = async (h, hash) => { await h.page.evaluate(x => { location.hash = x; }, hash); await h.page.waitForTimeout(350); };
// Every visible control whose hit area is under 44 x 44. Inline links inside a sentence are exempt (WCAG 2.5.8).
const small = page => page.evaluate(() => { const out = [];
  for (const e of document.querySelectorAll("button,a,input,select,textarea,[data-act],[data-a]")) {
    let b = e.getBoundingClientRect(); if (!b.width || !b.height) continue;
    window.scrollTo(0, Math.max(0, b.top + scrollY - 300)); b = e.getBoundingClientRect();
    const cx = b.left + b.width / 2, cy = b.top + b.height / 2; if (cx < 0 || cx > innerWidth || cy < 0 || cy > innerHeight) continue;
    const own = (x, y) => { const t = document.elementFromPoint(x, y); return !!t && (t === e || e.contains(t) || t.contains(e) && t.closest("label") === t); };
    if (!own(cx, cy)) continue;
    if (e.tagName === "A" && getComputedStyle(e).display === "inline" && e.parentElement.textContent.trim().length > e.textContent.trim().length + 8) continue;
    let l = 0, r = 0, u = 0, d = 0; while (l < 22 && own(cx - l - 1, cy)) l++; while (r < 22 && own(cx + r + 1, cy)) r++; while (u < 22 && own(cx, cy - u - 1)) u++; while (d < 22 && own(cx, cy + d + 1)) d++;
    if (l + r + 1 < 44 || u + d + 1 < 44) out.push(e.tagName + "." + String(e.className).trim().replace(/ +/g, ".") + (e.dataset.act ? "[act=" + e.dataset.act + "]" : "") + (e.dataset.a ? "[a=" + e.dataset.a + "]" : "") + " " + (l + r + 1) + "x" + (u + d + 1) + " '" + (e.textContent || e.placeholder || "").trim().slice(0, 16) + "'");
  }
  window.scrollTo(0, 0); return [...new Set(out)]; });
(async () => {
  // 1. no sideways scroll on a phone
  for (const w of [320, 360, 390]) {
    const h = await open({ hash: "#today", now: NOW, token: true, vp: [w, 800] }), bad = [];
    for (const r of ROUTES) { await go(h, "#" + r); const o = await h.page.evaluate(() => [document.scrollingElement.scrollWidth, document.scrollingElement.clientWidth]); if (o[0] > o[1]) bad.push(r + " " + o.join("/")); }
    check(w + " px wide: no page scrolls sideways", bad.length === 0, bad); await h.browser.close();
  }
  // 2. PC Today: every check-in label fits its column and does not run under its box (3 sections on a training day, 2 on Sunday)
  for (const [vp, now] of [[[1280, 720], NOW], [[1440, 900], NOW], [[1920, 1080], NOW], [[1440, 900], "2027-01-10T09:00:00"]]) {
    const h = await open({ hash: "#today", now, token: true, vp });
    const bad = await h.page.evaluate(() => [...document.querySelectorAll("#view>details.sec .f.tile>label")].filter(l => l.getBoundingClientRect().width || l.closest("details").open).map(l => {
      const c = l.parentElement.querySelector(":scope>input,:scope>.pmrow,:scope>.hm,:scope>select"), a = l.getBoundingClientRect(), b = c && c.getBoundingClientRect();
      const under = b && a.right > b.left + 1 && a.bottom > b.top + 1 && a.top < b.bottom - 1;
      return a.width < 40 || l.scrollWidth > l.clientWidth + 1 || under ? l.textContent.slice(0, 20) + " w" + Math.round(a.width) + " sw" + l.scrollWidth : ""; }).filter(Boolean));
    check(vp.join("x") + (now === NOW ? "" : " Sunday") + ": Today labels show in full", bad.length === 0, bad.slice(0, 5)); await h.browser.close();
  }
  // 3. session summary heading on a 1280 x 720 PC
  { const h = await open({ hash: "#train", now: NOW, token: true, vp: [1280, 720], mut: logWeeks(4) });
    await h.ev("nutshell()"); await h.page.waitForTimeout(2200);
    const o = await h.page.evaluate(() => { const b = document.querySelector("#nutshell .sheetbody"), l = b.querySelector(".nutlabel"); return { body: Math.round(b.getBoundingClientRect().top), label: Math.round(l.getBoundingClientRect().top) }; });
    check("1280x720: session summary heading is inside the sheet", o.label >= o.body, o); await h.browser.close(); }
  // 4. phone tap targets on every main page and in setup
  { const h = await open({ hash: "#today", now: NOW, token: true }), bad = {};
    for (const r of ROUTES) { await go(h, "#" + r); const s = await small(h.page); if (s.length) bad[r] = s; }
    check("390x844: every control on the main pages has a 44 x 44 hit area", !Object.keys(bad).length, bad); await h.browser.close(); }
  { const h = await open({ hash: "#today", now: "2026-12-14T09:00:00", ls: { "gl.onboarded": false } }), bad = {};
    for (let i = 0; i < 20; i++) { const k = await h.ev("typeof ob !== 'undefined' && ob ? OB[ob.step] : null"); if (!k || bad[k]) break;
      const s = await small(h.page); if (s.length) bad[k] = s;
      await h.ev(`Object.assign(ob, { name: ob.name || "Sam", gender: ob.gender || "male", age: 24, goals: ob.goals.length ? ob.goals : ["muscle"], exp: ob.exp || "new", wdays: ob.wdays.length ? ob.wdays : [1, 3, 5], mins: ob.mins || 60, act: ob.act || "light", hu: "cm", wu: "kg", start: ob.start || "2026-12-14", split: ob.split || "own" }); obFoot()`);
      await h.page.evaluate(() => document.getElementById("obGo").click()); await h.page.waitForTimeout(500); }
    check("390x844: every control in setup has a 44 x 44 hit area", !Object.keys(bad).length, bad); await h.browser.close(); }
})();
