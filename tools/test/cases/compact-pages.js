// Compact pages (Kyle 25 Dec): compact.css works on the five main pages only, and the open day on Plan is one card with one shadow.
// The date is fixed: the open day and the plan card need a training day (a rest day has neither).
const { open } = require("../lib.js");
(async () => {
  let bad = 0; const ok = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) bad++; };
  for (const vp of [[390, 844], [1440, 900]]) {
    const h = await open({ hash: "#today", token: true, sheet: true, vp, now: "2026-12-21T09:00:00" }), pc = vp[0] > 1000, n = pc ? "PC " : "phone ";
    const go = async r => { await h.page.evaluate(x => { location.hash = "#" + x; }, r); await h.page.waitForTimeout(500); return h.page.evaluate(() => document.documentElement.classList.contains("cp")); };
    for (const r of ["today", "train", "progress", "progress/overview", "plan", "plan/week", "me"]) { const c = await go(r); ok(c === (!pc || r === "today"), n + r + (pc && r !== "today" ? " keeps its sizes" : " is compact")); }   // Kyle 25 Dec: on a PC only Today is compact
    for (const r of ["progress/strength", "progress/body", "plan/program", "plan/build"]) ok(!await go(r), n + r + " keeps its sizes");
    if (!pc) {
      ok(!await go("me/gyms"), n + "a page inside Me keeps its sizes");
      await go("plan/week"); await h.page.waitForTimeout(1200);   // the cards slide in first
      const d = await h.page.evaluate(() => { const l = document.querySelector(".wko"), t = l && l.previousElementSibling, b = t && t.querySelector(".wkb"); if (!b) return null;
        const a = b.getBoundingClientRect(), c = l.getBoundingClientRect(), s = e => getComputedStyle(e).boxShadow; return { same: s(b) === s(l) && s(l) !== "none", gap: c.top - a.bottom, left: a.left - c.left, right: a.right - c.right, glow: getComputedStyle(t, "::before").content }; });
      ok(d && d.same && d.glow === "none", "the head and the list of the open day have the same shadow, and no glow round the head only");
      ok(d && d.gap <= 0 && Math.abs(d.left) < 1 && Math.abs(d.right) < 1, "the head and the list of the open day join: " + JSON.stringify(d));
    }
    await go("train"); await h.page.waitForTimeout(700);
    if (!pc) {   // each tap area on the open lift is 44 px high and no other button takes a part of it
      await h.ev("(rows.forEach(x => { trMore.add(x.r); trTools.add(x.r); }), render(), 1)"); await h.page.waitForTimeout(700);
      for (const w of [360, 390, 430]) { await h.page.setViewportSize({ width: w, height: 844 }); await h.page.waitForTimeout(400);
      const low = await h.page.evaluate(() => [...document.querySelectorAll(".tli.on .ch .h2btn, .tli.on .cpill, .tli.on .flags button, .tli.on .mo-setab button, .tli.on .tfoot button, .tli.on .cprev .morebtn, .tli.on .cue > summary, .tli.on .vpick > summary")].filter(e => e.offsetWidth).map(e => { e.scrollIntoView({ block: "center" });
        const r = e.getBoundingClientRect(), x = r.left + r.width / 2, hit = y => e.contains(document.elementFromPoint(x, y)); let a = r.top + r.height / 2, b = a; while (hit(a - 1) && b - a < 60) a--; while (hit(b + 1) && b - a < 60) b++; return [e.textContent.trim(), Math.round(b - a + 1)]; }).filter(x => x[1] < 43));
      ok(!low.length, n + "Train, " + w + ": tap areas are 44 px high " + JSON.stringify(low)); }
      await h.page.setViewportSize({ width: 390, height: 844 });
      await go("today"); await h.page.setViewportSize({ width: 320, height: 844 }); await h.page.evaluate(() => document.querySelectorAll("details.sec").forEach(d => { d.open = true; }));
      for (const k of ["raven", "amp", "rodeo", "daisy", "flannel", "varsity", "arcade"]) { await h.page.evaluate(k => { document.documentElement.dataset.skin = k; }, k); await h.page.waitForTimeout(300);   // wide fonts
        const c = await h.page.evaluate(() => { const b = [...document.querySelectorAll(".pracoffer .btn, .nwt .btn")].filter(b => b.offsetHeight); return b.length < 3 ? ["missing"] : b.filter(b => b.scrollWidth > b.clientWidth).map(b => b.textContent); }); ok(!c.length, n + "Today, " + k + ", 320: the words fit in their buttons " + c); }
      await h.page.evaluate(() => { delete document.documentElement.dataset.skin; }); await h.page.setViewportSize({ width: 390, height: 844 });
    } else for (const w of [1120, 1280, 1366, 1440]) {   // the words of the five reasons stay whole in a narrow window
      await h.page.setViewportSize({ width: w, height: 900 }); await h.page.waitForTimeout(400);
      const cut = await h.page.evaluate(() => [...document.querySelectorAll("#view .flags button")].filter(b => { if (!b.offsetHeight) return false; const g = document.createRange(); g.selectNodeContents(b); const q = b.getBoundingClientRect(); return [...g.getClientRects()].some(r => r.right > q.right + 1 || r.bottom > q.bottom + 2 || r.top < q.top - 2); }).map(b => b.textContent.trim()));
      ok(!cut.length, n + w + ": the reasons a set stopped are not cut " + cut);
    }
    if (!pc) for (const r of ["today", "me"]) { await go(r);   // Kyle 25 Dec: one even orange line over the bottom bar, no thicker piece
      const t = await h.page.evaluate(() => { const n = document.getElementById("tabs"), i = n.querySelector(".tind"); return [getComputedStyle(n, "::before").display, i ? getComputedStyle(i).display : "none"]; });
      ok(t.every(x => x === "none"), n + r + ": no second orange piece over the bottom bar " + t); }
    if (!pc) { await go("today"); const g = await h.page.evaluate(() => [...document.querySelectorAll(".tslot>:is(.sec,.plancard):last-child")].map(e => getComputedStyle(e).marginBottom)); ok(g.length > 1 && g.every(x => x === "0px"), n + "Today: no extra space below the cards of the timeline " + g); }
    if (!pc) {
      const t = await h.page.evaluate(() => { let d = document.querySelector(".plancard .ready.attn:has(button)");
        if (!d) { d = document.createElement("div"); d.className = "ready attn"; d.innerHTML = 'Short on time? 25 minutes counts. <button type="button" class="linkbtn">Use a short session</button>'; document.querySelector(".plancard .plan > div").append(d); }
        const e = d.querySelector("button"); e.scrollIntoView({ block: "center" }); const r = e.getBoundingClientRect(), x = r.left + r.width / 2, hit = y => e.contains(document.elementFromPoint(x, y)); let a = r.top + r.height / 2, b = a; while (hit(a - 1) && b - a < 60) a--; while (hit(b + 1) && b - a < 60) b++; return Math.round(b - a + 1); });
      ok(t >= 50, n + "Today: the tap area of Use a short session has 7 px to spare, because the row below can take that much " + t);
      await go("me"); await h.page.evaluate(() => { document.documentElement.dataset.ts = "xl"; });
      for (const w of [320, 375]) { await h.page.setViewportSize({ width: w, height: 844 }); await h.page.waitForTimeout(400);
        const c = await h.page.evaluate(() => [...document.querySelectorAll(".merow span")].filter(e => e.scrollHeight > e.clientHeight + 1).map(e => e.textContent)); ok(!c.length, n + "Me at the largest text, " + w + ": the grey words are whole " + c); }
      await h.page.evaluate(() => { delete document.documentElement.dataset.ts; }); await h.page.setViewportSize({ width: vp[0], height: vp[1] });
    } else { await go("train"); await h.page.evaluate(() => { document.documentElement.dataset.skin = "arcade"; });
      for (const w of [1280, 1600]) { await h.page.setViewportSize({ width: w, height: 900 }); await h.page.waitForTimeout(400);
        const c = await h.page.evaluate(() => [...document.querySelectorAll("#view .set .save")].filter(b => { const g = document.createRange(); g.selectNodeContents(b); return b.offsetHeight && g.getBoundingClientRect().width > b.offsetWidth; }).length); ok(!c, n + "Arcade, " + w + ": SAVE stays inside its button " + c); }
      await h.page.evaluate(() => { delete document.documentElement.dataset.skin; }); await h.page.setViewportSize({ width: vp[0], height: vp[1] }); }
    await h.ev("startPractice(); 1");   // practice has the same look on every page
    for (const r of ["today", "progress", "plan", "me"]) { await go(r); await h.page.waitForTimeout(700);
      const m = await h.page.evaluate(() => { const n = document.getElementById("pracnote"), v = document.getElementById("view"), a = n.getBoundingClientRect(), p = parseFloat(getComputedStyle(v).paddingLeft), w = v.getBoundingClientRect(); return { l: Math.round(a.left - w.left), r: Math.round(w.right - a.right), p, cut: [...n.querySelectorAll("button")].filter(b => b.scrollWidth > b.clientWidth).length, line: getComputedStyle(document.getElementById("top")).outlineStyle }; });
      ok(!m.cut && m.line === "none" && Math.abs(m.l - m.r) <= 2 && (pc || Math.abs(m.l - 16) <= 2), n + r + ": the practice notice has even sides and no dashed line " + JSON.stringify(m)); }
    await h.ev('(settings.theme = "dark", applyTheme(), 1)');   // the grey text on the amber bar is still easy to read
    for (const r of pc ? ["train"] : ["progress", "plan", "train"]) { await go(r); await h.page.waitForTimeout(500);
      const c = await h.page.evaluate(() => { const top = document.getElementById("top"), cv = document.createElement("canvas").getContext("2d", { willReadFrequently: true }), L = col => { cv.fillStyle = "#000"; cv.fillStyle = col; cv.fillRect(0, 0, 1, 1); const [r, g, b] = [...cv.getImageData(0, 0, 1, 1).data].map(v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * g + .0722 * b; };
        const d = document.createElement("i"); d.style.color = "var(--mut)"; top.append(d); const x = L(getComputedStyle(d).color), y = L(getComputedStyle(top).backgroundColor); d.remove(); return +((Math.max(x, y) + .05) / (Math.min(x, y) + .05)).toFixed(1); });
      ok(c >= 4.5, n + r + ": grey text on the dark practice bar has contrast " + c); }
    await go("train"); await h.page.waitForTimeout(500);
    for (const k of ["", "flannel", "arcade"]) { const c = await h.page.evaluate(k => { const de = document.documentElement; if (k) de.dataset.skin = k; else delete de.dataset.skin;
        const bar = document.getElementById("pracbar"); if (!bar) return 0; const li = bar.querySelector("li"); li.classList.add("ok"); const cv = document.createElement("canvas").getContext("2d", { willReadFrequently: true }), L = col => { cv.fillStyle = "#000"; cv.fillStyle = col; cv.fillRect(0, 0, 1, 1); const [r, g, b] = [...cv.getImageData(0, 0, 1, 1).data].map(v => (v /= 255) <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * g + .0722 * b; };
        const x = L(getComputedStyle(li).color), y = L(getComputedStyle(bar).backgroundColor); return +((Math.max(x, y) + .05) / (Math.min(x, y) + .05)).toFixed(1); }, k); ok(c >= 4.5, n + (k || "Nut") + " dark: a finished practice step has contrast " + c); }
    await h.browser.close();
  }
  process.exit(bad ? 1 : 0);
})();
