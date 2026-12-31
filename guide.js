/* A sentence that depends on a setting: the third value of its step in guides.json, { "adult": "the sentence" } (names: gates.js).
   The u18() line stays beside it: an older saved guides.json has no third value.
   The "?" page guides: the lit part and the text box, step by step. app.js (guideLoad) loads this file and guides.json when a
   guide opens, so app.js stays inside its size budget. app.js keeps guideKey, guideAuto and the list of seen guides. */
window.GN_GUIDE_V = "1.394.19";   // set at deploy by tools/stamp.js; app.js reloads when this is newer than itself
window.GN_GUIDE = G => {
const { can, $, ls, u18, calmMode, tapWord, guideUp } = G;
const guideVis = el => el && el.getClientRects().length && getComputedStyle(el).visibility !== "hidden";
// a part inside a closed fold (Today's Morning, an exercise group) still counts: guideShow opens the fold when its step comes.
// The same for a part under More tools on the phone Train card.
// A part in a side-scrolling row (the Train deck) counts only on the card on screen; a step with none there is left out.
const guidePick = q => [...document.querySelectorAll(q)].find(e => guideVis(e) ? (b => b.right > 0 && b.left < innerWidth)(e.getBoundingClientRect()) : e.closest("details:not([open])") || guideVis(e.closest(".tfold[hidden]")?.parentElement)) || null;
function guideStart(r, byHand) {
  const pick = guidePick, word = t => Array.isArray(t) ? calmMode() && t[2] || t[can("wearable") ? 0 : 1] : t,   // [with a wearable, without one, with Hide weight and calories on]
    steps = (G.guides[r === "plan/build" && document.querySelector(".pbuse1") ? "plan/first" : r] || []).map(([q, t, needs]) => [q && pick(q), (x => G.DSK ? x.replace(/\bTap\b/g, "Click").replace(/\btap\b/g, "click") : x)(Object.entries(needs || {}).reduce((s, [n, part]) => can(n) ? s : s.replace(part, ""), word(t)).replace(u18() ? / Compete puts[^.]*\./ : "", "")), q]).filter(([el, , q]) => !q || el); if (steps.length < (byHand ? 1 : 2)) return;   // the ? button shows even the opening line alone (SBD before any best is typed)
  steps[steps.length - 1][1] += ` ${tapWord(1)} ? to see this guide again.`;   // on the last step shown, whichever steps this screen has
  const all = ls.get("gl.guides", {}) || {}; all[r] = 1; ls.set("gl.guides", all); guideUp();   // seen once it opens, so it never traps anyone
  const g = document.createElement("div"); g.id = "guide"; g.setAttribute("role", "dialog"); g.setAttribute("aria-modal", "true"); g.setAttribute("aria-label", "How this page works");
  g.innerHTML = `<div class="gspot"></div><div class="gtip"><div class="gnum"></div><p></p><div class="grow"><button type="button" class="btn alt" data-g="skip">Skip</button><button type="button" class="btn" data-g="next">Next</button></div></div>`;
  document.body.append(g); G.on = { g, steps, k: 0, r };
  g.addEventListener("click", ev => { const b = ev.target.closest("[data-g]"); if (!b) return; if (b.dataset.g === "skip" || G.on.k >= G.on.steps.length - 1) guideEnd(); else { G.on.k++; guideShow(); } });
  guideShow();
}
function guideShow() {
  const { g, steps, k } = G.on, q = steps[k][2], vis = el => el && el.getClientRects().length;
  if (q && !(steps[k][0] && steps[k][0].isConnected)) steps[k][0] = guidePick(q);   // a redraw replaced it
  if (q && !steps[k][0]) { guideEnd(); return; }
  const tf = q && steps[k][0].closest(".tfold[hidden]");
  if (tf) { tf.parentElement.querySelector(".tfoot [data-a=tools]").click(); G.on.tools = 1; steps[k][0] = guidePick(q); }
  if (q) for (let d = steps[k][0].closest("details:not([open])"); d; d = d.parentElement.closest("details:not([open])")) d.open = true;   // an earlier step may have closed its fold
  guideShut(G.on.line);   // only the line of this step stays open
  const L = q && steps[k][0].matches(".stln") && steps[k][0].querySelector(".stl:not([open])"); G.on.line = L; if (L) L.open = true;
  const sp = g.querySelector(".gspot"), tip = g.querySelector(".gtip");
  g.querySelector(".gnum").textContent = `${k + 1} of ${steps.length}`; g.querySelector("p").textContent = steps[k][1];
  g.querySelector("[data-g=next]").textContent = k === steps.length - 1 ? "Done" : "Next";
  g.classList.toggle("nospot", !q); const th = tip.offsetHeight || 150;
  if (!q) { tip.style.top = Math.max(8, (innerHeight - th) / 2) + "px"; g.querySelector("[data-g=next]").focus({ preventScroll: true }); guideHole(); return; }
  const el0 = steps[k][0], el = el0.matches("details") && el0.querySelector("summary") || el0, tb = $("top");
  // Kyle 21 Dec (Feedback row 2): a tall part (an exercise card) was centred, so its top went under the sticky header and
  // the light covered the whole screen. Now the part's top sits just under the header, the light stops where the tip starts.
  const hdr = () => tb && !tb.contains(el) && /sticky|fixed/.test(getComputedStyle(tb).position) ? Math.max(0, tb.getBoundingClientRect().bottom) : 0;
  el.scrollIntoView({ block: "center", behavior: "instant" });
  let b = el.getBoundingClientRect();
  if (b.top < hdr() + 8 || b.height > (innerHeight - hdr()) * .5) { scrollBy({ top: b.top - hdr() - 12, behavior: "instant" }); b = el.getBoundingClientRect(); }
  if ((b.top < 0 || !vis(el)) && tb && tb.contains(el)) { scrollTo({ top: 0, behavior: "instant" }); b = el.getBoundingClientRect(); }   // a part of the header that scrolled away
  if (!vis(el) && tb && tb.contains(el) && G.on.wait !== k) { G.on.wait = k; setTimeout(() => G.on && G.on.k === k && guideShow(), 120); return; }   // the header opens again after its scroll event
  if (!vis(el)) { if (k < steps.length - 1) { G.on.k++; guideShow(); } else guideEnd(); return; }   // the compact header hid it: next step
  // the whole part with the tip under it, else the whole part with the tip over it, else (a tall part on a small phone with
  // a long tip) the top of the part lit and the tip under it, so the two never overlap
  const u = document.querySelector("#view .pbuse1 .btn"), uT = u && u !== el ? u.getBoundingClientRect().top - 10 : 0, H = uT > th + 120 ? uT : innerHeight, pad = 6, roomB = H - 8 - th - 12; let top = Math.max(4, b.top - pad), h = Math.min(b.height + pad * 2, innerHeight - 8 - top), up = false;
  if (top + h > roomB) { if (top - th - 12 >= 8) up = true; else { if (roomB - top < 40) { scrollBy({ top: top - Math.max(4, roomB - 40), behavior: "instant" }); b = el.getBoundingClientRect(); top = Math.max(4, b.top - pad); } h = Math.max(24, Math.min(b.height + pad * 2, roomB - top)); } }
  Object.assign(sp.style, { left: Math.max(4, b.left - pad) + "px", top: top + "px", width: Math.min(innerWidth - 4 - Math.max(4, b.left - pad), b.width + pad * 2) + "px", height: h + "px" });
  tip.style.top = (up ? top - th - 12 : Math.min(top + h + 12, H - th - 8)) + "px";
  g.querySelector("[data-g=next]").focus({ preventScroll: true }); guideHole();
}
// "Use this plan" stays bright and works while the guide is open: new people tap it first. Not where the text box needs the place.
function guideHole() {
  const { g, steps, k } = G.on, u = document.querySelector("#view .pbuse1 .btn"), tip = g.querySelector(".gtip"); if (!u) { g.style.clipPath = ""; return; }
  const b = u.getBoundingClientRect(), r = parseFloat(getComputedStyle(u).borderRadius) || 0, a = (x, y) => `a${r} ${r} 0 0 1 ${x * r} ${y * r}`, up = b.top - tip.offsetHeight - 24;
  if (steps[k][0] === u) g.querySelector(".gspot").style.top = b.top - 6 + "px";   // a scroll to the end moves the button up
  if (tip.getBoundingClientRect().bottom > b.top - 18 && up >= 8) tip.style.top = up + "px";
  g.style.clipPath = tip.getBoundingClientRect().bottom < b.top ? `path(evenodd,"M0 0H${innerWidth}V${innerHeight}H0ZM${b.left + r} ${b.top}H${b.right - r}${a(1, 1)}V${b.bottom - r}${a(-1, 1)}H${b.left + r}${a(-1, -1)}V${b.top + r}${a(1, -1)}Z")` : "";
}
addEventListener("click", ev => { if (G.on && ev.target.closest?.("#view .pbuse1 .btn")) guideEnd(); }, true);
// closes a line the guide opened, also after a redraw; the event at once, because a page change drops the browser's own late one and the line would stay open
function guideShut(d) { if (d && !d.isConnected) d = document.querySelector(`#view .stl[data-plo="${d.dataset.plo}"]`); if (d) { d.open = false; d.dispatchEvent(new Event("toggle")); } }
function guideEnd() { if (!G.on) return; const { g, line, tools } = G.on; g.remove(); G.on = null;
  guideShut(line); if (tools) document.querySelector("#deck .tfoot [data-a=tools][aria-expanded=true]")?.click(); }   // what the guide opened closes again
addEventListener("keydown", ev => { if (G.on && ev.key === "Escape") guideEnd(); });
addEventListener("resize", () => { if (G.on) guideShow(); });
addEventListener("scroll", () => { if (G.on) guideHole(); }, { passive: true });   // at the end of the page the button moves up
return { start: guideStart, end: guideEnd };
};
