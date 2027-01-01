/* Gym Nut: code that the first screen does not need, moved out of app.js by tools/split/move.js (app split plan).
   app.js loads this file on first use (tsApi) and passes its own names in one object: constants and functions as they are,
   and app.js `let` values as getters, so a value app.js changes later is read fresh. */
window.GN_TS_V = "1.394.21";   // set at deploy by tools/stamp.js; app.js reloads when this is newer than itself
window.GN_TS = G_ => {
"use strict";
const { $, BODY, FREE, INTRO, TIERS, badgeSVG, bodySVG, capTop, cssCol, dayRows, e1Fam, e1For, e1Min, equivalents, esc, fmtKg, fmtL, haptic, isAssist, liftRank, loadFacts, loadFor, loggedSets, machOf, nfmt, nice, noFail, noHair, pastDay, range, relabel, sessDay, sessKey, sessionFacts, setsText, shortName, sideK, stickerFacts, strength, tierOf } = G_;
// e1RM as a range
const e1Txt = e => { const a = Math.round(e.e1lo ?? e.e1), b = Math.round(e.e1hi ?? e.e1); return (b - a >= 2 ? fmtKg(a) + "–" + fmtKg(b) : fmtKg(Math.round(e.e1))) + " kg"; };
function openMuscle(g) {
  const S = strength(G_.sWin), G = S && S.groups.find(v => v.g === g); if (!G || G.score == null && !G.unscored.length) return;
  const t = tierOf(G.score ?? 0);
  let tip = "";
  if (t.next != null && G.parts.some(q => !q.guard)) {   // what the top lift needs for the next rank (a capped machine lift can't move it)
    // the weakest lift that can still close the gap on its own: most room to grow
    const opts = G.parts.map(q => ({ q, need: q.used + (t.next - G.score) * G.cs / (q.c * q.e.w) + 0.3 })).filter(({ q, need }) => need <= 100 && need > q.e.score && !(q.e.sig >= 0.25 && q.ref != null && need > q.ref + 25)).sort((a, b) => a.q.e.score - b.q.e.score);
    for (const { q: { e }, need } of opts[0] ? opts : [{ q: G.parts.find(q => !q.guard), need: 100 }]) {
      const [lo, hi] = range(e.y.reps || "8-12"), m = machOf(e.mkey), stp = m.step || 2.5;
      let R = Math.max(e1Min() + 1, Math.round((lo + hi) / 2)), n = 40, w;
      do { w = loadFor(e1For(e.st, need, e.bw), R, e1Fam(e.name, e.st)); if (e.st.bw) w = isAssist(e.mkey) ? Math.max(0, e.bw - w) : w - e.bw; w = (w / sideK(e.mkey) / (m.sides === "uni" ? 0.9 : 1) - (m.cal === "scale" ? m.start : 0)) / (m.ratio || 1);
      if (m.unit === "lb" && m.cal !== "scale") w /= 0.4536;   // the stack shows lb: say it in lb
      w = Math.ceil(w / stp) * stp; } while (w < 0 ? --R > e1Min() : w > capTop(e.y, w) && R++ < 20 && n--);   // over the machine's heaviest setting: more reps, and past 20 reps the next lift. Under the body's own weight: fewer reps. n: the two can never run for ever
      if (w >= 0 && w <= capTop(e.y, w)) { tip = `<div class="nexttip"><b>Next: ${esc(t.nextLabel)}</b> ${esc(nice(e.name))} at <b>${esc(fmtL(e.mkey, w))} × ${R - noFail()}</b> ${noFail() ? "with 1 good rep left" : "to failure"} gets you there.</div>`; break; }
    }
  }
  let el = $("muscle"); if (!el) { el = document.createElement("div"); el.id = "muscle"; el.className = "sheet"; document.body.append(el); }
  el.innerHTML = `<div class="sheethead"><button type="button" class="iconbtn" data-act="muscleclose" aria-label="Close">✕</button><h2>${esc(g)}</h2><span></span></div><div class="sheetbody">
    ${G.score != null ? `<section class="card"><div class="ssh"><div class="ssb">${badgeSVG(t.k, 54)}</div><div class="ssl"><div class="nutlabel">Rank</div></div><div class="ssc"><div class="sst" style="--tc:${t.color}">${esc(t.label)}</div><div class="sub">${t.next != null ? Math.max(1, Math.ceil(t.next - G.score)) + " points to " + esc(t.nextLabel) : "Top rank"}</div></div><div class="ssn"><span class="num">${Math.round(G.score)}</span><small>of 100</small></div></div>${tip}</section>` : `<section class="card"><p class="sub">No score yet. The lifts below are logged, but the app has no weight in kg for them.</p></section>`}
    ${G.guess ? `<section class="card"><p class="sub">${G.unscored.length ? `Your ${esc(G.unscored.map(u => nice(u.name)).join(" and ").toLowerCase())} is logged but has no score yet (see below)` : "No calf raise logged yet"}, so this rank is a starting guess from your ${esc(G.guess.map(nice).join(" and ").toLowerCase())}.</p></section>` : ""}${G.parts.length ? `<section class="card"><h2>Lifts that count</h2><div class="plist">${G.parts.map(p => { const tt = liftRank(p.e);
      return `<button type="button" data-hist="${esc(p.e.name)}"><b>${esc(nice(p.e.name))}</b><span><em class="rk" style="background:${tt.band ? `linear-gradient(90deg,${tt.c1},${tt.c2})` : tt.color}">${esc(tt.label)}</em> estimated max ${e1Txt(p.e)}${p.e.top ? " · best set " + fmtL(p.e.mkey, p.e.top.w) + " × " + p.e.top.r : ""}${p.c < 1 ? " · half credit" : ""}</span><span class="calst ${p.guard ? "warn" : p.e.st.measured ? "ok" : ""}">${p.guard ? `Its score (${Math.round(p.e.score)}) is far ${p.e.score > p.used ? "above" : "below"} your other ${esc(g.toLowerCase())} lifts' scores (${Math.round(p.ref)}). Scores compare each lift with its own table, not kg with kg. One machine's table can be off, so it counts as ${Math.round(p.used)} here.` : p.e.st.measured ? "Measured with a scale" : FREE.test(p.e.name) ? "Free weight" : "Number on the stack, not measured"}</span></button>${!FREE.test(p.e.name) && !p.e.st.measured ? `<button type="button" class="btn alt calbtn" data-cal="${esc(p.e.mkey)}">Measure (optional)</button>` : ""}`; }).join("")}</div></section>` : ""}
    ${G.unscored.length ? `<section class="card"><h2>Logged, not scored yet</h2><div class="plist">${G.unscored.map(u => `<button type="button" data-hist="${esc(u.name)}"><b>${esc(nice(u.name))}</b><span>Last: ${esc(relabel(u.mkey, setsText(u.y)))}${u.date ? " · " + esc(u.date) : ""}</span><span class="calst warn">The machine is set to show ${u.unit === "pin" ? "pin numbers" : "a number with no unit"}, so there is no weight in kg to score. Which unit does it show?</span></button><div class="unitfix"><button type="button" class="btn alt" data-unitfix="kg" data-m="${esc(u.mkey)}">kg</button><button type="button" class="btn alt" data-unitfix="lb" data-m="${esc(u.mkey)}">lb</button><button type="button" class="btn alt" data-cal="${esc(u.mkey)}">Measure it</button></div>`).join("")}</div></section>` : ""}</div>`;
  requestAnimationFrame(() => el.classList.add("on"));
}
function openCompare() {
  const A = strength("start"), B = strength("now"); if (!A || !B) return;
  const ta = tierOf(A.overall ?? 0), tb = tierOf(B.overall ?? 0);
  let el = $("compare"); if (!el) { el = document.createElement("div"); el.id = "compare"; el.className = "sheet"; document.body.append(el); }
  el.innerHTML = `<div class="sheethead"><button type="button" class="iconbtn" data-act="compareclose" aria-label="Close">✕</button><h2>Baseline vs now</h2><span></span></div><div class="sheetbody">
    <section class="card"><div class="cmp"><div><div class="nutlabel">Baseline${A.building ? " (building)" : ""}</div>${bodySVG(A, { front: true, nohit: true })}<div class="sst" style="--tc:${ta.color}">${esc(ta.label)}</div><div class="num">${Math.round(A.overall ?? 0)}</div></div>
      <div class="arrow">›</div><div><div class="nutlabel">Now</div>${bodySVG(B, { front: true, nohit: true })}<div class="sst" style="--tc:${tb.color}">${esc(tb.label)}</div><div class="num">${Math.round(B.overall ?? 0)}</div></div></div>
      <div class="cmplist">${B.groups.filter(g => g.score != null).map(g => { const a = A.groups.find(v => v.g === g.g), d = a && a.score != null ? g.score - a.score : null;
        return `<div class="cmprow"><span>${esc(g.g)}</span><span>${a && a.score != null ? esc(tierOf(a.score).label) : "–"}</span><span>›</span><span class="tl" style="--tc:${tierOf(g.score).color}">${esc(tierOf(g.score).label)}</span><span class="${d > 0.5 ? "up" : ""}">${d == null ? "" : (d >= 0 ? "+" : "") + Math.round(d)}</span></div>`; }).join("")}</div>
      <button type="button" class="btn full" data-act="shareCompare" style="margin-top:14px">Share baseline vs now</button></section></div>`;
  requestAnimationFrame(() => el.classList.add("on"));
}
/* ================= SHARE CARDS (drawn on a canvas, shared as a PNG) ================= */
async function shareCard(kind) {
  try { await document.fonts.ready; } catch (_) {}
  if (kind === "session") await loadFacts();
  const W = 1080, H = 1350, c = document.createElement("canvas"); c.width = W; c.height = H; const g = c.getContext("2d");
  const ac = cssCol("--orange", "#FF5A1F"), cy = cssCol("--cyan", "#19D3DA"), pk = cssCol("--pink", "#FF2E7E");
  g.fillStyle = "#0E0E0E"; g.fillRect(0, 0, W, H);
  g.fillStyle = ac; g.fillRect(W - 110, 0, 110, 150); g.fillStyle = cy; g.fillRect(W - 150, 120, 30, 30); 
  const T = (t, x, y, font, col = "#ECE8DF", al = "left") => { g.font = font; g.fillStyle = col; g.textAlign = al; g.fillText(t, x, y); };
  const wrap = (t, x, y, maxW, lh, font, col) => { g.font = font; g.fillStyle = col; g.textAlign = "left"; let line = ""; for (const w of t.split(" ")) { const tt = line ? line + " " + w : w; if (g.measureText(tt).width > maxW && line) { g.fillText(line, x, y); y += lh; line = w; } else line = tt; } if (line) g.fillText(line, x, y); return y + lh; };
  // draw the figures: sc = pixels per unit of the 450 x 452 layout used on screen
  const body = (S, x0, y0, sc, front) => { const B = BODY(), col = gr => { const q = S && S.groups.find(v => v.g === gr && v.score != null); return q ? tierOf(q.score).color : "#2A2926"; };
    for (const [v, ox] of front ? [["front", 0]] : [["front", 0], ["back", 230]]) {
      const V = B[v], k = Math.min(220 / V.vb[2], 430 / V.vb[3]), w = V.vb[2] * k, h = V.vb[3] * k;
      g.save(); g.translate(x0 + (ox + (220 - w) / 2) * sc, y0 + ((430 - h) / 2) * sc); g.scale(k * sc, k * sc); g.translate(-V.vb[0], -V.vb[1]);
      g.fillStyle = "#3A3833"; g.fill(new Path2D(V.o));
      const sh = g.createLinearGradient(V.vb[0], V.vb[1], V.vb[0] + V.vb[2], V.vb[1] + V.vb[3]); sh.addColorStop(0, "rgba(255,255,255,.3)"); sh.addColorStop(.5, "rgba(255,255,255,0)"); sh.addColorStop(1, "rgba(0,0,0,.2)");
      for (const [gr, ps] of V.p) for (const d of ps) { if (gr === "_hair" && noHair()) continue; const p = new Path2D(d);
        g.fillStyle = gr === "_hair" ? "#24221F" : gr ? col(gr) : "#4A4742"; g.fill(p); if (gr && gr[0] !== "_") { g.fillStyle = sh; g.fill(p); } g.lineWidth = 3; g.strokeStyle = "#0E0E0E"; g.stroke(p); }
      g.restore(); } };
  T("GYM NUT TRAINING", 70, 110, "700 30px 'Space Mono', monospace", pk);
  if (kind === "session") {
    const rs = dayRows(G_.week, G_.day), f = sessionFacts(rs), eq = equivalents(rs, "s|" + sessKey()).map(pastDay), nm = (G_.week === 0 ? INTRO[G_.day][1] : (G_.sessNames[G_.day] || G_.day)).split(/[:\-–]/)[0].trim();
    T(nm.toUpperCase(), 70, 200, "400 64px 'Dela Gothic One', sans-serif");
    T((G_.week === 0 ? "Intro" : "Week " + G_.week) + " · " + sessDay().toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }), 70, 250, "600 30px Inter, sans-serif", "#9D978C");
    T(nfmt(f.ton / 1000), 70, 470, "400 220px 'Dela Gothic One', sans-serif", ac); T("TONNES MOVED", 76, 530, "700 30px 'Space Mono', monospace", cy);
    const done = rs.reduce((a, x) => a + Math.min(x.sets, loggedSets(x)), 0);
    T(String(done), 70, 680, "400 96px 'Dela Gothic One', sans-serif"); T("SETS", 76, 725, "700 26px 'Space Mono', monospace", "#9D978C");
    T(String(f.reps), 400, 680, "400 96px 'Dela Gothic One', sans-serif"); T("REPS", 406, 725, "700 26px 'Space Mono', monospace", "#9D978C");
    T(String(f.prs.length), 720, 680, "400 96px 'Dela Gothic One', sans-serif", f.prs.length ? pk : "#ECE8DF"); T("NEW BESTS", 726, 725, "700 26px 'Space Mono', monospace", "#9D978C");
    let y = 830; for (const line of eq.slice(0, 3)) { g.fillStyle = ac; g.fillRect(70, y - 30, 10, 36); y = wrap(line, 100, y, W - 180, 44, "600 34px Inter, sans-serif", "#ECE8DF") + 26; }
  } else if (kind === "strength") {
    const S = strength(G_.sWin), t = tierOf(S.overall);
    T("STRENGTH SCORE", 70, 190, "700 30px 'Space Mono', monospace", "#9D978C");
    T(t.label.toUpperCase(), 70, 270, "400 50px 'Dela Gothic One', sans-serif", t.color);
    T(String(Math.round(S.overall)), W - 70, 340, "400 110px 'Dela Gothic One', sans-serif", "#ECE8DF", "right"); T("OF 100", W - 70, 380, "700 22px 'Space Mono', monospace", "#9D978C", "right");
    body(S, 90, 370, 2.0, false);
    g.font = "700 22px 'Space Mono', monospace"; TIERS.forEach((tr, i) => { const x = 110 + (i % 3) * 300, y = 1265 + Math.floor(i / 3) * 40; g.fillStyle = tr[2]; g.fillRect(x, y - 18, 20, 20); g.fillStyle = "#ECE8DF"; g.textAlign = "left"; g.fillText(tr[0].toUpperCase(), x + 30, y); });
  } else {
    const A0 = strength("start"), B0 = strength("now"), ta = tierOf(A0.overall ?? 0), tb = tierOf(B0.overall ?? 0);
    T("BASELINE", 230, 210, "400 54px 'Dela Gothic One', sans-serif", "#ECE8DF", "center"); T("NOW", 850, 210, "400 54px 'Dela Gothic One', sans-serif", "#ECE8DF", "center");
    body(A0, 30, 230, 1.95, true); body(B0, 650, 230, 1.95, true);
    T("›", 540, 700, "400 140px 'Dela Gothic One', sans-serif", ac, "center");
    T(ta.label.toUpperCase(), 230, 1170, "400 38px 'Dela Gothic One', sans-serif", ta.color, "center"); T(tb.label.toUpperCase(), 850, 1170, "400 38px 'Dela Gothic One', sans-serif", tb.color, "center");
    T(String(Math.round(A0.overall ?? 0)), 230, 1250, "400 64px 'Dela Gothic One', sans-serif", "#ECE8DF", "center"); T(String(Math.round(B0.overall ?? 0)), 850, 1250, "400 64px 'Dela Gothic One', sans-serif", "#ECE8DF", "center");
  }
  const blob = await new Promise(r => c.toBlob(r, "image/png")), file = new File([blob], "gym-nut-" + kind + ".png", { type: "image/png" });
  if (navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file] }); return; } catch (e) { if (e && e.name === "AbortError") return; } }
  let el = $("sharecard"); if (!el) { el = document.createElement("div"); el.id = "sharecard"; el.className = "sheet"; document.body.append(el); }
  el.innerHTML = `<div class="sheethead"><button type="button" class="iconbtn" data-act="shareclose" aria-label="Close">✕</button><h2>Share card</h2><span></span></div><div class="sheetbody"><img class="shareimg" alt="Share card" src="${c.toDataURL("image/png")}"><p class="hint" style="text-align:center">Press and hold the picture to save or share it.</p></div>`;
  requestAnimationFrame(() => el.classList.add("on"));
}
/* H3d (1.76.0): a see-through stats sticker to lay on a gym photo (as running apps do). Three layouts: Stack, Headline,
   Lifts. A day with no new best never prints a zero: the slot goes to the next fact, in this order: new bests, top set,
   this week's sessions, total sets. Each layout change slaps the sticker on again. */
