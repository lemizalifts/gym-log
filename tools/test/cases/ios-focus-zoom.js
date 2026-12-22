/* Kyle's app note 22 Dec (machine setup on Train): "clicked on an input field and my screen zoomed in then got stuck there."
   iPhone zooms the page in when the text of a focused box is under 16 px. Chromium does not zoom, so this test reads the
   size of every text box, select and text area on a touch phone: on each page, and after each button that opens a sheet or
   an editor there. Pinch zoom must stay allowed. A new small box that this walk does not reach is caught by the touch net. */
const { open, check } = require("../lib.js"), F = require("../friends.js");
const SKIP = /reload|signout|clear|delete|del$|reset|wipe|update|finish|export|backup|import|restore|share|copy|install/;
const again = async (p, f) => { for (let i = 0; ; i++) try { return await f(); } catch (e) { if (i > 3 || !/context was destroyed|navigation/i.test(String(e))) throw e; await p.waitForLoadState("load").catch(() => {}); await p.waitForTimeout(300); } };   // a button that reloads the page
const scan = p => again(p, () => p.evaluate(() => { const z = parseFloat(getComputedStyle(document.body).zoom) || 1, out = [];
  document.querySelectorAll("details").forEach(d => d.open = true);
  for (const e of document.querySelectorAll("input, select, textarea")) { if (/checkbox|radio|file|hidden|range|button|submit|color/.test(e.type)) continue;
    const px = parseFloat(getComputedStyle(e).fontSize) * z; if (px < 16) out.push(`${e.tagName.toLowerCase()} "${(e.dataset.a || e.dataset.act || e.dataset.set || e.id || e.placeholder || e.className).slice(0, 30)}" ${Math.round(px * 10) / 10} px`); }
  return out; }));
async function walk(hash, settings) {
  const h = await open({ hash, touch: true, token: true, settings }), p = h.page, bad = new Set(); let boxes = 0; await p.waitForTimeout(500);
  const look = async where => { (await scan(p)).forEach(b => bad.add(`${where}: ${b}`)); boxes += await again(p, () => p.evaluate(() => document.querySelectorAll("input, select, textarea").length)); };
  await look(hash);
  const acts = (await p.evaluate(() => [...new Set([...document.querySelectorAll("#app [data-act], #app [data-a]")].map(b => b.dataset.act ? "act=" + b.dataset.act : "a=" + b.dataset.a))])).filter(a => !SKIP.test(a));
  for (const a of acts) await again(p, async () => {
    await p.evaluate(a => { const [k, v] = a.split("="); document.querySelector(`#app [data-${k}="${v}"]`)?.click(); }, a); await p.waitForTimeout(200); await look(hash + " > " + a);
    await p.evaluate(() => document.querySelectorAll(".sheet.on").forEach(s => { const x = s.querySelector('.sheethead .iconbtn, [data-act$="close"]'); if (x) x.click(); else s.classList.remove("on"); })); await p.waitForTimeout(100);
    if (!(await p.evaluate(h => location.hash.startsWith(h.split("/")[0]), hash))) { await p.evaluate(h => { location.hash = h; }, hash); await p.waitForTimeout(250); }
  });
  await h.browser.close(); return { bad: [...bad], boxes };
}
(async () => {
  const jobs = [...F.ROUTES.map(r => ["#" + r, {}]), ["#train", { ts: "xl" }], ...["str", "cardio", "body", "iron", "grind"].map(tr => ["#train", { trMode: tr, styles: ["pump", "power", "engine", "body", "iron", "grind"], cardioPlan: true }])];
  const res = []; let i = 0; await Promise.all([...Array(5)].map(async () => { while (i < jobs.length) { const j = jobs[i++]; res.push(await walk(...j)); } }));
  const bad = [...new Set(res.flatMap(r => r.bad.map(b => b.replace(/^.*: /, ""))))], n = res.reduce((a, r) => a + r.boxes, 0);
  check(`no text box, select or text area under 16 px on a touch phone (${jobs.length} pages, ${n} boxes read)`, !bad.length && n > 200, res.flatMap(r => r.bad).slice(0, 8));
  // the machine setup boxes of Kyle's note, by name
  const h = await open({ hash: "#train", touch: true, token: true }), p = h.page; await p.waitForTimeout(500);
  await p.evaluate(() => document.querySelector("#app [data-a=setupedit]").click()); await p.waitForTimeout(300);
  const ms = await p.evaluate(() => [...document.querySelectorAll(".setupedit .sgrid input")].map(e => parseFloat(getComputedStyle(e).fontSize)));
  check("machine setup: every box is 16 px", ms.length >= 3 && ms.every(x => x >= 16), ms);
  check("Android and PC: pinch zoom is still allowed by the viewport", await p.evaluate(() => !/user-scalable\s*=\s*no|maximum-scale/.test(document.querySelector("meta[name=viewport]").content)));
  // a page that is zoomed in lets the pinch through (Kyle could not pinch out); at normal size the pinch is refused as before
  const pinch = await p.evaluate(() => { const go = () => ["gesturestart", "gesturechange", "gestureend"].map(t => { const e = new Event(t, { bubbles: true, cancelable: true }); document.body.dispatchEvent(e); return e.defaultPrevented; });
    const at1 = go(); Object.defineProperty(window.visualViewport, "scale", { value: 1.4, configurable: true }); const zoomed = go(); delete window.visualViewport.scale; return { at1, zoomed }; });
  check("a zoomed page lets a pinch through, so the person can zoom out", pinch.zoomed.every(x => x === false) && pinch.at1.every(x => x === true), pinch);
  { const i = await open({ hash: "#train", touch: true, token: true }); await i.page.addInitScript(() => Object.defineProperty(navigator, "userAgent", { value: "Mozilla/5.0 (iPhone; CPU iPhone OS 26_2 like Mac OS X) AppleWebKit/605.1.15" })); await i.page.reload(); await i.page.waitForTimeout(500);
    const vp = await i.page.evaluate(() => document.querySelector("meta[name=viewport]").content); await i.browser.close();
    check("iPhone: the viewport stops the zoom on focus (maximum-scale=1) and does not say user-scalable=no", /maximum-scale=1(,|$)/.test(vp) && !/user-scalable/.test(vp), vp); }
  // the net: a small box that no rule knows gets 16 px on touch, before focus; a mouse leaves it alone
  const net = await p.evaluate(() => { const mk = () => { const e = document.createElement("input"); e.style.fontSize = "12px"; document.getElementById("view").append(e); return e; }, a = mk(), b = mk();
    a.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, pointerType: "touch" })); b.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, pointerType: "mouse" }));
    return [parseFloat(getComputedStyle(a).fontSize), parseFloat(getComputedStyle(b).fontSize)]; });
  check("a small box that no rule knows is 16 px after a touch, and unchanged after a mouse click", net[0] >= 16 && net[1] === 12, net);
  await h.ev(`(settings.ts = "xl", saveSettings(), applyTheme(), 1)`); await p.waitForTimeout(200);
  const big = await p.evaluate(() => { const e = document.createElement("input"); e.style.fontSize = "10px"; document.getElementById("view").append(e); e.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, pointerType: "touch" }));
    return parseFloat(getComputedStyle(e).fontSize) * (parseFloat(getComputedStyle(document.body).zoom) || 1); });
  check("with Larger text the net counts the body scale", big >= 16 && big < 17, big);
  check("no page errors", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})().catch(e => { console.error(e); process.exit(1); });
