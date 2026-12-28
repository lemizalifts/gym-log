/* One made-up new user's phone, driven by short commands, for a tester that must see only what a person sees.
   Start:  node drive.js serve '{"vp":[390,844]}' &     Use: node drive.js <command> [and <command> ...]
   The screen list names what is visible and not covered; a tap is a real touch at that place. */
const http = require("http"), fs = require("fs"), path = require("path"), DIR = process.env.TRY_DIR || "/tmp/ob", PORT = 8765;
if (process.argv[2] !== "serve") {
  const q = http.request({ port: PORT, method: "POST" }, r => { let b = ""; r.on("data", d => b += d); r.on("end", () => console.log(b)); });
  q.on("error", e => console.log("The phone is not running: " + e.message)); q.end(JSON.stringify(process.argv.slice(2)));
} else (async () => {
  const { open } = require("../lib.js"), { FakeSheet } = require("../monkey-sheet.js"), opt = JSON.parse(process.argv[3] || "{}");
  fs.mkdirSync(DIR, { recursive: true });
  let dialog = null, n = 0, taps = 0; const toasts = [], blank = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "seed.json")));
  const sheet = new FakeSheet(blank), form = [];
  /* The formulas of the template that the app reads back (Log G, U, V, W; Daily C, J, AE, AL, BG, BH; Library V:AG; Weekly
     Review means and sets per muscle), worked out before each read. The fake sheet itself runs no formulas. */
  const col = c => [...c].reduce((a, ch) => a * 26 + ch.charCodeAt(0) - 64, 0) - 1, N = v => (v === "" || v == null || isNaN(+v) ? null : +v), r1 = (v, d) => +v.toFixed(d);
  const recalc = () => { const T = t => sheet.tabs.get(t), g = (t, r, c) => sheet.get(T(t), r - 1, typeof c === "number" ? c : col(c)), put = (t, r, c, v) => sheet.set(T(t), r - 1, typeof c === "number" ? c : col(c), v == null ? "" : String(v));
    const L = [], X = new Map(), Z = new Map(), sum = new Map();
    for (let r = 5; r <= 700; r++) { const pl = g("Log", r, "AA"), w = g("Log", r, 0); if (!pl || w === "") continue; const l = { r, w: +w, d: g("Log", r, 1), pl }; L.push(l); const x = l.w + "|" + l.d + "|" + pl, z = l.w + "|" + pl; if (!X.has(x)) X.set(x, l); if (!Z.has(z)) Z.set(z, l);
      const reps = [0, 1, 2, 3, 4].map(k => g("Log", r, 8 + 2 * k)), rir = [0, 1, 2, 3, 4].map(k => g("Log", r, 9 + 2 * k)), H = g("Log", r, "H"), AD = g("Log", r, "AD"), v = g("Log", r, "AU").split(","), fl = g("Log", r, "S");
      l.V = H === "" || reps[0] === "" || (AD !== "" && !N(AD) && N(H)) ? null : r1((AD === "" ? N(H) : N(AD)) * (1 + ((N(reps[0]) || 0) + (N(rir[0]) || 0)) / 30), 1);
      let h = 0; reps.forEach((q, k) => { if (q !== "" && +q !== 0 && rir[k] !== "" && (N(rir[k]) || 0) <= 3) h++; if ((v[k] || "").trim() === "str") h += Math.min(.5, .15 * (N(q) || 0)); }); h -= .5 * (/(^|[^A-Za-z@-])(G|LB|B|OM)([^A-Za-z]|$)/.test(fl) + /(^|[^A-Za-z@-])S([^A-Za-z]|$)/.test(fl)); l.W = Math.max(0, r1(h, 3));
      l.last = H === "" ? "" : H + " kg x " + reps.filter(q => q !== "").join(", "); put("Log", r, "V", l.V); put("Log", r, "W", l.W); sum.set(pl + "|" + l.w, (sum.get(pl + "|" + l.w) || 0) + l.W); }
    for (const l of L) { const p = l.w === 0 ? null : l.w === 1 ? Z.get("0|" + l.pl) : X.get(l.w - 1 + "|" + l.d + "|" + l.pl); put("Log", l.r, "G", p ? p.last : ""); l.U = p && p.V && l.V != null ? r1(l.V / p.V - 1, 4) : null; put("Log", l.r, "U", l.U); }
    const mean = a => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null), D = [], bw = [];
    for (let r = 6; r <= 177; r++) { const i = r - 6, wk = i < 4 ? 0 : Math.floor((i - 4) / 7) + 1, G = g("Daily", r, "G"), of = L.filter(l => G && l.w === wk && l.d === G); D.push({ r, wk, G }); put("Daily", r, "C", wk); bw.push(N(g("Daily", r, "I"))); const m = mean(bw.slice(-7).filter(x => x != null)); put("Daily", r, "J", m == null ? "" : r1(m, 2));
      const ad = N(g("Daily", r, "AD")), ac = N(g("Daily", r, "AC")), aj = g("Daily", r, "AJ"), ak = g("Daily", r, "AK"); put("Daily", r, "AE", ad == null || ac == null ? "" : r1(ad - ac, 2)); put("Daily", r, "AL", aj === "" && ak === "" ? "" : (N(aj) || 0) + (N(ak) || 0));
      put("Daily", r, "BG", G ? of.reduce((a, l) => a + l.W, 0) : ""); put("Daily", r, "BH", /^D/.test(G) ? mean(of.map(l => l.U).filter(x => x != null)) : ""); }
    const lib = []; for (let r = 5; r <= 150; r++) { const nm = g("Library", r, 0); if (!nm) continue; const w = []; for (let k = 1; k <= 12; k++) { w[k] = sum.get(nm + "|" + k) || 0; put("Library", r, col("V") + k - 1, w[k]); } lib.push({ r, w }); }
    const M = { C: "I", E: "K", F: "L", G: "AX", H: "AC", I: "AL", J: "T", K: "U", L: "V", M: "AO", N: "AP", O: "AY", P: "AZ", Q: "BA", R: "BE", S: "BB", T: "BC", U: "BD", V: "BH" };
    for (let w = 0; w <= 12; w++) { const r = 7 + w, days = D.filter(d => d.wk === w); for (const c in M) put("Weekly Review", r, c, mean(days.map(d => N(g("Daily", d.r, M[c]))).filter(x => x != null))); const a = N(g("Weekly Review", r, "C")), b = w ? N(g("Weekly Review", r - 1, "C")) : null; put("Weekly Review", r, "D", a != null && b != null ? r1(a - b, 2) : ""); put("Weekly Review", r, "X", days.filter(d => /^[DI]/.test(d.G)).length);
      if (w) for (const [c0, c1, l0] of [["Y", "AQ", "B"], ["BQ", "BU", "AH"]]) for (let c = col(c0); c <= col(c1); c++) put("Weekly Review", r, c, r1(lib.reduce((a, e) => a + (e.w[w] ? e.w[w] * (N(g("Library", e.r, col(l0) + c - col(c0))) || 0) : 0), 0), 2)); } };
  let dirty = true; const handle = sheet.handle.bind(sheet); sheet.handle = (m, u, b) => { if (m === "GET") { if (dirty) { dirty = false; try { recalc(); } catch (e) { sheet.unknown.push("recalc " + e.message); } } } else dirty = true; return handle(m, u, b); };
  const h = await open({ sheet, token: true, now: "2026-12-28T17:30:00", vp: opt.vp || [390, 844], touch: true, tz: "Europe/London", locale: opt.locale || "en-GB",
    settings: { sheetMode: "own", sheetId: "friend-sheet", sheetReady: true, ageOk: null, guides: {} }, ls: { "gl.onboarded": false, "gl.guides": {}, "gl.dobAsked": 0 },
    route: async (page, ctx) => { await ctx.route(/docs\.google\.com\/forms/, r => { form.push(1); r.fulfill({ status: 200, body: "" }); }); page.on("dialog", d => { dialog = d; }); } });
  const p = h.page, log = s => fs.appendFileSync(DIR + "/actions.log", s + "\n");
  let marks = [];
  const see = () => p.evaluate(() => {
    const W = innerWidth, H = innerHeight, out = [], seen = new Set(), clean = s => (s || "").replace(/\s+/g, " ").trim();
    const SEL = "button,a,input,select,textarea,summary,label,[role=button],[role=tab],[role=switch],[data-act],[data-hist],[data-pick],[role=spinbutton]";
    const shown = e => { const s = getComputedStyle(e); return s.visibility !== "hidden" && s.display !== "none" && (+s.opacity > .05 || /^(SELECT|INPUT)$/.test(e.tagName)); };
    const hit = (e, x, y) => { const t = document.elementFromPoint(x, y); return t && (e.contains(t) || t.closest("label")?.contains(e)); };
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
    let e; while ((e = w.nextNode())) {
      if (e.nodeType === 3) { const t = clean(e.data), q = e.parentElement; if (!t || !q || q.closest(SEL + ",script,style") || !shown(q)) continue;
        const g = document.createRange(); g.selectNodeContents(e); const r = g.getBoundingClientRect(); if (r.width < 1 || r.bottom < 0 || r.top > H || r.right < 0 || r.left > W) continue;
        const c = document.elementFromPoint(Math.min(W - 1, Math.max(0, r.left + r.width / 2)), Math.min(H - 1, Math.max(0, r.top + r.height / 2))); if (c && !(q.contains(c) || c.contains(q) || c.parentElement === q.parentElement)) continue;
        let b = q; while (b.parentElement && /^inline/.test(getComputedStyle(b).display)) b = b.parentElement; const z = out[out.length - 1]; if (z && z.b === b) z.t += " " + t; else out.push({ t, b }); continue; }
      if (!e.matches(SEL) || seen.has(e) || !shown(e)) continue; const r = e.getBoundingClientRect(); if (r.width < 2 || r.height < 2 || r.bottom < 1 || r.top > H - 1 || r.right < 1 || r.left > W - 1) continue;
      if (e.matches("label") && e.querySelector("input,select,textarea,button")) { const t = clean([...e.childNodes].filter(x => !(x.matches && x.matches("select,input,textarea"))).map(x => x.innerText ?? x.data).join(" ")); if (t) out.push({ t }); continue; }
      const L = Math.max(0, r.left), R = Math.min(W, r.right), T = Math.max(0, r.top), B = Math.min(H, r.bottom), x = (L + R) / 2, y = (T + B) / 2; if (!hit(e, x, y)) continue;
      const wh = e.matches("[role=spinbutton]"), box = /^(INPUT|SELECT|TEXTAREA)$/.test(e.tagName), name = clean(wh ? e.getAttribute("aria-label") : box ? e.getAttribute("aria-label") || e.placeholder || e.labels?.[0]?.innerText || "" : e.innerText) || clean(e.getAttribute("aria-label") || e.title) || "(picture)";
      const a = { x, y, k: e.tagName.toLowerCase(), name: name.slice(0, 160) };
      if (e.tagName === "SELECT") { a.v = e.selectedOptions[0]?.textContent.trim() || ""; a.o = [...e.options].map(o => o.textContent.trim()).slice(0, 30); }
      else if (wh) { a.wheel = 1; a.v = e.getAttribute("aria-valuenow"); } else if (box) a.v = /checkbox|radio/.test(e.type) ? (e.checked ? "on" : "off") : e.value;
      if (e.disabled || e.getAttribute("aria-disabled") === "true") a.off = 1; if (/^(true)$/.test(e.getAttribute("aria-pressed") || e.getAttribute("aria-selected") || e.getAttribute("aria-checked") || "") || /(^| )(on|sel|picked)( |$)/.test(typeof e.className === "string" ? e.className : "")) a.on = 1;
      out.push(a); if (!box) e.querySelectorAll("*").forEach(z => { if (!z.matches(SEL)) seen.add(z); }); }
    const d = [...document.querySelectorAll("*")].filter(z => z.scrollHeight > z.clientHeight + 20 && /auto|scroll/.test(getComputedStyle(z).overflowY) && hit(z, W / 2, H / 2)).pop() || (() => { let z = document.elementFromPoint(W / 2, H / 2); while (z && getComputedStyle(z).position !== "fixed") z = z.parentElement; return z || document.scrollingElement; })();
    out.forEach(a => delete a.b); return { out, more: Math.round(d.scrollHeight - d.clientHeight - d.scrollTop), above: Math.round(d.scrollTop) };
  });
  const look = async () => { if (dialog) return `A system window is open: "${dialog.message()}". Answer with: yes, or: no`;
    const s = await see(); marks = s.out.filter(a => a.k); let i = 0;
    const lines = s.out.map(a => a.t ? a.t : `[${++i}]${a.wheel ? " wheel" : /input|select|textarea/.test(a.k) ? " box" : ""} ${a.name}${a.v !== undefined ? ` = "${a.v}"` : ""}${a.o ? ` {${a.o.join(" | ")}}` : ""}${a.on ? " (selected)" : ""}${a.off ? " (greyed out)" : ""}`);
    const said = toasts.splice(0).map(x => "Message seen: " + x);
    return [`Phone clock: ${await p.evaluate(() => new Date().toString().slice(0, 21))}. Signal: ${h.state.mode === "offline" ? "none" : "on"}. Taps so far: ${taps}.`, ...said, ...lines, `(${s.above > 5 ? "more above" : "top"}, ${s.more > 5 ? "more below: " + s.more + " px" : "end of page"})`].join("\n"); };
  await p.exposeFunction("__say", t => { if (toasts[toasts.length - 1] !== t) toasts.push(t); });
  const listen = () => p.evaluate(() => { const f = () => document.querySelectorAll("#toast,.toast,[role=status],[role=alert]").forEach(e => { const t = (e.innerText || "").replace(/\s+/g, " ").trim(), r = e.getBoundingClientRect(); if (t && r.width && r.top < innerHeight && t !== e.__t) { e.__t = t; __say(t.slice(0, 200)); } }); new MutationObserver(f).observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ["class"] }); }).catch(() => {});
  await listen();
  const eq = w => { const t = w.join(" "), m = /^([^=]+?)\s*=\s*(.*)$/.exec(t); return m && !/^\d+$/.test(w[0]) ? [m[1], m[2]] : [w[0], w.slice(1).join(" ")]; };
  const rest = ms => p.waitForTimeout(ms), at = k => { const w = String(k ?? "").toLowerCase(), a = /^\d+$/.test(w) ? marks[k - 1] : marks.find(m => m.name.toLowerCase() === w) || (w && marks.find(m => m.name.toLowerCase().startsWith(w))); if (!a) throw new Error(`there is no [${k}] on the screen now`); return a; };
  const touch = (x, y) => { taps++; return Promise.race([p.touchscreen.tap(x, y), rest(1500)]); };
  const reopen = async () => { dialog = null; await p.reload(); await rest(1200); await listen(); };
  const C = {
    look: async () => {},
    tap: async w => { const num = w.every(x => /^\d+$/.test(x)), a = at(num ? w[0] : w.join(" ")), times = num ? w[1] : 1; for (let i = 0; i < Math.min(12, +times || 1); i++) await touch(a.x, a.y); await rest(700); return `tapped "${a.name}"`; },
    at: async ([x, y]) => { await touch(+x, +y); await rest(700); },
    hold: async ([k]) => { const a = at(k), c = await p.context().newCDPSession(p); taps++; await c.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: a.x, y: a.y }] }); await rest(900); await c.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] }); await rest(600); return `held "${a.name}"`; },
    type: async ws => { const [k, t] = eq(ws), a = at(k); await touch(a.x, a.y); await p.evaluate(() => document.activeElement?.select?.()); await p.keyboard.press("Control+A"); if (t) await p.keyboard.type(t, { delay: 15 }); else await p.keyboard.press("Delete"); await rest(350); return `typed "${t}" in "${a.name}"`; },
    done: async () => { await p.evaluate(() => document.activeElement?.blur()); await rest(400); },
    pick: async ws => { const [k, t] = eq(ws), a = at(k); taps += 2; await p.evaluate(([x, y, t]) => { const s = document.elementFromPoint(x, y)?.closest("select"); const o = s && [...s.options].find(o => o.textContent.trim() === t); if (!o) throw new Error("no such choice"); s.value = o.value; s.dispatchEvent(new Event("input", { bubbles: true })); s.dispatchEvent(new Event("change", { bubbles: true })); }, [a.x, a.y, t]); await rest(700); return `picked "${t}" in "${a.name}"`; },
    set: async ([n, reps, left]) => { const f = () => marks.findIndex(m => m.name === `Set ${n} reps`), fresh = async () => { marks = (await see()).out.filter(a => a.k); }; let i = f(); if (i < 0) throw new Error(`the box "Set ${n} reps" is not on the screen (a saved set has no box: tap its line to open it)`);
      await touch(marks[i].x, marks[i].y); await p.evaluate(() => document.activeElement?.select?.()); await p.keyboard.type(reps, { delay: 15 }); await rest(300); await fresh(); i = f(); const b = i < 0 ? null : marks.slice(i + 1, i + 9).find(m => m.name.replace("+", "") === left); if (!b) throw new Error("typed the reps, but the button for reps left is not on the screen"); await touch(b.x, b.y); await rest(300); await fresh(); i = f(); const v = i < 0 ? null : marks.slice(i + 1, i + 10).find(m => /^save$/i.test(m.name)); if (!v) throw new Error("reps and reps left are in, but SAVE is not on the screen"); await touch(v.x, v.y); await rest(800); return `set ${n}: typed ${reps}, tapped ${left} left, tapped SAVE`; },
    turn: async ([k, v]) => { const a = at(k); if (!a.wheel) throw new Error("not a wheel"); taps++; const ok = await p.evaluate(async ([x, y, v]) => { const w = document.elementFromPoint(x, y).closest(".wheel"), it = [...w.querySelectorAll(".wi")].find(c => c.textContent.trim() === v); if (!it) return false; w.scrollTo({ top: it.offsetTop - w.clientHeight / 2 + it.offsetHeight / 2, behavior: "smooth" }); return true; }, [a.x, a.y, v]); if (!ok) throw new Error("the wheel has no " + v); await rest(1400); return `turned "${a.name}" to ${v}`; },
    scroll: async ([d, px]) => { await p.mouse.move((opt.vp || [390])[0] / 2, 400); await p.mouse.wheel(0, (d === "up" ? -1 : 1) * (+px || 550)); await rest(400); },
    swipe: async ([d, k]) => { const a = k ? at(k) : { x: (opt.vp || [390])[0] / 2, y: 430 }, c = await p.context().newCDPSession(p), s = d === "left" ? -1 : 1, x0 = a.x - s * 100; await c.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: x0, y: a.y }] }); for (let i = 1; i < 9; i++) await c.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: x0 + s * 25 * i, y: a.y }] }); await c.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] }); await rest(700); },
    back: async () => { await p.goBack({ timeout: 4000 }).catch(() => {}); await rest(700); },
    yes: async () => { const d = dialog; dialog = null; if (d) await d.accept(); await rest(700); }, no: async () => { const d = dialog; dialog = null; if (d) await d.dismiss(); await rest(700); },
    wait: async ([s]) => { await p.clock.runFor(Math.min(600, +s || 60) * 1000); await rest(500); },
    close: async () => { await reopen(); return "the app was closed at once and opened again"; },
    day: async ([d, t]) => { const now = new Date(await p.evaluate(() => Date.now())), z = new Date(now); z.setDate(z.getDate() + (+d || 0)); const [H, M] = (t || "17:30").split(":"); z.setHours(+H, +M, 0, 0); if (z < now) throw new Error("that time is in the past"); await p.clock.setSystemTime(z); await reopen(); return "later: the app was opened again"; },
    signal: async ([v]) => { h.state.mode = v === "off" ? "offline" : "ok"; await p.context().setOffline(v === "off"); await rest(700); },
    photo: async () => { const f = `${DIR}/shot-${String(++n).padStart(3, "0")}.jpg`; await p.screenshot({ path: f, type: "jpeg", quality: 60 }); return "photo: " + f; },
    saved: async () => { const L = sheet.read("Log!A5:AV700") || [], set = r => [0, 1, 2, 3, 4, 5, 6].map(k => (r[8 + 2 * k] || "") !== "" ? `${r[29 + k] || r[7] || "NO LOAD"} x ${r[8 + 2 * k]} left ${r[9 + 2 * k] ?? ""}` : "").filter(Boolean).join("; ");
      const wk = [...new Set(L.map(r => r[0]))].filter(Boolean).slice(0, 4), rows = L.map((r, i) => [i + 5, r]).filter(([, r]) => r[2]);
      return ["SETS IN THE SHEET (row, week, day, lift in the plan: load in kg x reps, left = reps in reserve). A swap for one day keeps the row of the plan lift: the lift that was done is in the note, and that is correct.", ...rows.filter(([, r]) => set(r)).map(([i, r]) => `${i} w${r[0]} ${r[1]} ${r[2]}: ${set(r)}${r[19] ? " note: " + r[19] : ""}`), "PLAN NOW, first weeks", ...wk.map(w => `week ${w}: ` + [...new Set(rows.filter(([, r]) => r[0] === w).map(([, r]) => r[1]))].map(d => d + " = " + rows.filter(([, r]) => r[0] === w && r[1] === d).map(([, r]) => `${r[2]} ${r[3]} sets`).join(", ")).join(" / ")),
        "CARDIO", ...(sheet.read("Cardio!A2:K60") || []).map(r => r.join(" | ")), "WAITING ON THE PHONE: " + await h.ev("queue.length"), "PAGE ERRORS: " + (h.errs.slice(-10).join(" || ") || "none"), "SHEET CALLS NOT KNOWN: " + (sheet.unknown.slice(-5).join(" || ") || "none"), "FEEDBACK SENT: " + form.length].join("\n"); }
  };
  http.createServer((q, r) => { let b = ""; q.on("data", d => b += d); q.on("end", async () => { const said = []; let only = "";
    try { const all = JSON.parse(b).join(" ").split(/\s+and\s+(?=(?:look|tap|at|hold|type|set|done|pick|turn|scroll|swipe|back|yes|no|wait|close|day|signal|photo|saved)\b)/);
      for (const one of all) { const [c, ...a] = one.trim().split(/\s+/); if (!C[c]) throw new Error(`"${c}" is not a command`); log(`${new Date(await Promise.race([p.evaluate(() => Date.now()), rest(500).then(() => 0)])).toISOString().slice(5, 16)} t${taps} ${one}`); if (one !== all[0] || !marks.length) { marks = (await see()).out.filter(a => a.k); } const s = await C[c](a); if (c === "saved") only = s; else if (s) { said.push(s); log("   " + s); } if (dialog) break; } }
    catch (e) { said.push("NOT DONE: " + String(e.message || e).split("\n")[0]); }
    let v = ""; try { v = only || await look(); } catch (e) { v = "The screen did not answer: " + String(e.message).split("\n")[0]; }
    if (h.errs.length) fs.writeFileSync(DIR + "/errors.txt", h.errs.join("\n")); r.end([...said, v].join("\n")); }); }).listen(PORT, "127.0.0.1", () => console.log("ready"));
})().catch(e => { console.error(e); process.exit(1); });