let stkLay = 0;
async function stickerCanvas(lay) {
  try { await document.fonts.ready; } catch (_) {}
  const F = stickerFacts(), W = 900, c = document.createElement("canvas"), g = c.getContext("2d"), ac = cssCol("--orange", "#FF5A1F");
  const lines = [];   // [kind, a, b]: measured first, drawn second, so the canvas is exactly as tall as it needs
  const head = `${F.nm} · ${F.date}`;
  if (lay === 0) { lines.push(["lbl", head]); lines.push(["row", "Volume", F.vol]); F.slots.slice(0, 2).forEach(sl => lines.push(["row", sl[0], sl[1]])); }
  else if (lay === 1) {
    const pr = F.f.prs;
    lines.push(["lbl", head]);
    if (pr.length) { lines.push(["xl", `${pr.length} new best${pr.length > 1 ? "s" : ""}`]); lines.push(["sub", pr.slice(0, 3).map(x => { const b = F.best(x); return `${shortName(x)} ${b ? F.setTxt(x, b.w, b.r) : ""}`; }).join(" · ")]); }
    else if (F.top) { lines.push(["xl", F.setTxt(F.top.x, F.top.w, F.top.r)]); lines.push(["sub", `${shortName(F.top.x)} · top set ${pastDay("today")}`]); }
    else lines.push(["xl", `${F.sets} sets`]);
    lines.push(["row", "Volume", F.vol + (F.mins ? ` · ${F.mins} min` : "")]);
  } else {
    lines.push(["lbl", F.nm + (F.mins ? ` · ${F.mins} min` : ` · ${F.date}`)]);
    const pr = new Set(F.f.prs);
    F.rs.filter(x => loggedSets(x)).slice(0, 8).forEach(x => { const b = F.best(x); lines.push(["lift", shortName(x) + (pr.has(x) ? " ★" : ""), b ? F.setTxt(x, b.w, b.r) : ""]); });
    lines.push(["tot", "Total", F.vol]);
  }
  const Hs = { lbl: 54, row: 128, xl: 140, sub: 56, lift: 58, tot: 74 };
  const H = 40 + lines.reduce((a, l) => a + Hs[l[0]], 0) + 90;
  c.width = W; c.height = H;
  g.shadowColor = "rgba(0,0,0,.55)"; g.shadowBlur = 14; g.shadowOffsetY = 2; g.textBaseline = "alphabetic";
  const T = (t, x, y, font, col = "#fff", al = "left", maxW) => { g.font = font; g.fillStyle = col; g.textAlign = al; let tt = t; if (maxW) while (g.measureText(tt).width > maxW && tt.length > 4) tt = tt.slice(0, -2) + "…"; g.fillText(tt, x, y); };
  const BIG = "400 64px 'Dela Gothic One', sans-serif", MONO = "700 26px 'Space Mono', monospace";
  let y = 40;
  for (const l of lines) {
    if (l[0] === "lbl") { T(l[1].toUpperCase(), 0, y + 34, MONO, "#fff", "left", W); }
    else if (l[0] === "row") { T(l[1].toUpperCase(), 0, y + 32, MONO, "rgba(255,255,255,.85)"); T(l[2], 0, y + 104, BIG, "#fff", "left", W); }
    else if (l[0] === "xl") { T(l[1], 0, y + 112, "400 100px 'Dela Gothic One', sans-serif", "#fff", "left", W); }
    else if (l[0] === "sub") { T(l[1], 0, y + 38, "600 32px Inter, sans-serif", "#fff", "left", W); }
    else if (l[0] === "lift") { T(l[1], 0, y + 42, "600 36px Inter, sans-serif", "#fff", "left", W * .6); T(l[2], W, y + 42, "700 36px Inter, sans-serif", "#fff", "right"); }
    else if (l[0] === "tot") { g.fillStyle = "#fff"; g.fillRect(0, y + 10, W, 3); T("TOTAL", 0, y + 58, MONO); T(l[2], W, y + 60, "400 40px 'Dela Gothic One', sans-serif", "#fff", "right"); }
    y += Hs[l[0]];
  }
  g.fillStyle = ac; g.beginPath(); g.arc(14, H - 46, 14, 0, 7); g.fill();
  T("GYM NUT", 40, H - 36, "700 30px 'Space Mono', monospace");
  return c;
}
async function openSticker(lay) {
  if (lay != null) stkLay = lay;
  let el = $("sticker"); if (!el) { el = document.createElement("div"); el.id = "sticker"; el.className = "sheet"; document.body.append(el); }
  const c = await stickerCanvas(stkLay), src = c.toDataURL("image/png"), first = !el.classList.contains("on");
  const LAYS = ["Stack", "Headline", "Lifts"];
  el.innerHTML = `<div class="sheethead"><button type="button" class="iconbtn" data-act="stkclose" aria-label="Close">✕</button><h2>Photo sticker</h2><span></span></div><div class="sheetbody">
    <p class="sub">See-through. Lay it on a gym photo in your story or photo app.</p>
    <div class="stkstage"><img class="stkimg" alt="Stats sticker" src="${src}"></div>
    <div class="chips eq" style="--n:3;margin-top:14px">${LAYS.map((t, i) => `<button type="button" data-stk="${i}" class="${i === stkLay ? "on" : ""}">${t}</button>`).join("")}</div>
    <button type="button" class="btn full" data-act="stkshare" style="margin-top:14px">Share sticker</button></div>`;
  if (first) requestAnimationFrame(() => el.classList.add("on"));
  const im = el.querySelector(".stkimg");
  if (!G_.reduceMotion && im.animate) im.animate([{ transform: "scale(1.6) rotate(-10deg)", opacity: 0 }, { transform: "scale(.96) rotate(2deg)", opacity: 1, offset: .6 }, { transform: "none", opacity: 1 }], { duration: 420, delay: first ? 300 : 0, easing: "cubic-bezier(.34,1.4,.5,1)", fill: "backwards" });
  if (!first) haptic("tap");
}
async function shareSticker() {
  const c = await stickerCanvas(stkLay), blob = await new Promise(r => c.toBlob(r, "image/png")), file = new File([blob], "gym-nut-sticker.png", { type: "image/png" });
  if (navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file] }); return; } catch (e) { if (e && e.name === "AbortError") return; } }
  const a = document.createElement("a"); a.href = c.toDataURL("image/png"); a.download = "gym-nut-sticker.png"; document.body.append(a); a.click(); a.remove();
}
return { openCompare, openMuscle, openSticker, shareCard, shareSticker };
};
