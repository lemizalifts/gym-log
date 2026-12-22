/* Keyboard and screen reader (WCAG 2.1.2, 2.4.3, 2.4.7, 2.5.3, 4.1.2), found by tools/test/a11y-hunt.js on 22 Dec.
   1. A sheet (History, Session tools, The research from a Book chip) is a dialog: role, aria-modal and a name; focus moves into it; Tab stays
      in it; Escape closes it; focus goes back to the button that opened it. Phone and PC.
   2. Every place Tab stops on Today, Train and Plan › Program shows a focus ring (outline or box shadow), and Tab never
      stops inside a closed sheet (closed sheets sit below the screen, so the focus would be out of sight).
   3. A button's spoken name holds the words it shows (axe label-content-name-mismatch), so voice control can say them. */
const { open, check } = require("../lib.js"), { PROFILES } = require("../friends.js"), fs = require("fs");
const owner = PROFILES.find(p => p.name === "owner");
let axe = null; try { axe = fs.readFileSync(require.resolve("axe-core/axe.min.js", { paths: [process.cwd(), __dirname, "/tmp/axetry"] }), "utf8"); } catch (_) {}
const top = () => [...document.querySelectorAll(".sheet.on")].pop();
(async () => {
  for (const [scr, vp] of [["phone", [390, 844]], ["PC", [1366, 768]]]) {
    const h = await open(Object.assign({}, owner.opt, { hash: "#train", vp, touch: scr === "phone" }));
    await h.page.emulateMedia({ reducedMotion: "reduce" }); await h.page.waitForTimeout(600);
    for (const txt of ["History of", "Tools", "Book "]) {
      const found = await h.page.evaluate(t => { const b = [...document.querySelectorAll("#app button, #app a")].find(e => ((e.getAttribute("aria-label") || "") + " " + e.textContent).toLowerCase().includes(t.toLowerCase()) && e.getBoundingClientRect().width); if (!b) return false; b.focus(); window.__op = b; return true; }, txt);
      if (!found) { check(`${scr}: a "${txt}" button is on Train`, false); continue; }
      await h.page.keyboard.press("Enter"); await h.page.waitForTimeout(500);
      const r = await h.page.evaluate(`(${top})() && (s => ({ id: s.id, role: s.getAttribute("role"), modal: s.getAttribute("aria-modal"), name: (s.getAttribute("aria-labelledby") && (document.getElementById(s.getAttribute("aria-labelledby")) || {}).textContent) || s.getAttribute("aria-label") || "", focusIn: s.contains(document.activeElement) }))((${top})())`);
      if (!r) { check(`${scr} ${txt}: Enter opens a sheet`, false); continue; }
      check(`${scr} ${txt} (#${r.id}): sheet is a named modal dialog`, r.role === "dialog" && r.modal === "true" && r.name.trim().length > 1, r);
      check(`${scr} ${txt}: focus moves into the sheet`, r.focusIn);
      let out = 0; for (let i = 0; i < 25; i++) { await h.page.keyboard.press("Tab"); out += await h.page.evaluate(`(${top})() && !(${top})().contains(document.activeElement) ? 1 : 0`); }
      check(`${scr} ${txt}: 25 presses of Tab stay inside the sheet`, out === 0, { outside: out });
      await h.page.keyboard.press("Escape"); await h.page.waitForTimeout(500);
      const closed = await h.page.evaluate(id => !document.getElementById(id).classList.contains("on"), r.id);
      check(`${scr} ${txt}: Escape closes the sheet`, closed);
      if (!closed) await h.page.evaluate(id => document.querySelector("#" + id + " .sheethead .iconbtn").click(), r.id);
      await h.page.waitForTimeout(400);
      check(`${scr} ${txt}: focus goes back to the button that opened it (or the same button drawn again)`, await h.page.evaluate(() => { const a = document.activeElement, o = window.__op; return a === o || (!o.isConnected && a.tagName === o.tagName && a.dataset.act === o.dataset.act && a.textContent === o.textContent); }));
    }
    // Feedback: the text box gets the focus, and Escape while typing keeps the sheet and the words (review 22 Dec)
    await h.ev("openFeedback()"); await h.page.waitForTimeout(500);
    // with speech input the app leaves the mic first on purpose; without it the text box gets the focus
    check(`${scr} Feedback: the focus is in the sheet, on the text box when there is no speech input`, await h.page.evaluate(() => { const a = document.activeElement; return document.getElementById("fbsheet").contains(a) && (!!(window.SpeechRecognition || window.webkitSpeechRecognition) || a.id === "fbtext"); }));
    await h.page.focus("#fbtext"); await h.page.keyboard.type("bench felt heavy"); await h.page.keyboard.press("Escape"); await h.page.waitForTimeout(400);
    check(`${scr} Feedback: Escape in the text box keeps the sheet open and the words`, await h.page.evaluate(() => document.getElementById("fbsheet").classList.contains("on") && document.getElementById("fbtext").value.includes("bench")));
    await h.page.evaluate(() => document.querySelector("#fbsheet .sheethead .iconbtn").click()); await h.page.waitForTimeout(400);
    // 2. focus ring on every Tab stop
    for (const route of ["today", "train", "plan/program"]) {
      await h.page.evaluate(r => { location.hash = "#" + r; }, route); await h.page.waitForTimeout(600);
      await h.page.evaluate(() => { document.activeElement && document.activeElement.blur(); scrollTo(0, 0); });
      const bare = new Set(), shut = new Set();
      for (let i = 0; i < 90; i++) {
        await h.page.keyboard.press("Tab");
        const f = await h.page.evaluate(() => { const t = document.activeElement; if (!t || t === document.body) return null; const s = getComputedStyle(t), b = t.getBoundingClientRect();
          if (t.closest(".sheet:not(.on)")) return "shut:" + t.closest(".sheet").id + " " + t.tagName;
          if (!b.width || s.visibility === "hidden" || /^(time|date)$/.test(t.type)) return null;   // native time and date boxes light up the part in use
          const ring = (s.outlineStyle !== "none" && parseFloat(s.outlineWidth) > 0) || (s.boxShadow && s.boxShadow !== "none") || [...t.querySelectorAll("*")].some(c => { const q = getComputedStyle(c); return q.outlineStyle !== "none" && parseFloat(q.outlineWidth) > 0; });
          return ring ? null : t.tagName + " " + ((t.getAttribute("aria-label") || t.textContent || "").trim().replace(/\s+/g, " ").slice(0, 40)); });
        if (f) (f.startsWith("shut:") ? shut : bare).add(f.slice(f.startsWith("shut:") ? 5 : 0));
      }
      check(`${scr} ${route}: every Tab stop shows a focus ring`, !bare.size, [...bare].slice(0, 8));
      check(`${scr} ${route}: Tab never stops inside a closed sheet`, !shut.size, [...shut].slice(0, 8));
    }
    // 3. spoken names hold the visible words
    if (axe) {
      await h.page.evaluate(s => (0, eval)(s), axe);
      for (const route of ["train", "progress", "plan/cardio"]) {
        await h.page.evaluate(r => { location.hash = "#" + r; }, route); await h.page.waitForTimeout(700);
        const v = await h.page.evaluate(() => axe.run(document, { runOnly: ["label-content-name-mismatch"] }).then(x => x.violations.flatMap(v => v.nodes.map(n => n.target.join(" ").slice(-60)))));
        check(`${scr} ${route}: button names hold the words they show`, !v.length, v.slice(0, 6));
      }
    } else console.log("note: axe-core not installed, name check skipped");
    check(`${scr}: no page errors`, !h.errs.length, h.errs.slice(0, 3));
    await h.browser.close();
  }
})();
